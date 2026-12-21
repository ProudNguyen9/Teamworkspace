# syntax=docker/dockerfile:1
# ============================================================================
# DNTU IoT Sim — ESP32 QEMU emulator image (Giai đoạn 0)
# Build context = thư mục iot/  (docker build -f emulator/Dockerfile .)
# QEMU (GPLv2) chạy như tiến trình riêng; firmware biên dịch thật bằng
# arduino-cli (GPLv3, dùng như công cụ build). Không link QEMU vào code ứng dụng.
# ============================================================================

# ---------- Stage 1: biên dịch firmware Arduino thật -> flash_image.bin ------
FROM debian:bookworm-slim AS fwbuild
ARG ESP32_CORE_VERSION=3.3.5
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl ca-certificates xz-utils python3 python3-pip python3-venv \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://downloads.arduino.cc/arduino-cli/arduino-cli_latest_Linux_64bit.tar.gz \
      | tar -xz -C /usr/local/bin
RUN arduino-cli config init --overwrite \
 && arduino-cli config add board_manager.additional_urls \
      https://espressif.github.io/arduino-esp32/package_esp32_index.json \
 && arduino-cli core update-index \
 && arduino-cli core install esp32:esp32@${ESP32_CORE_VERSION} \
 && arduino-cli core install arduino:avr
RUN pip3 install --break-system-packages "esptool>=4.7"
# Thư viện Arduino cho các bài lab (MIT): PubSubClient cho MQTT.
RUN arduino-cli lib install "PubSubClient@2.8"
# Thư viện nội bộ: DNTUNet — shim WiFi-compatible trên OpenEth cho QEMU.
COPY firmware-libs/DNTUNet /root/Arduino/libraries/DNTUNet
COPY emulator/build.sh /usr/local/bin/fw-build
RUN chmod +x /usr/local/bin/fw-build
WORKDIR /work
RUN mkdir -p /work/sketch /out
COPY firmware/blink /work/blink
RUN mkdir -p /out \
 && arduino-cli compile --fqbn esp32:esp32:esp32 --output-dir /out /work/blink \
 && BOOT_APP0=$(find /root/.arduino15/packages/esp32 -name boot_app0.bin | head -1) \
 && esptool.py --chip esp32 merge_bin --fill-flash-size 4MB -o /out/flash_image.bin \
      0x1000 /out/blink.ino.bootloader.bin \
      0x8000 /out/blink.ino.partitions.bin \
      0xe000 "$BOOT_APP0" \
      0x10000 /out/blink.ino.bin \
 && ls -la /out

# ---------- Stage 2: build QEMU Espressif (esp-develop) + patch pin socket ---
FROM debian:bookworm-slim AS qemubuild
ARG QEMU_REPO=https://github.com/espressif/qemu
ARG QEMU_COMMIT=093b0c343e5457f16ead57d89cf2a75361cf3acf
RUN apt-get update && apt-get install -y --no-install-recommends \
      git build-essential ninja-build pkg-config python3 python3-venv python3-pip \
      libglib2.0-dev libpixman-1-dev libgcrypt20-dev libslirp-dev \
      zlib1g-dev flex bison ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN git init qemu && cd qemu \
 && git remote add origin ${QEMU_REPO} \
 && git fetch --depth 1 origin ${QEMU_COMMIT} \
 && git checkout FETCH_HEAD
COPY emulator/gpio-pinsocket.patch /src/qemu/gpio-pinsocket.patch
COPY emulator/iotlab-periph.patch /src/qemu/iotlab-periph.patch
COPY emulator/iotlab-wired.patch /src/qemu/iotlab-wired.patch
COPY emulator/iotlab-aux.patch /src/qemu/iotlab-aux.patch
RUN cd qemu && git apply gpio-pinsocket.patch && git apply iotlab-periph.patch \
 && git apply iotlab-wired.patch && git apply iotlab-aux.patch
WORKDIR /src/qemu
# BuildKit cache mount: ninja objects sống sót qua các lần build -> patch
# iteration chỉ biên dịch lại file thay đổi.
RUN --mount=type=cache,target=/src/qemu/build,id=qemuxtn \
    mkdir -p build && cd build \
 && ../configure --target-list=xtensa-softmmu \
      --enable-gcrypt --enable-slirp \
      --disable-user --disable-docs --disable-gtk --disable-sdl \
      --disable-vnc --disable-capstone --disable-opengl \
      --disable-virglrenderer --disable-xen --disable-brlapi \
      --disable-curl --disable-curses --disable-glusterfs \
      --disable-libnfs --disable-libiscsi --disable-libusb \
      --disable-smartcard --disable-usb-redir --disable-tpm \
      --disable-nettle --disable-gnutls --disable-lzo --disable-snappy \
      --disable-zstd --disable-libudev --disable-rdma --disable-spice \
      --disable-werror \
 && ninja -j"$(nproc)" qemu-system-xtensa \
 && cp qemu-system-xtensa /src/qemu-system-xtensa

# ---------- Stage 3: lấy ESP32 boot ROM (blob phát hành kèm QEMU release) -----
FROM debian:bookworm-slim AS romdl
ARG QEMU_REL=esp-develop-9.2.2-20260417
ARG QEMU_REL_FILE=esp_develop_9.2.2_20260417
RUN apt-get update && apt-get install -y --no-install-recommends \
      curl ca-certificates xz-utils \
    && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL "https://github.com/espressif/qemu/releases/download/${QEMU_REL}/qemu-xtensa-softmmu-${QEMU_REL_FILE}-x86_64-linux-gnu.tar.xz" \
      -o /tmp/qemu-rel.tar.xz \
 && mkdir -p /rom \
 && tar -xJf /tmp/qemu-rel.tar.xz -C /rom --strip-components=3 \
      qemu/share/qemu/esp32-v3-rom.bin qemu/share/qemu/esp32-v3-rom-app.bin \
 && ls -la /rom

# ---------- Stage 4: runtime -------------------------------------------------
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      libglib2.0-0 libpixman-1-0 libgcrypt20 libslirp0 zlib1g mosquitto \
    && rm -rf /var/lib/apt/lists/* \
    && printf 'listener 1883\nallow_anonymous true\n' > /etc/mosquitto/mosquitto.conf
COPY --from=qemubuild /src/qemu-system-xtensa /usr/local/bin/
COPY --from=fwbuild /out/flash_image.bin /fw/flash_image.bin
COPY --from=romdl /rom/esp32-v3-rom.bin /usr/local/share/qemu/esp32-v3-rom.bin
COPY --from=romdl /rom/esp32-v3-rom-app.bin /usr/local/share/qemu/esp32-v3-rom-app.bin
COPY emulator/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
# 5555 = UART0 (serial), 4321 = pin socket, 4444 = QEMU monitor (HMP),
# 1883 = MQTT broker, 8080 = hostfwd -> guest:80, 1234 = gdbserver (GDB=1)
EXPOSE 4321 4444 5555 1883 8080 1234
ENTRYPOINT ["/entrypoint.sh"]
