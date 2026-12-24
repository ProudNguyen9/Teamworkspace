# PROGRESS — Module "IoT Thực hành" (theo PROMPT_IOT.md)

## Trạng thái tổng
- Đang ở: **Giai đoạn 3 — HOÀN THÀNH** (MQTT/OpenEth thật E2E + IR NEC thật + RFID hành vi + dashboard IoT), sẵn sàng sang Giai đoạn 4
- Cập nhật lần cuối: 2026-12-11 — sau khi verify E2E Lab 5 (`IR code: 0x00FF906F` qua click remote trên UI)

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

## Giai đoạn 3 — KẾT QUẢ KIỂM CHỨNG (đã chạy thật)
| Mục | Kết quả | Bằng chứng |
|---|---|---|
| OpenEth / mạng thật | `-nic user,model=open_eth`: firmware chạy driver OpenCores ethmac tự viết (regs @0x3FF69000, 128 BDs, TX_RD/CRC/WR + RX_E/WRAP) + esp_netif custom driver (post_attach + action_connected) → DHCP 10.0.2.15, TCP thật qua slirp | `iot/firmware/mqttlab/mqttlab.ino` |
| MQTT E2E | mosquitto trong container (10.0.2.2:1883); PubSubClient trên TCP thật → publish `dntu/iot/temp` đến được subscriber ngoài, subscribe `dntu/iot/led` nhận được | e2e PASS, `iot/evidence-phase3-mqtt.png` |
| MQTT bridge backend | MQTTnet client nối cổng publish của container, subscribe `#` → hub event `mqtt`; `PublishMqtt`/`WriteSerial`/`PinCommand` trên hub + REST `/mqtt`,`/serial`,`/cmd` | SimManager.cs, IotSimHub.cs, IotEndpoints.cs |
| IR remote NEC | Patch QEMU: lệnh `ir <pin> <code_hex>` — timer ảo phát khung NEC demodulated (9ms+4.5ms+32×(560+560/1690)+trailing burst). Click nút remote trên canvas → `ir` qua hub → firmware decode → `IR code: 0x00FF906F` | `iot/evidence-phase3-ir.png` |
| RFID RC522 | hành vi — kéo thẻ vào vùng 110px của đầu đọc → `RFID:<uid>` vào UART0 → firmware check whitelist → `THE ... hop le` | e2e RFID-PASS |
| Dashboard IoT | tab Dashboard: gauge/switch/chart widgets từ `circuit.dashboard`, nhận `mqtt` events, publish xuống topic | `iot/evidence-phase3-mqtt.png` |
| MQTT console | tab MQTT: log subscribe + form publish | IotLabPage.tsx |
| Tests/build | `dotnet build` 0 lỗi · `dotnet test --no-build` 17/17 · `npm run build` PASS | CI outputs |

## Lỗi đã gặp & sửa (GĐ3)
- Arduino core thiếu `esp_eth_mac_new_openeth` (symbol có trong idf nhưng header ẩn) → viết driver ethmac trần trong sketch.
- Netif `up=0` mãi: `ESP_NETIF_INHERENT_DEFAULT_ETH` không có AUTOUP → cần `esp_netif_action_connected` sau action_start.
- Deadlock handshake: RX pump ở `loop()` trong khi `mqtt.connect()` block `select()` 3s cùng thread → SYN-ACK nằm trong BD → tách `oe_poll_rx` sang FreeRTOS task riêng.
- RX `receive_reject` ở QEMU: cần `MODER_PRO` (promiscuous) cho frame broadcast/chưa khớp MAC.
- `pulseIn()` Arduino bỏ qua xung hiện tại → cặp (burst,space) lệch pha, leader-space nhận space bit0 → decode luôn 0 → viết `levelUs()` đo bằng `micros()` khớp cạnh.
- Chân GPIO15 (RTC) trôi LOW (không pull-up, RTCIO chưa model) → `levelUs(LOW)` đo 40ms+ → leader bị reject: sửa sketch bắt cạnh xuống thật + UI gửi `set <pin> 1` bias idle-HIGH (mô phỏng pull-up nội của VS1838B) trước lệnh `ir`.
- NEC thiếu trailing burst → space bit31 timeout 3006 → bit31 sai =1 → thêm step 66 (560µs) → decode đúng `0x00FFA25D`.
- Hub `PinCommand` whitelist chỉ `usonic`/`dump` → `ir`/`set`/`rel` bị drop âm thầm qua đường UI (REST `/cmd` vẫn đi) → mở whitelist.
- Patch QEMU phải regenerate bằng `git diff <upstream-sha> HEAD` (093b0c3) kể từ khi clone có commit WIP.

