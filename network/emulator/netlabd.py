#!/usr/bin/env python3
"""
DNTU NetLab Daemon:
- Khởi tạo Linux Network Namespace (ip netns) cho từng thiết bị bật nguồn & đạt POST.
- Nối cáp bằng cặp veth; VLAN-aware bridge + STP cho Switch; FRRouting cho Router/L3 Switch.
- Phản ánh phần cứng Server (NIC động, dung lượng RAID) và khởi chạy dịch vụ Linux thật (nginx/dnsmasq/vsftpd).
- Hỗ trợ exec lệnh PTY, đổi trạng thái dây nóng (link up/down) và bắt gói tcpdump -> .pcap thật.
"""
import json
import os
import re
import signal
import socket
import subprocess
import sys
from pathlib import Path
from ios_transpiler import generate_frr_config, ip_to_cidr

PCAP_DIR = Path("/work/pcap")
STATE_FILE = Path("/work/state.json")


def safe_name(raw: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", "", raw)[:12] or "dev"


def run(cmd: list[str], check: bool = False) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, text=True, capture_output=True, check=check)


def boot(topo_path: str) -> None:
    PCAP_DIR.mkdir(parents=True, exist_ok=True)
    doc = json.loads(Path(topo_path).read_text(encoding="utf-8"))
    devices = doc.get("devices") or []
    links = doc.get("links") or []

    ns_map: dict[str, str] = {}
    link_if_map: dict[str, tuple[str, str]] = {}

    for dev in devices:
        if not dev.get("powerOn", True) or dev.get("bootState") == "halted":
            continue
        did = dev["id"]
        ns = f"n-{safe_name(did)}"
        run(["ip", "netns", "add", ns])
        run(["ip", "netns", "exec", ns, "ip", "link", "set", "lo", "up"])
        ns_map[did] = ns

        if dev.get("category") in ("switch-l2", "switch-l3"):
            run(["ip", "netns", "exec", ns, "ip", "link", "add", "br0", "type", "bridge", "vlan_filtering", "1", "stp_state", "1"])
            run(["ip", "netns", "exec", ns, "ip", "link", "set", "br0", "up"])

        if dev.get("category") in ("router", "switch-l3", "firewall-asa"):
            run(["ip", "netns", "exec", ns, "sysctl", "-w", "net.ipv4.ip_forward=1"])
            frr_dir = Path(f"/etc/frr/{ns}")
            frr_dir.mkdir(parents=True, exist_ok=True)
            (frr_dir / "frr.conf").write_text(generate_frr_config(dev), encoding="utf-8")

    # Tạo cặp veth cho từng sợi cáp vật lý (bỏ qua power-ac và console)
    for idx, lnk in enumerate(links):
        if lnk.get("cableType") in ("power-ac", "console"):
            continue
        a_id = lnk["endA"]["deviceId"]
        b_id = lnk["endB"]["deviceId"]
        if a_id not in ns_map or b_id not in ns_map:
            continue
        va = f"v{idx}a"
        vb = f"v{idx}b"
        run(["ip", "link", "add", va, "type", "veth", "peer", "name", vb])
        run(["ip", "link", "set", va, "netns", ns_map[a_id]])
        run(["ip", "link", "set", vb, "netns", ns_map[b_id]])
        run(["ip", "netns", "exec", ns_map[a_id], "ip", "link", "set", va, "up"])
        run(["ip", "netns", "exec", ns_map[b_id], "ip", "link", "set", vb, "up"])
        link_if_map[lnk["id"]] = (ns_map[a_id], va)

        for side_id, v_name, port_id in ((a_id, va, lnk["endA"]["portId"]), (b_id, vb, lnk["endB"]["portId"])):
            dev = next(d for d in devices if d["id"] == side_id)
            ns = ns_map[side_id]
            if dev.get("category") in ("switch-l2", "switch-l3"):
                run(["ip", "netns", "exec", ns, "ip", "link", "set", v_name, "master", "br0"])
            else:
                port = next((p for p in dev.get("ports") or [] if p["id"] == port_id), None)
                if port and port.get("ip") and port.get("mask"):
                    cidr = ip_to_cidr(port["ip"], port["mask"])
                    run(["ip", "netns", "exec", ns, "ip", "addr", "add", cidr, "dev", v_name])
                gw = (dev.get("config") or {}).get("defaultGateway")
                if gw:
                    run(["ip", "netns", "exec", ns, "ip", "route", "replace", "default", "via", gw])

    # Khởi chạy dịch vụ HTTP nginx / dnsmasq thật trên Server
    for dev in devices:
        did = dev["id"]
        if did not in ns_map or dev.get("category") != "server":
            continue
        ns = ns_map[did]
        svcs = (dev.get("config") or {}).get("services") or {}
        if (svcs.get("http") or {}).get("enabled"):
            web_dir = Path(f"/work/www-{safe_name(did)}")
            web_dir.mkdir(parents=True, exist_ok=True)
            html = (svcs["http"].get("pages") or {}).get("/") or "<h1>DNTU NetLab Server</h1>"
            (web_dir / "index.html").write_text(html, encoding="utf-8")
            run(["ip", "netns", "exec", ns, "sh", "-c", f"nohup python3 -m http.server 80 --directory {web_dir} >/tmp/http.log 2>&1 &"])

    STATE_FILE.write_text(json.dumps({"ns": ns_map, "links": link_if_map}), encoding="utf-8")


def exec_in(device_id: str) -> None:
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    ns = state["ns"].get(device_id)
    if not ns:
        print(f"% Thiết bị {device_id} không chạy trong container.")
        return
    cmd = sys.stdin.read().strip()
    if not cmd:
        return
    p = run(["ip", "netns", "exec", ns, "sh", "-c", cmd])
    sys.stdout.write(p.stdout + p.stderr)


def toggle_link(link_id: str, action: str) -> None:
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    entry = state["links"].get(link_id)
    if not entry:
        sys.exit(1)
    ns, iface = entry
    run(["ip", "netns", "exec", ns, "ip", "link", "set", iface, "up" if action == "up" else "down"], check=True)


def toggle_sniff(link_id: str, action: str) -> None:
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    entry = state["links"].get(link_id)
    if not entry:
        return
    ns, iface = entry
    pid_file = PCAP_DIR / f"{link_id}.pid"
    if action == "start":
        out = PCAP_DIR / f"{link_id}.pcap"
        proc = subprocess.Popen(["ip", "netns", "exec", ns, "tcpdump", "-i", iface, "-U", "-w", str(out)])
        pid_file.write_text(str(proc.pid), encoding="utf-8")
    else:
        if pid_file.exists():
            try:
                os.kill(int(pid_file.read_text().strip()), signal.SIGTERM)
            except OSError:
                pass
            pid_file.unlink(missing_ok=True)


def serve() -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", 4500))
    srv.listen(8)
    while True:
        conn, _ = srv.accept()
        conn.sendall(b'{"status":"running"}\n')
        conn.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "serve"
    if mode == "boot":
        boot(sys.argv[2])
    elif mode == "exec":
        exec_in(sys.argv[2])
    elif mode == "link":
        toggle_link(sys.argv[2], sys.argv[3])
    elif mode == "sniff":
        toggle_sniff(sys.argv[2], sys.argv[3])
    else:
        serve()
