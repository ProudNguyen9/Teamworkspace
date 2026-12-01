using System.Net.Mail;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace TeamWorkspace.SharedKernel;

public sealed class ApiException(int status, string code, string message, IDictionary<string, string[]>? errors = null) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
    public IDictionary<string, string[]>? Errors { get; } = errors;

    public static ApiException BadRequest(string message, string? field = null) =>
        new(400, "bad_request", message, field is null ? null : new Dictionary<string, string[]> { [field] = [message] });
    public static ApiException Unauthorized(string message = "Báº¡n cáº§n ÄÄng nháº­p.") => new(401, "unauthorized", message);
    public static ApiException Forbidden(string message = "Báº¡n khÃ´ng cÃ³ quyá»n thá»±c hiá»n thao tÃ¡c nÃ y.") => new(403, "forbidden", message);
    public static ApiException NotFound(string message = "KhÃ´ng tÃ¬m tháº¥y dá»¯ liá»u.") => new(404, "not_found", message);
    public static ApiException Conflict(string message, string? field = null) =>
        new(409, "conflict", message, field is null ? null : new Dictionary<string, string[]> { [field] = [message] });
}

/// <summary>Gom lá»i theo tá»«ng trÆ°á»ng rá»i nÃ©m má»t láº§n (HTTP 422).</summary>
public sealed class Validation
{
    private readonly Dictionary<string, List<string>> _errors = [];

    public Validation Add(string field, string message)
    {
        if (!_errors.TryGetValue(field, out var list)) _errors[field] = list = [];
        list.Add(message);
        return this;
    }

    public Validation Required(string? value, string field, string label, int max = 0, int min = 0)
    {
        var v = value?.Trim();
        if (string.IsNullOrEmpty(v)) return Add(field, $"{label} lÃ  báº¯t buá»c.");
        if (min > 0 && v.Length < min) Add(field, $"{label} tá»i thiá»u {min} kÃ½ tá»±.");
        if (max > 0 && v.Length > max) Add(field, $"{label} tá»i Äa {max} kÃ½ tá»±.");
        return this;
    }

    public Validation MaxLength(string? value, string field, string label, int max) =>
        value is not null && value.Length > max ? Add(field, $"{label} tá»i Äa {max} kÃ½ tá»±.") : this;

    public Validation Email(string? value, string field = "email")
    {
        if (string.IsNullOrWhiteSpace(value)) return Add(field, "Email lÃ  báº¯t buá»c.");
        try { var a = new MailAddress(value.Trim()); if (a.Address != value.Trim() || !value.Contains('.')) Add(field, "Email khÃ´ng há»£p lá»."); }
        catch { Add(field, "Email khÃ´ng há»£p lá»."); }
        return this;
    }

    public Validation When(bool condition, string field, string message) => condition ? Add(field, message) : this;

    public Validation Url(string? value, string field = "url")
    {
        if (string.IsNullOrWhiteSpace(value)) return Add(field, "URL là bắt buộc.");
        if (!Uri.TryCreate(value.Trim(), UriKind.Absolute, out var u) || (u.Scheme != "http" && u.Scheme != "https")) Add(field, "URL không hợp lệ.");
        return this;
    }

    public void ThrowIfInvalid()
    {
        if (_errors.Count == 0) return;
        var first = _errors.First().Value.First();
        throw new ApiException(422, "validation_failed", first, _errors.ToDictionary(k => k.Key, v => v.Value.ToArray()));
    }
}

public static class ErrorHandling
{
    public static IApplicationBuilder UseApiErrors(this IApplicationBuilder app) => app.Use(async (ctx, next) =>
    {
        try { await next(); }
        catch (ApiException ex) when (!ctx.Response.HasStarted)
        {
            ctx.Response.StatusCode = ex.Status;
            await ctx.Response.WriteAsJsonAsync(new { code = ex.Code, message = ex.Message, errors = ex.Errors });
        }
        catch (DbUpdateConcurrencyException) when (!ctx.Response.HasStarted)
        {
            ctx.Response.StatusCode = 409;
            await ctx.Response.WriteAsJsonAsync(new { code = "conflict", message = "Dá»¯ liá»u vá»«a ÄÆ°á»£c ngÆ°á»i khÃ¡c cáº­p nháº­t. Vui lÃ²ng táº£i láº¡i." });
        }
        catch (BadHttpRequestException ex) when (!ctx.Response.HasStarted)
        {
            ctx.Response.StatusCode = 400;
            await ctx.Response.WriteAsJsonAsync(new { code = "bad_request", message = "Dá»¯ liá»u gá»­i lÃªn khÃ´ng há»£p lá».", detail = ex.Message });
        }
        catch (Exception ex) when (!ctx.Response.HasStarted)
        {
            ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Api").LogError(ex, "Unhandled error {Path}", ctx.Request.Path);
            ctx.Response.StatusCode = 500;
            await ctx.Response.WriteAsJsonAsync(new { code = "server_error", message = "ÄÃ£ cÃ³ lá»i há» thá»ng. Vui lÃ²ng thá»­ láº¡i sau." });
        }
    });
}
