#!/bin/sh
# QEMU ESP32 + pin socket + serial TCP + monitor + OpenEth NIC + MQTT broker.
# Biến môi trường:
#   FLASH_IMAGE  — đường dẫn flash image (mặc định /fw/flash_image.bin)
#   SERIAL_PORT  — cổng TCP UART0   (mặc định 5555)
#   PIN_PORT     — cổng TCP pin bus (mặc định 4321)
#   MON_PORT     — cổng TCP monitor (mặc định 4444)
#   MQTT_PORT    — cổng MQTT broker trong container (mặc định 1883)
#   NO_NET       — đặt "1" để tắt NIC OpenEth
FLASH="${FLASH_IMAGE:-/fw/flash_image.bin}"
SERPORT="${SERIAL_PORT:-5555}"
PINPORT="${PIN_PORT:-4321}"
MONPORT="${MON_PORT:-4444}"
MQTTPORT="${MQTT_PORT:-1883}"

# MQTT broker nội bộ (mosquitto, listener ẩn danh, chỉ trong container).
# Firmware ESP32 kết nối tới 10.0.2.2:1883 (slirp host = loopback container).
mosquitto -c /etc/mosquitto/mosquitto.conf -p "$MQTTPORT" -d 2>/dev/null || true

NET_ARGS=""
if [ "${NO_NET:-0}" != "1" ]; then
  # OpenEth: slirp user networking — guest nhận IP qua DHCP (10.0.2.15),
  # host-side (container) luôn ở 10.0.2.2.
  NET_ARGS="-nic user,model=open_eth"
fi

exec qemu-system-xtensa -nographic -machine esp32 \
  -drive file="$FLASH",if=mtd,format=raw \
  -global driver=esp32.gpio,property=strap_mode,value=0x12 \
  -serial "tcp:0.0.0.0:${SERPORT},server=on,wait=off" \
  -chardev "socket,id=pinchr,host=0.0.0.0,port=${PINPORT},server=on,wait=off" \
  -global driver=esp32.gpio,property=pins,value=pinchr \
  -monitor "tcp:0.0.0.0:${MONPORT},server=on,wait=off" \
  $NET_ARGS \
  "$@"
