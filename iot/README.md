# iot/ — Module "IoT Thực hành" (ESP32 mô phỏng thật trên web)

Kiến trúc Giai đoạn 1 (trong app):

```
Sketch (Monaco) → PUT …/iot           Circuit JSON (SVG canvas)
       │                                    │
       ▼ POST …/iot/sim                     ▼ pin events / inject
 SimManager (.NET) ── docker create/cp/start ──► dntu/iot-fwbuild (arduino-cli)
       │                                          dntu/iot-sim (QEMU+patch)
       ▼ SignalR /hubs/iot-sim ◄── pin socket :4321 · UART :5555 (cổng publish ngẫu nhiên)
 IotLabPage (React): serial monitor, build log, pins, nút/keypad inject
```

## Images

```powershell
cd iot
docker build -f emulator/Dockerfile -t dntu/iot-fwbuild --target fwbuild .   # biên dịch sketch bất kỳ
docker build -f emulator/Dockerfile -t dntu/iot-sim .                         # runtime QEMU
```

`fwbuild`: container nhận sketch qua `docker cp` → `sh /usr/local/bin/fw-build` → `/out/flash_image.bin`.
`iot-sim`: QEMU esp32 chạy `/fw/flash_image.bin`, expose 4321/4444/5555 (`-P`).

## API (module `TeamWorkspace.Modules.IotLab`)

- `GET/PUT /api/v1/workspaces/{slug}/projects/{pid}/iot/` — sketch + circuit (1-1 với project kind=Iot)
- `POST …/iot/sim` · `GET …/iot/sim` — mở/đọc phiên
- `GET …/iot/blynk` — kiểm tra cấu hình của đồ án, chỉ trả về `configured` và `server`
- `GET/DELETE /api/v1/iot/sim/{sid}` · `POST …/pin` · `POST …/serial`
- Hub `/hubs/iot-sim`: `JoinSession`, `SetPin`, `WriteSerial`, `WatchBlynk`; events `status|build|serial|pin|state`

## Kết nối Blynk Cloud không cần board thật

