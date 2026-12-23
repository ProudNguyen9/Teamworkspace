using System.Text.Json;
using TeamWorkspace.Modules.IotLab;
using Xunit;

namespace TeamWorkspace.Tests;

/// <summary>Tải lại trang giữa phiên mô phỏng phải nhận đủ mức chân và PWM hiện tại.</summary>
public class PinSnapshotTests
{
    private static List<string> Lines(PinSnapshot s) =>
        s.Replay().Select(e => e.Kind + " " + JsonSerializer.Serialize(e.Payload)).ToList();

    [Fact]
    public void Replays_latest_level_routes_before_pwm()
    {
        var s = new PinSnapshot();
        s.Accept("state out 0 en 0 in 0");
        s.Accept("pwm 0 50 75");
        s.Accept("route 13 79");
        s.Accept("pin 33 0");
        s.Accept("pin 33 1");
        s.Accept("pwm 0 50 125");

        var l = Lines(s);
        Assert.Equal(4, l.Count);
        Assert.StartsWith("state", l[0]);
        Assert.Contains("\"p\":33,\"v\":1", l[1]);
        Assert.Contains("route 13 79", l[2]);
        Assert.Contains("pwm 0 50 125", l[3]);
    }

    [Fact]
    public void Full_state_replaces_older_pins_and_bad_lines_are_ignored()
    {
        var s = new PinSnapshot();
        s.Accept("pin 26 1");
        s.Accept("state out 0 en 4000000 in 0");
        Assert.Null(s.Accept("rac"));
        Assert.Equal("dev", s.Accept("dht 4 ok")!.Value.Kind);
        Assert.Single(Lines(s));
    }
}
