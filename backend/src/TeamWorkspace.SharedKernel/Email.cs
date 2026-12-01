using System.Collections.Concurrent;
using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace TeamWorkspace.SharedKernel;

public sealed class SmtpSettings
{
    public string Host { get; set; } = "";
    public int Port { get; set; } = 587;
    public string User { get; set; } = "";
    public string Password { get; set; } = "";
    public bool UseSsl { get; set; } = true;
    public string FromAddress { get; set; } = "no-reply@dntu.edu.vn";
    public string FromName { get; set; } = "DNTU TeamWorkspace";
    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);
}

public interface ISmtpSettingsProvider
{
    Task<SmtpSettings> GetAsync(CancellationToken ct = default);
}

public sealed class ConfigSmtpSettingsProvider(IConfiguration config) : ISmtpSettingsProvider
{
    public Task<SmtpSettings> GetAsync(CancellationToken ct = default) =>
        Task.FromResult(config.GetSection("Smtp").Get<SmtpSettings>() ?? new SmtpSettings());
}

public sealed record SentMail(string To, string Subject, string Html, DateTimeOffset At);

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string html, CancellationToken ct = default);
}

public sealed class DevMailbox
{
    private readonly ConcurrentDictionary<string, List<SentMail>> _boxes = new(StringComparer.OrdinalIgnoreCase);
    public void Add(SentMail m) { var l = _boxes.GetOrAdd(m.To, _ => []); lock (l) { l.Add(m); if (l.Count > 20) l.RemoveAt(0); } }
    public IReadOnlyList<SentMail> For(string to) => _boxes.TryGetValue(to, out var l) ? l.ToArray() : [];
}

/// <summary>Gửi SMTP nếu đã cấu hình; luôn lưu hộp thư dev để kiểm thử cục bộ.</summary>
public sealed class SmtpEmailSender(ISmtpSettingsProvider settings, DevMailbox mailbox, ILogger<SmtpEmailSender> log) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string html, CancellationToken ct = default)
    {
        mailbox.Add(new SentMail(to, subject, html, DateTimeOffset.UtcNow));
        var s = await settings.GetAsync(ct);
        if (!s.IsConfigured) { log.LogInformation("SMTP chưa cấu hình — email '{Subject}' tới {To} chỉ lưu ở hộp thư dev.", subject, to); return; }
        using var client = new SmtpClient(s.Host, s.Port) { EnableSsl = s.UseSsl, Credentials = string.IsNullOrEmpty(s.User) ? null : new NetworkCredential(s.User, s.Password) };
        using var msg = new MailMessage { From = new MailAddress(s.FromAddress, s.FromName), Subject = subject, Body = html, IsBodyHtml = true };
        msg.To.Add(to);
        await client.SendMailAsync(msg, ct);
    }
}

public static class EmailTemplates
{
    public static string Layout(string title, string bodyHtml, string? cta = null, string? ctaUrl = null) => $"""
        <div style="font-family:Segoe UI,Arial,sans-serif;background:#f7f8fa;padding:32px">
          <div style="max-width:520px;margin:0 auto;background:#fff;border-top:4px solid #ab1f24;padding:32px;border:1px solid #e5e7eb">
            <div style="font-weight:700;color:#ab1f24;letter-spacing:.04em;font-size:13px;text-transform:uppercase">DNTU TeamWorkspace</div>
            <h1 style="font-family:Georgia,serif;font-size:22px;color:#24262b;margin:12px 0">{WebUtility.HtmlEncode(title)}</h1>
            <div style="color:#525760;font-size:15px;line-height:1.6">{bodyHtml}</div>
            {(cta is null ? "" : $"<p style=\"margin-top:24px\"><a href=\"{ctaUrl}\" style=\"background:#ab1f24;color:#fff;padding:10px 20px;text-decoration:none;font-weight:600\">{WebUtility.HtmlEncode(cta)}</a></p>")}
            <p style="margin-top:28px;font-size:12px;color:#8a8f98">Đại học Công nghệ Đồng Nai · Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email.</p>
          </div>
        </div>
        """;

    public static string Otp(string code, string purpose) => Layout(purpose,
        $"<p>Mã xác nhận của bạn:</p><p style=\"font-size:32px;letter-spacing:8px;font-weight:700;color:#24262b\">{code}</p><p>Mã có hiệu lực trong 15 phút.</p>");
}
