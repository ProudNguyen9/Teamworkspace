#!/bin/sh
# fw-build: biên dịch sketch tại /work/sketch -> /out
#   - ESP32 (mặc định): merge -> /out/flash_image.bin
#   - FQBN khác (vd arduino:avr:uno): giữ .hex -> /out/firmware.hex
# Biến môi trường:
#   FQBN — board fqbn (mặc định esp32:esp32:esp32)
#   LIBS — danh sách thư viện cần cài trước khi compile ("A@x.y,B@x.y")
set -e
mkdir -p /out
rm -f /out/*   # /out trong image có sẵn blink bake — dọn sạch trước khi build
FQBN="${FQBN:-esp32:esp32:esp32}"

if [ -n "$LIBS" ]; then
  echo "$LIBS" | tr ',' '\n' | while IFS= read -r lib; do
    [ -z "$lib" ] && continue
    echo "[fw-build] arduino-cli lib install \"$lib\""
    arduino-cli lib install "$lib" || echo "[fw-build] WARN: cai dat that bai: $lib"
  done
fi

echo "[fw-build] arduino-cli compile $FQBN /work/sketch"
arduino-cli compile --fqbn "$FQBN" --output-dir /out /work/sketch

case "$FQBN" in
  esp32:*)
    BOOT_APP0=$(find /root/.arduino15/packages/esp32 -name boot_app0.bin | head -1)
    echo "[fw-build] merge flash image"
    esptool.py --chip esp32 merge_bin --fill-flash-size 4MB -o /out/flash_image.bin \
      0x1000 /out/sketch.ino.bootloader.bin \
      0x8000 /out/sketch.ino.partitions.bin \
      0xe000 "$BOOT_APP0" \
      0x10000 /out/sketch.ino.bin
    ;;
  *)
    # Board khác ESP32 (Uno/AVR...): lấy .hex do arduino-cli sinh ra
    HEX=$(find /out -maxdepth 1 -name '*.hex' | head -1)
    cp "$HEX" /out/firmware.hex
    echo "[fw-build] hex output: $(basename "$HEX") -> firmware.hex"
    ;;
esac
echo "[fw-build] done"
ls -la /out
