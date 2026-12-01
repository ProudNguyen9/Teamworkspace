using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace TeamWorkspace.SharedKernel;

public static class Hashes
{
    public static string Sha256(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
    public static string RandomToken(int bytes = 48) => Convert.ToBase64String(RandomNumberGenerator.GetBytes(bytes)).Replace("+", "-").Replace("/", "_").TrimEnd('=');
    public static string Otp() => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
}

public abstract class Entity
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public interface ISoftDelete { DateTimeOffset? DeletedAt { get; set; } }

public interface IUpdatable { DateTimeOffset UpdatedAt { get; set; } }

public sealed record Paged<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public static class Slugs
{
    public static string Slugify(string input)
    {
        var normalized = input.Trim().ToLowerInvariant().Replace('đ', 'd').Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var c in normalized)
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark) sb.Append(c);
        var slug = Regex.Replace(sb.ToString().Normalize(NormalizationForm.FormC), "[^a-z0-9]+", "-").Trim('-');
        return slug.Length > 48 ? slug[..48].Trim('-') : slug;
    }

    public static string StripHtml(string? html) =>
        string.IsNullOrEmpty(html) ? "" : Regex.Replace(Regex.Replace(html, "<[^>]+>", " "), "\\s+", " ").Trim();
}