Backend dùng [Device HTTPS API](https://docs.blynk.io/en/blynk.cloud/device-https-api) để đồng bộ Virtual Pin.
Sketch chạy trong mô phỏng, **không cần Wi-Fi, thư viện Blynk hay token trong sketch**.
Đây không phải phiên kết nối liên tục bằng `Blynk.begin()`: trạng thái Online/Offline trong Blynk có thể khác với “Đang đồng bộ” trong lab.

### 1. Tạo thiết bị trên Blynk

Trong [Blynk Console](https://blynk.cloud/), tạo Template, thêm ba Datastream kiểu **Virtual Pin** rồi lưu.
Tạo Device từ Template này, nên dùng riêng cho đồ án thử nghiệm. Gắn các widget trong ứng dụng Blynk IoT:

| Chân | Kiểu và khoảng | Widget | Lab 19 |
|---|---|---|---|
| `V0` | Integer, 0–1, mặc định 0 | Switch (không dùng nút nhấn nhả) | Lái `GPIO23`. Sketch đọc mức này rồi bật/tắt LED `GPIO2`. |
| `V1` | Double, −40–80 °C | Value Display hoặc Gauge | Nhiệt độ DHT22 |
| `V2` | Double, 0–100 % | Value Display hoặc Gauge | Độ ẩm DHT22 |

Bật rồi tắt công tắc một lần để `V0` có giá trị. Nếu ứng dụng chặn điều khiển khi Offline, kiểm tra **Connection Lifecycle** của Template.

### 2. Khai báo token ở backend

1. Mở đồ án IoT bằng tài khoản có quyền sửa. Trong tab **Blynk** ở bảng dưới, chọn **Sao chép lệnh PowerShell**.
2. Chạy lệnh ở thư mục gốc repo trên máy chạy API. Khi được hỏi, nhập **Auth Token** lấy từ **Device Info**. Lệnh dùng `Read-Host -AsSecureString` và chuyển JSON qua stdin cho `dotnet user-secrets`, không ghi token vào lịch sử lệnh.
3. Chọn **Kiểm tra lại**. Nếu cấu hình chưa được nạp, khởi động lại API ở chế độ Development. “Đã cấu hình” chỉ xác nhận đã có token; Blynk kiểm tra token khi kết nối.

Khóa cấu hình là `Blynk:Projects:<GUID đồ án>:AuthToken` (GUID sau `/projects/` trong URL).
User Secrets chỉ dùng cho máy phát triển. Khi triển khai, cấp biến môi trường `Blynk__Projects__<GUID đồ án>__AuthToken` cho tiến trình API qua kho bí mật.
Không ghi token vào mã nguồn, file mạch, frontend hoặc log. Mọi người có quyền sửa đồ án đều có thể điều khiển Device này qua mô phỏng, không cần biết token.

Mặc định API dùng `blynk.cloud`. Nếu token đúng nhưng bị từ chối, đặt thêm khóa `Blynk:Projects:<GUID đồ án>:Server` theo vùng ở góc dưới Blynk Console, ví dụ `sgp1.blynk.cloud` (không kèm `https://`).
Backend chỉ chấp nhận [các máy chủ vùng của Blynk](https://docs.blynk.io/en/blynk.cloud/device-https-api/troubleshooting).

### 3. Chạy thử và đổi ánh xạ

1. Dùng đồ án thử hoặc sao lưu mạch đang làm: nạp bài mẫu thay cả mạch lẫn sketch, và chạy sẽ lưu chúng. Chọn **Bài lab mẫu → Lab 19 · Blynk: LED + DHT22**.
2. Ở chế độ **Sim**, nhấn **Biên dịch & chạy** (`F5`). Đợi QEMU chạy rồi chọn **Blynk → Kết nối Blynk**.
3. Bật/tắt `V0` từ điện thoại. Kiểm tra LED và dòng `GPIO23=1 -> LED ON` trong Serial monitor. Đổi tab trong bảng dưới không ngắt đồng bộ.
4. Di chuột lên DHT22 và kéo thanh chỉnh nhiệt độ, độ ẩm. `V1` và `V2` lấy trực tiếp giá trị cảm biến ảo, không phải dữ liệu đọc từ Serial.
5. Chọn **Ngắt Blynk** trước khi đổi cấu hình. **Thêm chân** cho phép gán công tắc vào chân `INPUT`, hoặc gửi mức GPIO và số đo của cảm biến ra Blynk. Lưu bằng `Ctrl+S`. Chọn một chân vào riêng, không nối thêm nguồn lái cùng chân.

Mỗi đồ án chỉ đồng bộ một phiên tại một thời điểm, tối đa 16 Virtual Pin khác nhau (`V0`–`V255`).
Backend đọc các công tắc cùng lúc khoảng mỗi giây; các số đo được gửi lần đầu rồi chỉ gửi phần thay đổi. Xung ngắn hơn chu kỳ đọc có thể bị bỏ qua.
Ngắt Blynk, dừng mô phỏng, rời lab hoặc mất kết nối sẽ nhả các chân điều khiển. Nếu Blynk báo giới hạn yêu cầu, chờ rồi kết nối lại.

## Dev E2E (tránh port 5215 đang bận)

```powershell
dotnet build src/TeamWorkspace.Api -o D:\temp\api-iot-bin          # backend mới, output riêng
cd D:\temp\api-iot-bin; dotnet TeamWorkspace.Api.dll               # :5216, migration tự chạy
cd frontend; API_PROXY_TARGET=http://localhost:5216 VITE_PORT=5174 npx vite --port 5174
ORVAL_INPUT=http://localhost:5216/openapi/v1.json npx orval --config orval.config.ts
```

---

Kiến trúc Giai đoạn 0 (bridge độc lập):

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
# -> mở http://localhost:5900 : dashboard (KPI/gauge/chart realtime + GPIO + serial)
```

Dashboard tách 3 file `wwwroot/{index.html,style.css,script.js}` (dark/light, skeleton, reconnect WS).
Telemetry: firmware `Serial.print` dòng `key=value` hoặc JSON (`temp=25.3 hum=60 lux=1200 rssi=-48`,
hoặc `{"temp":25.3}`) → tự lên card/gauge/chart. Slider gửi `dim=<0-255>` / `fan=<0-100>` vào UART.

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
