# PROGRESS — Module "IoT Thực hành" (theo PROMPT_IOT.md)

## Trạng thái tổng
- Đang ở: **Giai đoạn 2 — HOÀN THÀNH** (linh kiện mới + ultrasonic giao thức thật trong QEMU + bài lab presets), sẵn sàng sang Giai đoạn 3
- Cập nhật lần cuối: 2026-12-11 — sau khi verify E2E Lab 3 (khoảng cách ~60.4-61.2cm vs slider 60cm, QEMU timer ảo)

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

## Giai đoạn 1 — KẾT QUẢ KIỂM CHỨNG (đã chạy thật qua UI)
Môi trường test: API bản mới chạy trên `:5216` (build ra `D:\temp\api-iot-bin` để tránh lock DLL của dev server :5215 — KHÔNG kill PID người dùng), Vite dev `:5174` với `API_PROXY_TARGET`/`VITE_PORT` (vite.config + orval.config đã hỗ trợ env override).

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| Project.Kind + migration | `ProjectKind{Software,Iot}`, migration `20261211120000_IotLab` apply thật lên LocalDB (`ALTER TABLE Projects ADD Kind`, `CREATE TABLE IotProjects`) | log EF migrations khi boot :5216 |
| API IoT doc | GET/PUT `…/projects/{pid}/iot/` — auto-tạo sketch+circuit mặc định, phân quyền ProjectAccess | curl 200 |
| Sim session | POST `…/iot/sim` → fwbuild container compile sketch thật → iot-sim container `-P` chạy QEMU → status `running` ~8s | REST poll + `docker ps` |
| Inject pin REST | POST `/api/v1/iot/sim/{sid}/pin` `{pin:23,level:0}` / `{pin:23}` (rel) → 204 | curl |
| SignalR hub | `/hubs/iot-sim` JoinSession + events `status/build/serial/pin/state` | E2E Playwright |
| UI IoT Lab | route `/:slug/projects/:pid/iot`, Monaco editor (C++, lazy chunk), canvas SVG ESP32+LED+nút+dây, palette thêm linh kiện, serial/build/pins panel | `iot/evidence-phase1-*.png` |
| E2E nhấn nút | Playwright nhấn nút trên canvas → firmware in `BTN PRESSED`/`BTN RELEASED` trên serial | evidence-phase1-btn.png + console log |
| Re-attach session | reload trang khi sim đang chạy → GET sim → join lại hub, tiếp tục nhận events | evidence-phase1-lab.png |
| Tests/build | `dotnet build` 0 lỗi · `dotnet test --no-build` 17/17 · `npm run build` PASS (api-usage guard OK) | CI outputs |

