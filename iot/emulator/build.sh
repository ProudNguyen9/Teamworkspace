#!/bin/sh
# fw-build: biên dịch sketch tại /work/sketch -> /out/flash_image.bin
# Dùng trong image dntu/iot-fwbuild: docker create ... sh /usr/local/bin/fw-build
set -e
mkdir -p /out
echo "[fw-build] arduino-cli compile esp32:esp32:esp32 /work/sketch"
arduino-cli compile --fqbn esp32:esp32:esp32 --output-dir /out /work/sketch
BOOT_APP0=$(find /root/.arduino15/packages/esp32 -name boot_app0.bin | head -1)
echo "[fw-build] merge flash image"
esptool.py --chip esp32 merge_bin --fill-flash-size 4MB -o /out/flash_image.bin \
  0x1000 /out/sketch.ino.bootloader.bin \
  0x8000 /out/sketch.ino.partitions.bin \
  0xe000 "$BOOT_APP0" \
  0x10000 /out/sketch.ino.bin
echo "[fw-build] done"
ls -la /out
