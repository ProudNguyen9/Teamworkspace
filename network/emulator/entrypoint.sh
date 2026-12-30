#!/bin/sh
set -e
mkdir -p /work/pcap /var/run/netns
python3 /opt/netlab/netlabd.py boot /work/topology.json
exec python3 /opt/netlab/netlabd.py serve
