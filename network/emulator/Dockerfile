# syntax=docker/dockerfile:1
# DNTU NetLab Emulator — cô lập hoàn toàn (--network=none), chạy các tiến trình độc lập:
# Linux ip netns + veth + VLAN-aware bridge + FRRouting + nftables + daemons dịch vụ thật + tcpdump.
# Không link mã GPL vào ứng dụng TeamWorkspace.
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
      iproute2 bridge-utils nftables iptables frr mstpd strongswan \
      dnsmasq nginx-light vsftpd tftpd-hpa rsyslog freeradius chrony \
      tcpdump iputils-ping traceroute curl openssh-client openssh-server \
      python3 ca-certificates procps \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/netlab /work /work/pcap /var/run/netns
COPY netlabd.py /opt/netlab/netlabd.py
COPY ios_transpiler.py /opt/netlab/ios_transpiler.py
COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r$//' /entrypoint.sh /opt/netlab/netlabd.py /opt/netlab/ios_transpiler.py \
    && chmod +x /entrypoint.sh /opt/netlab/netlabd.py

WORKDIR /work
EXPOSE 4500
ENTRYPOINT ["/entrypoint.sh"]
