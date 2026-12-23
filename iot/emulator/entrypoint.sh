#!/bin/sh
# QEMU ESP32 + pin socket + serial TCP + monitor + OpenEth NIC + MQTT broker.
# Biến môi trường:
#   FLASH_IMAGE  — đường dẫn flash image (mặc định /fw/flash_image.bin)
#   SERIAL_PORT  — cổng TCP UART0   (mặc định 5555)
#   PIN_PORT     — cổng TCP pin bus (mặc định 4321)
#   MON_PORT     — cổng TCP monitor (mặc định 4444)
#   MQTT_PORT    — cổng MQTT broker trong container (mặc định 1883)
#   HTTP_PORT    — cổng hostfwd: host/container:HTTP_PORT -> guest:80 (web server)
#   GDB          — đặt "1" để mở gdbserver tại cổng GDB_PORT (mặc định 1234)
#   GDB_PORT     — cổng gdbserver (mặc định 1234)
#   NO_NET       — đặt "1" để tắt NIC OpenEth
FLASH="${FLASH_IMAGE:-/fw/flash_image.bin}"
SERPORT="${SERIAL_PORT:-5555}"
PINPORT="${PIN_PORT:-4321}"
MONPORT="${MON_PORT:-4444}"
MQTTPORT="${MQTT_PORT:-1883}"
HTTPPORT="${HTTP_PORT:-8080}"
GDBPORT="${GDB_PORT:-1234}"

# MQTT broker nội bộ (mosquitto, listener ẩn danh, chỉ trong container).
# Firmware ESP32 kết nối tới 10.0.2.2:1883 (slirp host = loopback container).
mosquitto -c /etc/mosquitto/mosquitto.conf -p "$MQTTPORT" -d 2>/dev/null || true

NET_ARGS=""
if [ "${NO_NET:-0}" != "1" ]; then
  # OpenEth: slirp user networking — guest nhận IP qua DHCP (10.0.2.15),
  # host-side (container) luôn ở 10.0.2.2.  hostfwd: container:HTTP_PORT ->
  # guest:80 để guest chạy web server truy cập được từ ngoài.
  NET_ARGS="-nic user,model=open_eth,hostfwd=tcp:0.0.0.0:${HTTPPORT}-:80"
fi

# gdbserver (tuỳ chọn): -gdb tcp::GDB_PORT — kết nối bằng xtensa-esp-elf-gdb.
GDB_ARGS=""
[ "${GDB:-0}" = "1" ] && GDB_ARGS="-gdb tcp:0.0.0.0:${GDBPORT}"

# Slave devices theo session (DNTU iot-lab patch):
#   I2CDEV0 / I2CDEV1 — "type:addr[;type:addr...]" gắn vào bus i2c0/i2c1
#   SPIDEV           — "type:bus:cs_gpio[:devin_idx][;...]" gắn vào bus spi
#   DEVIN            — "idx:gpio[;...]" map đường devin -> chân GPIO
SOC_ARGS=""
[ -n "$I2CDEV0" ] && SOC_ARGS="$SOC_ARGS -global driver=xtensa.esp32,property=i2cdev0,value=$I2CDEV0"
[ -n "$I2CDEV1" ] && SOC_ARGS="$SOC_ARGS -global driver=xtensa.esp32,property=i2cdev1,value=$I2CDEV1"
[ -n "$SPIDEV" ]  && SOC_ARGS="$SOC_ARGS -global driver=xtensa.esp32,property=spidev,value=$SPIDEV"
[ -n "$DEVIN" ]   && SOC_ARGS="$SOC_ARGS -global driver=xtensa.esp32,property=devin,value=$DEVIN"

# Prefer wall time for interactive labs. Instruction counting can take a minute
# to boot on Docker Desktop. Keep the original clock for timing experiments.
CLOCK_ARGS=""
[ "${IOT_ICOUNT:-0}" = "1" ] && CLOCK_ARGS="-icount shift=2,sleep=on"

exec qemu-system-xtensa -nographic -machine esp32 \
  $CLOCK_ARGS \
  -drive file="$FLASH",if=mtd,format=raw \
  -global driver=esp32.gpio,property=strap_mode,value=0x12 \
  -serial "tcp:0.0.0.0:${SERPORT},server=on,wait=off" \
  -chardev "socket,id=pinchr,host=0.0.0.0,port=${PINPORT},server=on,wait=off" \
  -global driver=esp32.gpio,property=pins,value=pinchr \
  -monitor "tcp:0.0.0.0:${MONPORT},server=on,wait=off" \
  $NET_ARGS \
  $SOC_ARGS \
  $GDB_ARGS \
  "$@"
