#!/bin/sh
# QEMU ESP32 + pin socket + serial TCP + monitor.
# Biến môi trường:
#   FLASH_IMAGE  — đường dẫn flash image (mặc định /fw/flash_image.bin)
#   SERIAL_PORT  — cổng TCP UART0   (mặc định 5555)
#   PIN_PORT     — cổng TCP pin bus (mặc định 4321)
#   MON_PORT     — cổng TCP monitor (mặc định 4444)
FLASH="${FLASH_IMAGE:-/fw/flash_image.bin}"
SERPORT="${SERIAL_PORT:-5555}"
PINPORT="${PIN_PORT:-4321}"
MONPORT="${MON_PORT:-4444}"

exec qemu-system-xtensa -nographic -machine esp32 \
  -drive file="$FLASH",if=mtd,format=raw \
  -global driver=esp32.gpio,property=strap_mode,value=0x12 \
  -serial "tcp:0.0.0.0:${SERPORT},server=on,wait=off" \
  -chardev "socket,id=pinchr,host=0.0.0.0,port=${PINPORT},server=on,wait=off" \
  -global driver=esp32.gpio,property=pins,value=pinchr \
  -monitor "tcp:0.0.0.0:${MONPORT},server=on,wait=off" \
  "$@"