## Linh kiện GĐ3 — mức độ thật
| Linh kiện | Mức |
|---|---|
| Đầu thu IR + Remote NEC | **thật giao thức** — QEMU timer ảo phát khung NEC đúng µs, firmware decode thật |
| RFID RC522 + thẻ | hành vi — kéo thẻ → `RFID:<uid>` vào UART0 (QEMU thiếu SPI) |
| Wi-Fi/MQTT | **thật** — OpenEth MAC + slirp + mosquitto thật trong container |

## Bước kế tiếp
- ~~(tuỳ chọn) endpoint tải firmware .bin + esptool-js~~ → đã làm: `GET /api/v1/iot/sim/{sid}/firmware` + nút "Nạp firmware" chế độ Board thật (xem GĐ4).

---

# Giai đoạn 4 — Linh kiện rời · Mô phỏng điện · Phân tích · Chấm bài · Board thật · 3D (đang làm)

## Đã xong (frontend, build PASS + E2E)
| Hạng mục | Chi tiết | Bằng chứng |
|---|---|---|
| Solver điện | `circuitSim.ts`: linh kiện = cạnh dẫn giữa nets; Gauss-Seidel tuyến tính hoá điốt (g·vf bơm dòng + Ron); nguồn = GND/3V3/VIN/GPIO/extra (595 Q, L293D OUT); 2 pass cho transistor switch; elemI/netV/ledState/warnings | test tay: R330+LED@3.3V→3.71mA 'ok', không trở→65mA 'burn'+cảnh báo, NPN switch KCL đúng |
| Linh kiện rời | resistor (vạch màu), capacitor, diode, S8050/S8550, NTC/LDR rời, pot, 74HC595 (emulation cạnh SH/ST+DS→Q latch), L293D (EN+IN→OUT) | iotModel.ts + renderers CircuitCanvas |
| Multimeter | tab "Đồng hồ" → bật que đo → click chân: que A/B, áp net, ΔV, thông mạch (cùng net), dòng qua phần tử | `evidence-phase4-meter.png` (A=2.074V LED drop, B=3.300V GPIO2, led 3.71mA) |
| Logic analyzer | tab "Logic": dạng sóng từ pin events QEMU (cửa sổ 6s, ≤14 kênh) | `evidence-phase4-scope.png` (GPIO2 vuông 500ms) |
| Chấm bài | preset có `checks[]`: serial regex / pin toggle-saw0-saw1 / mqtt topic → nút "Chấm bài" → báo cáo từng tiêu chí | `2/2 đạt` trên Lab 1 |
| Board thật | toggle Sim↔Board thật; Web Serial (`realBoard.ts`): connect 115200 → UART→serial monitor, TX gửi lên board; dòng `PIN:<g>:<0|1>` từ firmware → pinStates→mạch ảo sáng theo board | code xong; chưa test phần cứng (cần Chrome/Edge + board thật) |
| Nạp firmware board thật | `GET /api/v1/iot/sim/{sid}/firmware` → `flash_image.bin` 4MB (owner-check, 404 nếu chưa build); `espFlash.ts` dynamic-import esptool-js: requestPort → ESPLoader sync → writeFlash addr 0 (merged image) % tiến độ → hard_reset; nút "Nạp firmware" ở chế độ Board thật | E2E headless: tải 4096KB qua endpoint + huỷ chọn cổng graceful (`evidence-fw-flash.png`); flash thật cần board vật lý |
| Cảnh 3D | Board3D.tsx (three+R3F): đế breadboard, board ESP32+pin dots theo pinStates, LED cầu phát sáng theo ledState, trở/tụ/diode/transistor/nút, dây nối cong; kéo để xoay; toggle 2D/3D | `evidence-phase4-3d.png` |
| Presets | 5 mạch lab nối LED qua trở 330Ω (đúng thực hành; solver báo burn nếu nối thẳng) + `checks` chấm bài cho cả 9 lab | iotLabs.ts |
| Lab 8 · 74HC595 | shiftOut(DS23,SH18)+latch ST5 → 8 LED qua trở 330Ω; emulation SH/ST edge → Q → `extra` nguồn → solver thắp LED | `evidence-lab8-grade.png` **3/3 đạt** |
| Lab 9 · L293D | EN1=GPIO4, IN1/IN2=GPIO16/17 → OUT1/OUT2 `extra` nguồn → motor `netLevel` → quay 2 chiều + hãm | `evidence-lab9-grade.png` **4/4 đạt** |

