using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

/// <summary>Tài liệu không gian thực hành IoT của một project (1-1 với Project loại Iot).</summary>
public sealed class IotProject : Entity, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    /// <summary>Mã nguồn Arduino sketch (.ino) — biên dịch thật bằng arduino-cli.</summary>
    public string SketchSource { get; set; } = "";
    /// <summary>Multi-file sketch: JSON [{name, content}] — null = chế độ file đơn (dùng SketchSource).</summary>
    public string? SketchFilesJson { get; set; }
    /// <summary>Sơ đồ mạch: danh sách linh kiện, dây nối, vị trí (JSON do frontend định nghĩa).</summary>
    public string CircuitJson { get; set; } = "";
    /// <summary>Token share read-only — null = không share.</summary>
    public Guid? ShareToken { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}
