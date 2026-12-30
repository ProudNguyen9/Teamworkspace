using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.NetLab;

/// <summary>Tài liệu phòng Lab Mạng & Lắp ráp Server (1-1 với Project loại Network).</summary>
public sealed class NetProject : Entity, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    /// <summary>Tài liệu NetDoc đầy đủ dạng JSON (devices, Server BOM, links, zones, checks, 3D layout).</summary>
    public string TopologyJson { get; set; } = "";
    /// <summary>Cấu hình startup/running CLI mở rộng tách riêng (tùy chọn).</summary>
    public string? ConfigsJson { get; set; }
    /// <summary>Trạng thái bố cục 3D phòng máy Data Center tách riêng (tùy chọn).</summary>
    public string? Physical3dJson { get; set; }
    /// <summary>Token chia sẻ read-only công khai — null = tắt chia sẻ.</summary>
    public Guid? ShareToken { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}