## Lỗi đã gặp & sửa (GĐ4)
- Solver: LED/diode tuyến tính hoá sai → dòng LED=0 trong khi trở dẫn 9mA (vi phạm KCL). Fix: cạnh vf = conductance 1/Ron + bơm `g*vf` vào tử số KCL theo vòng lặp (piecewise-linear), on/off theo dv vòng trước → LED rơi ~2.07V, dòng 3.71mA khớp lý thuyết.
- `elemI` chia nhầm RON_LED cho cạnh B-E (g=1/200) → thêm field `ron` per-edge.
- Playwright `has-text("3D")` khớp nhầm nút palette "+ L293D" → toggle 3D không bật; click pin probe cần tính letterbox preserveAspectRatio của SVG.
- `q1:be` g=1/200 báo 21.7mA thay vì 2.17mA — cùng lỗi `ron` trên.

## Còn lại / giới hạn GĐ4
- Flash board thật đã có đầy đủ đường (endpoint + esptool-js + UI) — phần ROM-sync/writeFlash chỉ verify được trên phần cứng thật (headless không có serial device).
- Pin-state bridge board thật qua convention `PIN:` — cần firmware in dòng đó (docs trong code).
- Logic analyzer chỉ đo pin socket QEMU (không đo bus bên trong).
- `saw0/saw1/toggle` của chấm bài chỉ áp được cho chân OUTPUT board hoặc chân inject (`set`) — pin socket không phát event cho input do QEMU drive (`ir`, `usonic` ECHO).

## Stress test trên UI (6/6 PASS)
- T1 LED nối thẳng không trở → cảnh báo "quá dòng … cần trở" hiện trên UI.
- T2 dây 3V3→GND → cảnh báo "Chập nguồn".
- T3 spam nút 15 click → 16-17 sự kiện BTN PRESSED/RELEASED trên serial, không kẹt.
- T4 Dừng → chạy lại → F5 → session re-attach, "QEMU đang chạy" giữ nguyên.
- T5 chấm Lab 3 → ban đầu 2/3 (check `saw1` GPIO18 ECHO không thể đạt vì input-side không phát pin event) → đổi check sang serial `echo µs` → **3/3**.
- T6 POST /sim khi session đang chạy → 200, không leak (thay session cũ).

---

# Giai đoạn 5 — Mô hình 3D để gắn mạch

