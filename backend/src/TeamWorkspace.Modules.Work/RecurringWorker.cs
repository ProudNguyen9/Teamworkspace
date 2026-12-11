using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

/// <summary>
/// Worker nền của module Work — mỗi phút một lần:
/// 1) chạy các quy tắc automation theo thời gian (sắp hạn / quá hạn);
/// 2) sinh công việc từ các lịch định kỳ đến hạn.
/// </summary>
public sealed class RecurringWorker(IServiceProvider sp, ILogger<RecurringWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try { await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken); } // chờ migrate/seed
        catch (OperationCanceledException) { return; }
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await TickAsync(stoppingToken); }
                catch (Exception ex) when (ex is not OperationCanceledException)
                { log.LogError(ex, "RecurringWorker tick thất bại"); }
            }
        }
        catch (OperationCanceledException) { }
    }

    private async Task TickAsync(CancellationToken ct)
    {
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
        var bus = scope.ServiceProvider.GetRequiredService<IEventBus>();
        await Automations.RunTimeBasedAsync(db, bus, ct);
        await SpawnRecurringAsync(db, bus, ct);
    }

    private static async Task SpawnRecurringAsync(TwDbContext db, IEventBus bus, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var due = await db.Set<RecurringItem>().Where(r => r.Active && r.NextRunAt <= now).Take(50).ToListAsync(ct);
        if (due.Count == 0) return;

        foreach (var ri in due)
        {
            if (ri.Until is not null && today > ri.Until) { ri.Active = false; continue; }
            var p = await db.Set<Project>().FirstOrDefaultAsync(x => x.Id == ri.ProjectId, ct);
            var ws = await db.Set<Modules.Workspaces.Workspace>().FirstOrDefaultAsync(x => x.Id == ri.WorkspaceId, ct);
            if (p is null || ws is null) { ri.Active = false; continue; }

            JsonElement pl = default;
            var hasPl = false;
            try { pl = JsonDocument.Parse(ri.PayloadJson).RootElement.Clone(); hasPl = true; } catch (JsonException) { }
            Guid? GuidOf(string n) => hasPl && pl.TryGetProperty(n, out var e) && e.ValueKind == JsonValueKind.String && Guid.TryParse(e.GetString(), out var g) ? g : null;
            List<Guid> GuidList(string n)
            {
                var l = new List<Guid>();
                if (hasPl && pl.TryGetProperty(n, out var arr) && arr.ValueKind == JsonValueKind.Array)
                    foreach (var e in arr.EnumerateArray())
                        if (e.ValueKind == JsonValueKind.String && Guid.TryParse(e.GetString(), out var g)) l.Add(g);
                return l;
            }
            string? Str(string n) => hasPl && pl.TryGetProperty(n, out var e) && e.ValueKind == JsonValueKind.String ? e.GetString() : null;
            int? Int(string n) => hasPl && pl.TryGetProperty(n, out var e) && e.ValueKind == JsonValueKind.Number && e.TryGetInt32(out var v) ? v : null;

            var stateId = GuidOf("stateId");
            if (stateId is null || !await db.Set<WorkflowState>().AnyAsync(s => s.Id == stateId && s.ProjectId == p.Id, ct))
                stateId = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.IsDefault).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
                    ?? await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => s.Id).FirstOrDefaultAsync(ct);

            var item = new WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId,
                Sequence = await ItemSeq.NextAsync(db, p.Id, ct),
                Title = ri.Title, StateId = stateId.GetValueOrDefault(),
                KindId = GuidOf("kindId"),
                Priority = Enum.TryParse<Priority>(Str("priority"), true, out var pr) ? pr : Priority.None,
                DescriptionHtml = Str("descriptionHtml") ?? "",
                DescriptionText = Str("descriptionText") ?? "",
                EstimatePoints = Int("estimatePoints"),
                TeamId = GuidOf("teamId"),
                MilestoneId = GuidOf("milestoneId"),
                DueDate = Int("dueOffsetDays") is { } off ? today.AddDays(off) : null,
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            foreach (var a in GuidList("assigneeIds").Distinct())
                if (await db.Set<Modules.Workspaces.WorkspaceMember>().AnyAsync(m => m.WorkspaceId == ws.Id && m.UserId == a, ct))
                    db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = a });
            foreach (var l in GuidList("labelIds").Distinct())
                if (await db.Set<Label>().AnyAsync(x => x.Id == l && x.ProjectId == p.Id, ct))
                    db.Add(new WorkItemLabel { ItemId = item.Id, LabelId = l });
            foreach (var m in GuidList("moduleIds").Distinct())
                if (await db.Set<Module>().AnyAsync(x => x.Id == m && x.ProjectId == p.Id, ct))
                    db.Add(new WorkItemModule { ItemId = item.Id, ModuleId = m });
            ActivityLog.Add(db, item.Id, ri.CreatedBy, "created", "recurring", ri.Id.ToString(), null);
            await Automations.RunForItemAsync(db, bus, ws.Slug, p, item, AutomationTrigger.ItemCreated, null, ct);
            await db.SaveChangesAsync(ct);
            await bus.PublishAsync(new WorkItemEvent(ws.Id, ws.Slug, p.Id, p.Key, item.Id, p.Key + "-" + item.Sequence, item.Title,
                "created", ri.CreatedBy ?? Guid.Empty, GuidList("assigneeIds"), [], [], []), ct);

            // lùi/tiến lịch chạy tiếp theo
            do { ri.NextRunAt = Advance(ri.NextRunAt, ri.Freq, ri.Interval); } while (ri.NextRunAt <= now);
            if (ri.Until is not null && DateOnly.FromDateTime(ri.NextRunAt.UtcDateTime) > ri.Until) ri.Active = false;
        }
        await db.SaveChangesAsync(ct);
    }

    private static DateTimeOffset Advance(DateTimeOffset at, RecurrenceFreq freq, int interval) => freq switch
    {
        RecurrenceFreq.Daily => at.AddDays(interval),
        RecurrenceFreq.Monthly => at.AddMonths(interval),
        _ => at.AddDays(7 * interval),
    };
}
