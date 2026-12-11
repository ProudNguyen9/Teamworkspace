# PROGRESS — Module "IoT Thực hành" (theo PROMPT_IOT.md)

## Trạng thái tổng
- Đang ở: **Giai đoạn 0 — HOÀN THÀNH** (đã kiểm chứng end-to-end), sẵn sàng sang Giai đoạn 1
- Cập nhật lần cuối: 2026-12-11 — sau khi verify E2E + chụp bằng chứng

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
- ⇒ Quyết định: build QEMU từ `espressif/qemu` nhánh `esp-develop` + patch riêng (tiến trình độc lập, GPL an toàn).

## Baseline
- Repo có ~93 file WIP chưa commit từ phiên trước (tính năng TeamWorkspace, không liên quan IoT) → đã commit baseline.
- Backend `dotnet build`: PASS (0 lỗi, 2 cảnh báo NU1510). `dotnet test --no-build`: **17/17 PASS**. Frontend `npm run build`: PASS.

## Giai đoạn 0 — KẾT QUẢ KIỂM CHỨNG (đã chạy thật)
Lệnh: `docker build -f emulator/Dockerfile -t dntu/iot-sim:phase0 .` → `docker run -d -p 4321:4321 -p 5555:5555 -p 4444:4444` → `dotnet run` bridge :5900.

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| Firmware biên dịch thật | arduino-cli + esp32:esp32@3.3.5 → blink.ino.bin (282KB) + esptool merge → flash_image.bin 4MB | log build #14 |
| QEMU ESP32 build từ source + patch | 1547 object ninja, link OK; chạy `Adding SPI flash device` rồi boot ROM | log build #14, docker logs |
| Boot ROM | cần `esp32-v3-rom.bin` + `-app.bin` từ release `esp-develop-9.2.2-20260417`, đặt `/usr/local/share/qemu/` | esp32.c:922-947 |
| GPIO output | `pin 2 0/1` đảo mỗi ~500ms; `state out 4 en f84 in 800044` | node TCP test |
| GPIO input inject | `set 23 0` → firmware `digitalRead(23)=0` → serial `BTN PRESSED`; `rel 23` → `BTN RELEASED` | node TCP + serial |
| Pull-up IO_MUX | `in` bit23=1 sau boot (INPUT_PULLUP trên chân non-RTC đúng) | `state ... in 800044` |
| UART serial | `LED ON/OFF` + `BTN PRESSED/RELEASED` stream qua TCP 5555 | node TCP test |
| Bridge WS + web | pin socket + serial → /ws; POST /api/pin inject; index.html render realtime | Playwright |
| Ảnh chụp | `iot/evidence-phase0.png` (nhả nút), `iot/evidence-phase0-pressed.png` (giữ nút → BTN PRESSED) | 2 file PNG |

## Lỗi đã gặp & sửa
- `dotnet test` lock DLL do API dev (PID 22384, :5215) đang chạy → `--no-build` → 17/17 pass. KHÔNG kill process người dùng.
- QEMU configure "C compiler cc not found" → thêm `build-essential` qemubuild.
- Heredoc qua shell bị cắt file → dùng write tool.
- `exec /entrypoint.sh: no such file or directory` → file CRLF (write tool trên Windows) → `sed -i 's/\r$//'` + `.gitattributes` eol=lf cho `*.sh`/Dockerfile/`*.patch`/`*.ino`.
- `ROM code binary not found` → QEMU esp32 cần 2 ROM blob trong `share/qemu`; thêm stage `romdl` tải tarball release, trích ROM.
- `-bios` nhận ELF không phải raw ROM → bỏ `-bios`, để QEMU `qemu_find_file` tự tìm trong share/qemu.
- Inject `pin 4 0` không ăn → cú pháp đúng là `set <n> <v>` / `rel <n>` (parser patch), sửa test.
- `in` bit4=0 dù INPUT_PULLUP → GPIO4 là chân RTC: `gpio_pullup_en` ghi RTCIO (chưa mô phỏng); đồng thời offset IO_MUX ESP32 phi tuyến → thêm bảng tra `esp32_iomux_reg_to_pin` (theo esp-idf io_mux_reg.h) → sửa; cuối cùng đổi nút sang GPIO23 (non-RTC) cho đúng hành vi pull-up.

## Hạn chế còn lại (ghi nhận cho các giai đoạn sau)
- Wi-Fi/BT: QEMU không có → Phase 3 dùng OpenEth (slirp) cho TCP/UDP/MQTT ảo.
- I2C/SPI/RMT/ADC/touch/ULP/GPIO interrupt/GPIO matrix: không có → cảm biến bus (Phase 2) phải mức "hành vi" hoặc mở rộng patch.
- Pull-up chân RTC: RTCIO region chưa mô phỏng → pull-up mặc định không lên trên chân RTC; inject `set`/`rel` vẫn lái được. Có thể map RTCIO sau nếu cần.
- LEDC: thanh ghi có nhưng không route ra GPIO (không GPIO matrix) → PWM ra chân phải mô phỏng bù.

## Bước kế tiếp
- Commit Giai đoạn 0 → Giai đoạn 1: loại project IoT trong backend + workspace canvas (breadboard/dây/editor/Serial Monitor/linh kiện số).
