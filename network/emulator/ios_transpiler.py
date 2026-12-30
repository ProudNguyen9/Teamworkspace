#!/usr/bin/env python3
"""Biên dịch cấu hình Cisco IOS / NetDevice JSON sang FRRouting + netlink + nftables."""

def ip_to_cidr(ip: str, mask: str) -> str:
    if not ip or not mask:
        return ""
    bits = sum(bin(int(o)).count("1") for o in mask.split(".") if o.isdigit())
    return f"{ip}/{bits}"


def generate_frr_config(device: dict) -> str:
    cfg = device.get("config") or {}
    hostname = cfg.get("hostname") or device.get("name") or device.get("id")
    lines = [
        "frr version 8.4",
        "frr defaults traditional",
        f"hostname {hostname}",
        "log syslog informational",
        "service integrated-vtysh-config",
        "!",
    ]
    for p in device.get("ports") or []:
        if p.get("ip") and p.get("mask") and not p.get("shutdown"):
            lines.append(f"interface {p['id']}")
            lines.append(f" ip address {ip_to_cidr(p['ip'], p['mask'])}")
            lines.append("!")

    for sr in cfg.get("staticRoutes") or []:
        if sr.get("prefix") and sr.get("mask") and sr.get("nextHop"):
            ad = f" {sr['ad']}" if sr.get("ad") and sr.get("ad") != 1 else ""
            lines.append(f"ip route {ip_to_cidr(sr['prefix'], sr['mask'])} {sr['nextHop']}{ad}")

    ospf = cfg.get("ospf")
    if ospf:
        lines.append("router ospf")
        if ospf.get("routerId"):
            lines.append(f" ospf router-id {ospf['routerId']}")
        for net in ospf.get("networks") or []:
            lines.append(f" network {net['network']} {net['wildcard']} area {net['area']}")
        lines.append("!")

    bgp = cfg.get("bgp")
    if bgp:
        lines.append(f"router bgp {bgp['localAs']}")
        for nb in bgp.get("neighbors") or []:
            lines.append(f" neighbor {nb['ip']} remote-as {nb['remoteAs']}")
        for net in bgp.get("networks") or []:
            lines.append(f" network {ip_to_cidr(net['prefix'], net['mask'])}")
        lines.append("!")

    lines.append("line vty")
    lines.append("!")
    return "\n".join(lines) + "\n"
