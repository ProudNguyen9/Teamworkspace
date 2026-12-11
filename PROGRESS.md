# PROGRESS — Module "IoT Thực hành" (theo PROMPT_IOT.md)

## Trạng thái tổng
- Đang ở: **Giai đoạn 0** (thử nghiệm kỹ thuật)
- Cập nhật lần cuối: 2026-12-11 — bắt đầu phiên

## Môi trường đã khảo sát
- Docker Desktop 29.4.0 (Linux containers) — OK
- Node v22.14.0, npm 11.3.0 — OK
- .NET SDK 10.0.303 — OK; `dotnet build` backend: **0 lỗi**
- SQL LocalDB MSSQLLocalDB: Running; Redis: giả định chạy sẵn theo AGENTS.md
- Python/Arduino CLI: không có trên host → chạy trong Docker
- Playwright: có sẵn tại `../capture-runner/node_modules/playwright`

## Tem tài liệu QEMU (esp-develop, khảo sát source thật)
- Máy `esp32` (xtensa): `esp32.gpio` KHÔNG set `out_off/in_off/enable_off` → GPIO_OUT không được model, pin không quan sát được. UART/timers/LEDC/eFuse/flash/crypto/TWAI/SDMMC/OpenEth có; Wi-Fi/BT/USB/RMT/GP-SPI/I2C/I2S/ULP không.
- Chip RISC-V (esp32c3+): có offset GPIO_OUT, nhưng GPIO_IN chỉ loopback — không inject input.
- ⇒ Quyết định: build QEMU từ `espressif/qemu` nhánh `esp-develop` + patch riêng (tiến trình độc lập, GPL an toàn):
  1. Set offset thanh ghi GPIO cho máy esp32 (OUT=0x04, W1TS=0x08, W1TC=0x0C, ENABLE=0x20, ENABLE_W1TS=0x24, ENABLE_W1TC=0x28, IN=0x3C, 40 chân).
  2. Thêm chardev "pins": phát sự kiện `pin <n> <0|1>` khi OUT/ENABLE đổi; nhận `set <n> <0|1>` để lái chân input.

## Baseline
- Repo có ~93 file WIP chưa commit từ phiên trước (tính năng TeamWorkspace, không liên quan IoT).
- Backend `dotnet build`: PASS (0 lỗi, 2 cảnh báo NU1510).

## Nhật ký
- [x] Đọc AGENTS.md + PROMPT_IOT.md, khảo sát repo & môi trường
- [ ] Commit baseline WIP
- [ ] iot/: Dockerfile QEMU + patch gpio pinsocket
- [ ] Firmware blink (Arduino CLI trong Docker) → flash_image.bin
- [ ] Bridge .NET + trang web hiển thị LED GPIO2 + serial
- [ ] Chạy E2E, chụp ảnh, báo cáo ngoại vi QEMU

## Lỗi đã gặp
- (chưa có)