## Đã xong (mô hình nằm trong `circuitJson.model`)
- Khung "Mô hình 3D" cạnh khung mạch (Mạch · Mô hình 3D · Cả hai, `Alt+M`), mã ở `frontend/src/pages/iot/model3d/`.
- 299 vật dụng tự lắp trong 14 nhóm (có thêm bếp, văn phòng, chăn nuôi, nhà xưởng, y tế; danh mục ở `catalog.ts`, `catalogMore.ts`, hình ở `moreHome/moreCity/moreTech.tsx`), vật liệu có vân và độ nhám sinh bằng mã (gạch, ngói, gỗ, cỏ, kính...), không dùng ảnh ngoài; linh kiện của mạch dán được lên tường, mái, cột.
- Thư viện mẫu: 18 mẫu (thêm bếp, lớp học, văn phòng, nhà kho, trang trại, phòng bệnh, sân chơi, nhà ga, công trường, trung tâm đô thị) và 13 bài lab, có ảnh xem trước, tìm kiếm, lọc nhóm.
- Chế độ Vận hành: vật thể và môi trường tạo số đo cho cảm biến; servo, relay, bơm, đèn làm mô hình chuyển động.
- Lab 19 (bãi giữ xe), Lab 20 (bồn nước), Lab 21 (nhà thông minh). Trang share xem được mô hình.
- Lab 19, 20, 21 đã biên dịch và chạy thật trên QEMU, cơ cấu trên mô hình đáp ứng đúng.
- Sửa bộ giả lập ADC (`iotlab-periph.patch`): đọc nhiều kênh liên tiếp không còn trả giá trị của kênh trước. Cần build lại image `dntu/iot-sim`.
- Quạt/bơm qua relay hở nay hiện tắt (`partIO.loadPower`).
- Dựng ảnh như chụp (`studio.ts`): thao tác thì vẽ nhanh, đứng yên thì phơi sáng dần; có bóng mềm, ánh hắt, cảnh đêm.
- Ghép mảnh: kéo gần dưới 0,7 cm thì hút khít mép, `Ctrl+J` dính mọi mảnh đang chạm thành một khối.
- Khói và khí ga (`air.ts`): lưới khí 3D theo tường, mái, cửa thật; khói nổi lên trần, ga đọng sàn, chỉ thoát qua khe hở hoặc quạt hút. MQ đo nồng độ đúng tại chỗ gắn.
- Vận hành: xe và người tự đi, dừng đèn đỏ, tránh nhau; kiện hàng chạy trên băng chuyền; béc phun và mưa dập được lửa; còi có tiếng. Mục "Tạo tình huống" châm lửa, xả ga; nút nhấc mái chỉ để nhìn, khói vẫn bị mái chặn.
- Lab 22–31 (`modelScenarios.ts`): báo cháy và rò ga, tưới tự động, đèn công viên, thùng rác, ngã tư, chống trộm, phòng ngủ, băng chuyền, chống ngập, chữa cháy.
- 13 bài lab 3D đã chạy firmware thật trên QEMU với thao tác tự động, đạt 38/38 tiêu chí chấm. Riêng Lab 22 đã chạy và chấm trong giao diện.
- Sửa bộ giả lập: `INPUT_PULLUP` trên các chân RTC (0, 2, 4, 12–15, 25–27, 32, 33) trước đây đọc ra 0. Cần build lại image `dntu/iot-sim`.
- Đèn LED nối qua điện trở nay sáng mờ theo PWM (`partIO.gpioVia`).
- Mặt cắt (`Section.tsx`): cắt mặt bằng, cắt trước, cắt bên, có thanh trượt; mặt bị cắt tô đặc, nửa đã bỏ không đổ bóng. Bấm đúp vào chỗ nào thì đứng vào chỗ đó.
- Đi trong nhà (`Walker.tsx`, `walk.ts`, `WalkHud.tsx`): góc nhìn thứ nhất, va chạm với tường, cửa, đồ đạc; người chơi là vật thật nên PIR, siêu âm và xe đều phản ứng. WASD, Shift, E cầm/đặt, F kéo dây, R xoay, Q bỏ; có nút cho màn cảm ứng.
- Hộp điều khiển (`hub.ts`, vật `iot-hub`): "Gom mạch vào hộp" đưa board, relay, nguồn vào một hộp dời được khắp nhà; dây ra từng cảm biến tự đi men tường, tránh ô cửa (`Cables.tsx`). Đấu dây trong nhà ghi thẳng vào mạch.
- Lab 32 (`modelHome.ts`) và mẫu "Nhà nhiều phòng": đã chạy firmware trên QEMU, cửa/PIR, quạt, báo ga, bơm tưới, mái hiên, đèn đáp ứng đúng.
- Tải lại trang giữa phiên: server phát lại mức chân, PWM, màn hình mới nhất (`PinSnapshot`, có unit test).

## Giới hạn
- Tải lại trang giữa phiên thì mất nội dung Serial cũ và phải nạp lại bài lab mới chấm được.
- Khói, ga, cháy là mô phỏng thời gian thực để học, không dùng để tính an toàn cháy nổ.
- Board AVR chưa mô phỏng cảm biến siêu âm.
- Máy có phần mềm diệt virus chặn HTTPS (ví dụ Avast): `docker build` lỗi chứng chỉ; tạo image nền có sẵn chứng chỉ gốc rồi thêm `--build-context debian:bookworm-slim=docker-image://<image-nền>`.
