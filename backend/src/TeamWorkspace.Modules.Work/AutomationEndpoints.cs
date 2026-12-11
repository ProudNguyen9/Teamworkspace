using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record AutomationRuleRequest(string Name, string Trigger, Guid? TriggerStateId = null, int? TriggerDays = null,
    string? Action = null, Guid? ActionTargetId = null, string? ActionValue = null, bool? Enabled = null);
public sealed record AutomationRuleDto(Guid Id, string Name, string Trigger, Guid? TriggerStateId, string? TriggerStateName, int? TriggerDays,
    string Action, Guid? ActionTargetId, string? ActionValue, bool Enabled, int Position);
public sealed record RecurringItemRequest(string Title, string? PayloadJson = null, string? Freq = null, int? Interval = null,
    DateOnly? Until = null, DateTimeOffset? NextRunAt = null, bool? Active = null);
public sealed record RecurringItemDto(Guid Id, string Title, string PayloadJson, string Freq, int Interval, DateOnly? Until,
    DateTimeOffset NextRunAt, bool Active, DateTimeOffset CreatedAt);

/// <summary>Engine chạy quy tắc tự động — gọi đồng bộ khi item được tạo/đổi trạng thái, và từ worker cho trigger thời gian.</summary>
public static class Automations
{
    /// <summary>Chạy các quy tắc ItemCreated/StateChanged lên item. Gọi sau khi item đã được thêm vào ChangeTracker, trước SaveChanges cuối.</summary>
    public static async Task RunForItemAsync(TwDbContext db, IEventBus bus, string slug, Project p, WorkItem item, AutomationTrigger trigger, Guid? toStateId, CancellationToken ct)
    {
        var rules = await db.Set<AutomationRule>().Where(r => r.ProjectId == p.Id && r.Enabled && r.Trigger == trigger)
            .OrderBy(r => r.Position).ToListAsync(ct);
        foreach (var rule in rules)
        {
            if (trigger == AutomationTrigger.StateChanged && rule.TriggerStateId is not null && rule.TriggerStateId != toStateId) continue;
            await ApplyAsync(db, bus, slug, p, item, rule, ct);
        }
    }

    /// <summary>Chạy các quy tắc thời gian (DueSoon/Overdue) trên toàn bộ item đang mở của project — gọi từ worker.</summary>
    public static async Task<int> RunTimeBasedAsync(TwDbContext db, IEventBus bus, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var rules = await db.Set<AutomationRule>()
            .Where(r => r.Enabled && (r.Trigger == AutomationTrigger.DueSoon || r.Trigger == AutomationTrigger.Overdue))
            .ToListAsync(ct);
        if (rules.Count == 0) return 0;
        var touched = 0;
        var doneGroups = WorkflowGuard.DoneGroups;
        foreach (var rule in rules)
        {
            var closedIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == rule.ProjectId && doneGroups.Contains(s.Group)).Select(s => s.Id).ToListAsync(ct);
            var q = db.Set<WorkItem>().Where(i => i.ProjectId == rule.ProjectId && i.ArchivedAt == null && !i.IsDraft
                && i.DueDate != null && !closedIds.Contains(i.StateId));
            q = rule.Trigger == AutomationTrigger.Overdue
                ? q.Where(i => i.DueDate < today)
                : q.Where(i => i.DueDate >= today && i.DueDate <= today.AddDays(rule.TriggerDays ?? 1));
            // tránh lặp hành động mỗi lần worker chạy: chỉ chạy 1 lần/ngày/item — đánh dấu qua activity
            var items = await q.ToListAsync(ct);
            var p = await db.Set<Project>().FirstAsync(x => x.Id == rule.ProjectId, ct);
            var slug = await db.Set<Workspace>().Where(w => w.Id == p.WorkspaceId).Select(w => w.Slug).FirstOrDefaultAsync(ct) ?? "";
            foreach (var item in items)
            {
                var marker = $"auto:{rule.Id}:{today:yyyyMMdd}";
                if (await db.Set<ItemActivity>().AnyAsync(a => a.ItemId == item.Id && a.Action == marker, ct)) continue;
                await ApplyAsync(db, bus, slug, p, item, rule, ct);
                db.Add(new ItemActivity { ItemId = item.Id, ActorId = null, Action = marker });
                touched++;
            }
        }
        await db.SaveChangesAsync(ct);
        return touched;
    }

    private static async Task ApplyAsync(TwDbContext db, IEventBus bus, string slug, Project p, WorkItem item, AutomationRule rule, CancellationToken ct)
    {
        switch (rule.Action)
        {
            case AutomationAction.SetState when rule.ActionTargetId is not null:
                if (await db.Set<WorkflowState>().AnyAsync(s => s.Id == rule.ActionTargetId && s.ProjectId == p.Id, ct))
                {
                    ActivityLog.Add(db, item.Id, null, "automated", "state", item.StateId.ToString(), rule.ActionTargetId.ToString());
                    item.StateId = rule.ActionTargetId.Value;
                }
                break;
            case AutomationAction.SetPriority:
                if (Enum.TryParse<Priority>(rule.ActionValue, true, out var pri))
                {
                    ActivityLog.Add(db, item.Id, null, "automated", "priority", item.Priority.ToString(), pri.ToString());
                    item.Priority = pri;
                }
                break;
            case AutomationAction.Assign when rule.ActionTargetId is not null:
                if (!db.Set<WorkItemAssignee>().Local.Any(a => a.ItemId == item.Id && a.UserId == rule.ActionTargetId)
                    && !await db.Set<WorkItemAssignee>().AnyAsync(a => a.ItemId == item.Id && a.UserId == rule.ActionTargetId, ct))
                {
                    db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = rule.ActionTargetId.Value });
                    ActivityLog.Add(db, item.Id, null, "automated", "assignees", null, rule.ActionTargetId.ToString());
                }
                break;
            case AutomationAction.AddLabel when rule.ActionTargetId is not null:
                if (!db.Set<WorkItemLabel>().Local.Any(l => l.ItemId == item.Id && l.LabelId == rule.ActionTargetId)
                    && !await db.Set<WorkItemLabel>().AnyAsync(l => l.ItemId == item.Id && l.LabelId == rule.ActionTargetId, ct))
                {
                    db.Add(new WorkItemLabel { ItemId = item.Id, LabelId = rule.ActionTargetId.Value });
                    ActivityLog.Add(db, item.Id, null, "automated", "labels", null, rule.ActionTargetId.ToString());
                }
                break;
            case AutomationAction.Archive:
                item.ArchivedAt = DateTimeOffset.UtcNow;
                ActivityLog.Add(db, item.Id, null, "automated", "archived", null, "true");
                break;
            case AutomationAction.NotifyLead:
                var recipients = new List<Guid>();
                if (p.LeadId is not null) recipients.Add(p.LeadId.Value);
                recipients.AddRange(await db.Set<ProjectMember>().Where(m => m.ProjectId == p.Id && m.Role == ProjectRole.Lead).Select(m => m.UserId).ToListAsync(ct));
                if (recipients.Count > 0)
                    await bus.PublishAsync(new AutomationNoticeEvent(p.WorkspaceId, slug, p.Id, item.Id, item.Title,
                        rule.Name, $"Công việc \"{item.Title}\" khớp điều kiện của quy tắc \"{rule.Name}\".", recipients.Distinct().ToList()), ct);
                break;
        }
    }
}

