# iot/ — Module "IoT Thực hành" (ESP32 mô phỏng thật trên web)

Kiến trúc Giai đoạn 0:

```
Arduino sketch (.ino)               Web browser
        │                                 ▲
        ▼                                 │ WebSocket /ws
 arduino-cli (Docker) ── flash_image.bin  │
        │                                 │
        ▼                                 │
 QEMU ESP32 (esp-develop + pin patch) ────┘
        │  ├─ serial TCP :5555  (UART0)
        │  ├─ pin socket :4321  (pin <n> <lvl> / set <n> <lvl>)
        │  └─ monitor    :4444  (HMP)
        ▼
   SimBridge (.NET minimal API, :5900)
```

## Chạy nhanh Giai đoạn 0

```powershell
# 1. Build image (lần đầu ~15-25 phút: tải arduino core + build QEMU từ source)
cd iot
docker build -f emulator/Dockerfile -t dntu/iot-sim:phase0 .

# 2. Chạy emulator (firmware blink đã bake sẵn trong image ở /fw/flash_image.bin)
docker run --rm -d --name iot-sim -p 4321:4321 -p 5555:5555 -p 4444:4444 dntu/iot-sim:phase0

# 3. Chạy bridge (host .NET 10)
cd bridge
dotnet run
# -> mở http://localhost:5900 : LED GPIO2 nhấp nháy + serial log + nút GPIO23
```

Muốn chạy firmware khác: mount thư mục chứa `flash_image.bin` vào `/fw`
(`-v %cd%\build:/fw`) hoặc build lại image sau khi sửa `firmware/blink/blink.ino`.

## Giao thức pin socket (patch `emulator/gpio-pinsocket.patch`)

- QEMU -> host: `state out <hex64> en <hex64> in <hex64>` (khi kết nối/lệnh `dump`),
  `pin <n> <0|1>` mỗi khi mức hiệu dụng của chân đổi (OUT & ENABLE).
- host -> QEMU: `set <n> <0|1>` lái chân input, `rel <n>` trả về pull-up mặc định,
  `dump` yêu cầu phát lại toàn trạng thái.

## Ngoại vi QEMU ESP32 — kết quả khảo sát (esp-develop @ 093b0c3)

| Ngoại vi | QEMU gốc | Ghi chú |
|---|---|---|
| CPU Xtensa dual-core | ✅ | chạy firmware thật |
| UART0-2 | ✅ | serial qua TCP chardev |
| Timer groups, WDT | ✅ | |
| NOR flash/PSRAM/eFuse | ✅ | |
| LEDC (PWM regs) | ✅ | thanh ghi có, nhưng không route ra chân |
| AES/SHA/RSA/RNG/TWAI/SDMMC | ✅ | |
| Ethernet (OpenEth, slirp) | ✅ | networking giả lập (không phải Wi-Fi) |
| GPIO out/in | ⚠️ patch | upstream không model trên máy esp32; patch bật OUT/ENABLE/IN 2 bank + socket |
| GPIO interrupt | ❌ | chưa nối vào int matrix |
| Pull-up chân RTC (0,2,4,12-15,25-27,32-39) | ❌ | firmware ghi vùng RTCIO chưa mô phỏng → pull-up mặc định không lên; dùng `set`/`rel` vẫn lái được; chân non-RTC (5,16-24) pull-up qua IO_MUX hoạt động đúng |
| Wi-Fi / Bluetooth | ❌ | dùng OpenEth thay cho TCP/UDP/MQTT |
| GP-SPI / I2C / I2S / RMT | ❌ | cảm biến qua bus này phải mô phỏng bù (Giai đoạn 2+) |
| ADC / touch / ULP / USB | ❌ | |

## License

- QEMU GPLv2 — chạy tiến trình riêng trong container, giao tiếp socket; không link.
- arduino-cli GPLv3, esptool GPL — công cụ build trong image.
- arduino-esp32 core LGPL-2.1 — firmware user build bằng toolchain chuẩn Arduino.
- Patch `gpio-pinsocket.patch` sửa QEMU — phần QEMU vẫn GPLv2, phân phối dạng source/binary riêng.
