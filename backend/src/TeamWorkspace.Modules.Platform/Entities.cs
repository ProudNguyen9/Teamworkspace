using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Platform;

public sealed class FileAsset : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long Size { get; set; }
    public string StoragePath { get; set; } = "";
    public Guid UploadedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class ItemAttachment : Entity, ISoftDelete
{
    public Guid ItemId { get; set; }
    public Guid AssetId { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Webhook : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Url { get; set; } = "";
    public string Secret { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public bool OnItemCreated { get; set; } = true;
    public bool OnItemUpdated { get; set; } = true;
    public bool OnItemDeleted { get; set; }
    public bool OnComment { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class WebhookDelivery : Entity
{
    public Guid WebhookId { get; set; }
    public string EventType { get; set; } = "";
    public string PayloadJson { get; set; } = "";
    public int? StatusCode { get; set; }
    public bool Success { get; set; }
    public string? Error { get; set; }
}

public sealed class ApiToken : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public Guid UserId { get; set; }
    public string Name { get; set; } = "";
    public string TokenHash { get; set; } = "";
    public string Prefix { get; set; } = "";
    /// <summary>Quyền của token, phân tách bằng dấu phẩy: read (đọc dữ liệu), write (tạo/sửa).</summary>
    public string Scopes { get; set; } = "read,write";
    public DateTimeOffset? ExpiresAt { get; set; }
    public DateTimeOffset? LastUsedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