public sealed partial class WorkModule
{
    public void MapAutomationEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}").WithTags("Automation").RequireAuthorization();

        // ---------- automation rules ----------
        g.MapGet("/automation-rules", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rules = await db.Set<AutomationRule>().Where(r => r.ProjectId == p.Id).OrderBy(r => r.Position).ToListAsync(ct);
            var stateIds = rules.Where(r => r.TriggerStateId != null).Select(r => r.TriggerStateId!.Value).Distinct().ToList();
            var states = await db.Set<WorkflowState>().Where(s => stateIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
            return TypedResults.Ok(rules.Select(r => new AutomationRuleDto(r.Id, r.Name, r.Trigger.ToString(), r.TriggerStateId,
                r.TriggerStateId is not null && states.TryGetValue(r.TriggerStateId.Value, out var sn) ? sn : null,
                r.TriggerDays, r.Action.ToString(), r.ActionTargetId, r.ActionValue, r.Enabled, r.Position)));
        });

        g.MapPost("/automation-rules", async (string slug, Guid pid, AutomationRuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var rule = await ValidateRule(r, p, db, ct);
            var max = await db.Set<AutomationRule>().Where(x => x.ProjectId == p.Id).MaxAsync(x => (int?)x.Position, ct) ?? 0;
            rule.Position = max + 1000;
            db.Add(rule);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", rule.Id);
        });

        g.MapPatch("/automation-rules/{rid:guid}", async (string slug, Guid pid, Guid rid, AutomationRuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var rule = await db.Set<AutomationRule>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            var updated = await ValidateRule(r, p, db, ct, rule);
            if (r.Enabled is not null) updated.Enabled = r.Enabled.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/automation-rules/{rid:guid}", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var rule = await db.Set<AutomationRule>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            rule.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- công việc định kỳ ----------
        g.MapGet("/recurring", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<RecurringItem>().Where(r => r.ProjectId == p.Id).OrderByDescending(r => r.CreatedAt).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(r => new RecurringItemDto(r.Id, r.Title, r.PayloadJson, r.Freq.ToString(), r.Interval, r.Until, r.NextRunAt, r.Active, r.CreatedAt)));
        });

        g.MapPost("/recurring", async (string slug, Guid pid, RecurringItemRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var v = new Validation().Required(r.Title, "title", "Tiêu đề công việc", 255, 1);
            if (!Enum.TryParse<RecurrenceFreq>(r.Freq ?? "Weekly", true, out var freq)) v.Add("freq", "Tần suất phải là Daily, Weekly hoặc Monthly.");
            var interval = r.Interval ?? 1;
            if (interval < 1 || interval > 30) v.Add("interval", "Khoảng lặp từ 1 đến 30.");
            if (!string.IsNullOrWhiteSpace(r.PayloadJson))
                try { JsonDocument.Parse(r.PayloadJson); } catch { v.Add("payloadJson", "Payload không phải JSON hợp lệ."); }
            v.ThrowIfInvalid();
            var ri = new RecurringItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Title = r.Title.Trim(), PayloadJson = r.PayloadJson ?? "{}",
                Freq = freq, Interval = interval, Until = r.Until, CreatedBy = uid,
                NextRunAt = r.NextRunAt ?? DateTimeOffset.UtcNow.AddMinutes(5),
            };
            db.Add(ri);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", ri.Id);
        });

        g.MapPatch("/recurring/{rid:guid}", async (string slug, Guid pid, Guid rid, RecurringItemRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var ri = await db.Set<RecurringItem>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Title is not null) { new Validation().Required(r.Title, "title", "Tiêu đề công việc", 255, 1).ThrowIfInvalid(); ri.Title = r.Title.Trim(); }
            if (r.PayloadJson is not null) ri.PayloadJson = r.PayloadJson;
            if (r.Freq is not null && Enum.TryParse<RecurrenceFreq>(r.Freq, true, out var f)) ri.Freq = f;
            if (r.Interval is not null && r.Interval is >= 1 and <= 30) ri.Interval = r.Interval.Value;
            if (r.Until is not null) ri.Until = r.Until;
            if (r.NextRunAt is not null) ri.NextRunAt = r.NextRunAt.Value;
            if (r.Active is not null) ri.Active = r.Active.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/recurring/{rid:guid}", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var ri = await db.Set<RecurringItem>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            ri.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    private static async Task<AutomationRule> ValidateRule(AutomationRuleRequest r, Project p, TwDbContext db, CancellationToken ct, AutomationRule? existing = null)
    {
        var rule = existing ?? new AutomationRule { ProjectId = p.Id };
        var v = new Validation().Required(r.Name ?? rule.Name, "name", "Tên quy tắc", 120, 1);
        var trigger = rule.Trigger;
        if (r.Trigger is not null && !Enum.TryParse<AutomationTrigger>(r.Trigger, true, out trigger)) v.Add("trigger", "Trigger phải là ItemCreated, StateChanged, DueSoon hoặc Overdue.");
        var action = rule.Action;
        if (r.Action is not null && !Enum.TryParse<AutomationAction>(r.Action, true, out action)) v.Add("action", "Action phải là SetState, SetPriority, Assign, AddLabel, Archive hoặc NotifyLead.");
        if (trigger == AutomationTrigger.StateChanged && (r.TriggerStateId ?? rule.TriggerStateId) is null)
            v.Add("triggerStateId", "Trigger StateChanged cần trạng thái đích.");
        if ((r.TriggerStateId ?? rule.TriggerStateId) is { } sid && trigger == AutomationTrigger.StateChanged
            && !await db.Set<WorkflowState>().AnyAsync(s => s.Id == sid && s.ProjectId == p.Id, ct))
            v.Add("triggerStateId", "Trạng thái không tồn tại.");
        var target = r.ActionTargetId ?? rule.ActionTargetId;
        if (action is AutomationAction.SetState or AutomationAction.Assign or AutomationAction.AddLabel && target is null)
            v.Add("actionTargetId", "Hành động này cần đối tượng đích (trạng thái / người dùng / nhãn).");
        if (action == AutomationAction.SetState && target is not null
            && !await db.Set<WorkflowState>().AnyAsync(s => s.Id == target && s.ProjectId == p.Id, ct))
            v.Add("actionTargetId", "Trạng thái đích không tồn tại.");
        if (action == AutomationAction.AddLabel && target is not null
            && !await db.Set<Label>().AnyAsync(l => l.Id == target && l.ProjectId == p.Id, ct))
            v.Add("actionTargetId", "Nhãn không tồn tại.");
        if (action == AutomationAction.Assign && target is not null
            && !await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == p.WorkspaceId && m.UserId == target, ct))
            v.Add("actionTargetId", "Người được giao phải là thành viên workspace.");
        v.ThrowIfInvalid();
        rule.Name = (r.Name ?? rule.Name).Trim();
        rule.Trigger = trigger;
        rule.TriggerStateId = r.TriggerStateId ?? rule.TriggerStateId;
        rule.TriggerDays = r.TriggerDays ?? rule.TriggerDays;
        rule.Action = action;
        rule.ActionTargetId = r.ActionTargetId ?? rule.ActionTargetId;
        rule.ActionValue = r.ActionValue ?? rule.ActionValue;
        return rule;
    }
}