## Lỗi đã gặp & sửa (GĐ1)
- `docker create --name X sh /path dntu/img`: command phải đứng SAU image — tách `options`/`command` trong DockerCli.CreateAsync.
- `docker cp` vào container chưa start: cần `/work/sketch` tồn tại trong image → `RUN mkdir -p /work/sketch`.
- `docker cp` Windows: host dir kết thúc `\` → escape dấu nháy → lỗi "filename syntax is incorrect" → truyền path không trailing slash.
- Git Bash mangle `/usr/local/bin/fw-build` khi test tay (MSYS path conv) — SimManager spawn process trực tiếp không bị.
- Monaco worker: exports map của `monaco-editor` yêu cầu specifier KHÔNG có `esm/vs/` (`monaco-editor/editor/editor.worker?worker`).
- SimReaper/StopAsync dọn session khiến status poll về 404 sau khi fail — thêm `log.LogWarning` cho nhánh ApiException để debug được.

## Linh kiện GĐ1 — mức độ thật
| Linh kiện | Mức |
|---|---|
| ESP32 DevKit 30-pin | thật (firmware chạy trên QEMU+patch) |
| LED | thật — sáng theo `pin` event từ GPIO output qua nets |
| Nút bấm | thật — inject `set/rel` vào pin socket → firmware `digitalRead` |
| Buzzer | hành vi — active theo mức chân (QEMU không PWM ra chân) |
| Servo | hành vi — horn quay theo mức chân (LEDC không route ra GPIO) |
| Keypad 4×4 | thật logic — giả lập nối hàng↔cột theo mức cột firmware đang lái |

## Giai đoạn 2 — KẾT QUẢ KIỂM CHỨNG (đã chạy thật)
| Mục | Kết quả | Bằng chứng |
|---|---|---|
| Linh kiện mới | LED RGB, 7 đoạn, PIR, relay, động cơ DC, HC-SR04, LDR, biến trở — render SVG + palette + badge mức thật/hành vi | CircuitCanvas.tsx, iotModel.ts |
| Ultrasonic TRIG→ECHO | Patch QEMU: lệnh `usonic <trig> <echo> <pulse_us>` — firmware kéo TRIG 10µs → cạnh xuống → `QEMUTimer` (virtual clock) lái ECHO high đúng pulse_us → `pulseIn` đo được. Độ trễ host KHÔNG tham gia timing | `iot-sim` image rebuild, E2E lab3 |
| E2E Lab 3 | Playwright: nạp lab → biên dịch → QEMU chạy → serial `Khoang cach: 60.3–61.2 cm` (slider 60cm, echo ~3495–3550µs ≈ 3480 lý thuyết) | `iot/evidence-phase2-ultrasonic.png`, `iot/evidence-phase2-lab3-circuit.png` |
| Bài lab mẫu | dropdown "Bài lab mẫu" nạp sketch+circuit: Lab1 blink, Lab2 nút+LED, Lab3 ultrasonic, Lab4 PIR | `iotLabs.ts` |
| Backend | hub `PinCommand` + REST `POST /{sid}/cmd` (whitelist `usonic`/`dump`, chống control chars) | IotSimHub.cs, IotEndpoints.cs |
| Tests/build | `dotnet test --no-build` 17/17 · `npm run build` PASS | CI outputs |

## Lỗi đã gặp & sửa (GĐ2)
- `\n` trong JS template literal → newline thật trong chuỗi C `printf("...\n")` → arduino-cli "missing terminating quote", mọi session fail 404 → escape `\\n` trong iotLabs.ts. **Bài học: C code trong template literal phải escape `\n` → `\\n`.**
- ECHO inject từ host qua SignalR+TCP trễ ~12ms → đo sai (60cm đọc thành ~290cm) → chuyển timing vào QEMU bằng `QEMUTimer` trên virtual clock → chính xác ±2%.
- `git diff` chỉ ra phần chưa staged → patch cũ đã `git add` trong clone → dùng `git diff HEAD`.

## Linh kiện GĐ2 — mức độ thật
| Linh kiện | Mức |
|---|---|
| LED RGB | thật — 3 kênh R/G/B theo pin events |
| 7 đoạn | thật — các đoạn a–g theo pin events |
| PIR | thật — bấm/nhả phát `set/rel` vào OUT → firmware digitalRead |
| Relay | thật logic — tiếp điểm đóng/mở theo mức chân IN |
| HC-SR04 | **thật giao thức** — QEMU bắt cạnh TRIG, timer ảo phát ECHO đúng µs; `pulseIn` đo thật |
| Động cơ DC | hành vi — quay theo mức IN1/IN2/EN (không có driver thật) |
| LDR / biến trở | hành vi — slider chỉ chỉnh trạng thái hiển thị (QEMU thiếu ADC → `analogRead` không có tín hiệu thật) |
| DHT22 | chưa làm — giao thức 1-wire timing phức tạp, để GĐ3+ nếu cần |

## Bước kế tiếp
- Giai đoạn 3: RFID (hành vi), IR, Wi-Fi/MQTT ảo qua OpenEth (slirp trong QEMU — ESP32 có OpenEth MAC), dashboard IoT.
