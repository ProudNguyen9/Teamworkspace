// Bài lab mẫu: sketch + circuit đi kèm — nạp thẳng vào workspace.
export interface LabCheck {
  type: 'serial' | 'pin' | 'mqtt'
  desc: string
  pattern?: string                 // serial/mqtt: regex khớp log/payload
  gpio?: number                    // pin: chân cần kiểm
  expect?: 'toggle' | 'saw0' | 'saw1'  // pin: đã đảo mức / đã thấy 0 / đã thấy 1
  topic?: string                   // mqtt: topic cần thấy message
}
export interface IotLabPreset { id: string; name: string; desc: string; sketch: string; circuit: string; checks?: LabCheck[]; libs?: string }

export const IOT_LABS: IotLabPreset[] = [
  {
    id: 'blink',
    name: 'Lab 1 · LED nhấp nháy',
    desc: 'Hello world của nhúng: GPIO output + delay.',
    sketch: `// Lab 1 — LED nhấp nháy trên GPIO2
const int LED_PIN = 2;
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Serial.println("[LAB1] Blink bat dau");
}
void loop() {
  digitalWrite(LED_PIN, HIGH); Serial.println("LED ON "); delay(500);
  digitalWrite(LED_PIN, LOW);  Serial.println("LED OFF"); delay(500);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"red"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#e5484d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w3","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'LED ON', desc: 'Serial in "LED ON"' },
      { type: 'pin', gpio: 2, expect: 'toggle', desc: 'GPIO2 đảo mức (LED nhấp nháy)' },
    ],
  },
  {
    id: 'btn-led',
    name: 'Lab 2 · Nút bấm + LED',
    desc: 'GPIO input với pull-up — đọc nút điều khiển LED.',
    sketch: `// Lab 2 — nút bấm GPIO23 (pull-up) điều khiển LED GPIO2
const int BTN_PIN = 23;
const int LED_PIN = 2;
int lastBtn = -1;
void setup() {
  Serial.begin(115200);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}
void loop() {
  int btn = digitalRead(BTN_PIN);
  digitalWrite(LED_PIN, btn == LOW ? HIGH : LOW);
  if (btn != lastBtn) {
    lastBtn = btn;
    Serial.printf("BTN %s -> LED %s\\n", btn == LOW ? "PRESSED " : "RELEASED", btn == LOW ? "ON" : "OFF");
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":280,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":280,"y":500,"props":{"ohms":330}},
{"id":"btn1","type":"button","x":620,"y":560,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w5","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"btn1","pin":"1"},"b":{"part":"board1","pin":"GPIO23"},"color":"#f5a524"},
{"id":"w4","a":{"part":"btn1","pin":"2"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'BTN PRESSED', desc: 'Nhấn nút → serial "BTN PRESSED"' },
      { type: 'serial', pattern: 'LED ON', desc: 'LED bật khi nhấn' },
      { type: 'pin', gpio: 23, expect: 'saw0', desc: 'GPIO23 bị kéo xuống khi nhấn' },
    ],
  },
  {
    id: 'ultrasonic',
    name: 'Lab 3 · Siêu âm đo khoảng cách',
    desc: 'TRIG/ECHO protocol thật — kéo slider trên cảm biến để đổi khoảng cách.',
    sketch: `// Lab 3 — HC-SR04: TRIG=GPIO5, ECHO=GPIO18
const int TRIG = 5;
const int ECHO = 18;
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}
void loop() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 40000UL);
  Serial.printf("Khoang cach: %.1f cm (echo %lu us)\\n", us / 58.0f, us);
  delay(400);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"us1","type":"ultrasonic","x":620,"y":540,"props":{"distance":60}}
],"wires":[
{"id":"w1","a":{"part":"us1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"us1","pin":"TRIG"},"b":{"part":"board1","pin":"GPIO5"},"color":"#f5a524"},
{"id":"w3","a":{"part":"us1","pin":"ECHO"},"b":{"part":"board1","pin":"GPIO18"},"color":"#5d9cec"},
{"id":"w4","a":{"part":"us1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'Khoang cach: [0-9.]+ cm', desc: 'Serial in khoảng cách đo được' },
      { type: 'pin', gpio: 5, expect: 'toggle', desc: 'GPIO5 phát xung TRIG' },
      { type: 'serial', pattern: 'echo [0-9]+ us', desc: 'Serial in độ rộng ECHO µs — chứng tỏ xung ECHO về firmware' },
    ],
  },
  {
    id: 'pir-alarm',
    name: 'Lab 4 · PIR báo động',
    desc: 'PIR phát hiện chuyển động → buzzer + LED + serial.',
    sketch: `// Lab 4 — PIR OUT=GPIO19, buzzer=GPIO22, LED=GPIO2
const int PIR = 19, BUZ = 22, LED = 2;
int last = -1;
void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT);
  pinMode(BUZ, OUTPUT);
  pinMode(LED, OUTPUT);
}
void loop() {
  int m = digitalRead(PIR);
  digitalWrite(BUZ, m);
  digitalWrite(LED, m);
  if (m != last) { last = m; Serial.printf("PIR: %s\\n", m ? "CHUYEN DONG!" : "yen"); }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"pir1","type":"pir","x":620,"y":540,"props":{}},
{"id":"buz1","type":"buzzer","x":300,"y":540,"props":{}},
{"id":"led1","type":"led","x":460,"y":540,"props":{"color":"red"}},
{"id":"r1","type":"resistor","x":460,"y":480,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"pir1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO19"},"color":"#f5a524"},
{"id":"w2","a":{"part":"pir1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w3","a":{"part":"pir1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w4","a":{"part":"buz1","pin":"+"},"b":{"part":"board1","pin":"GPIO22"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"buz1","pin":"−"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w6","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#e5484d"},
{"id":"w8","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w7","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'CHUYEN DONG', desc: 'Bấm "motion" trên PIR → serial báo chuyển động' },
      { type: 'pin', gpio: 19, expect: 'saw1', desc: 'GPIO19 (OUT PIR) lên HIGH khi có chuyển động' },
    ],
  },
  {
    id: 'ir-remote',
    name: 'Lab 5 · Remote IR (NEC)',
    desc: 'Bấm nút remote → QEMU phát khung NEC timing thật → firmware decode theo µs.',
    sketch: `// Lab 5 — đầu thu IR trên GPIO15, giải mã NEC đúng timing thật.
// Chú ý: pulseIn() bỏ qua xung hiện tại trước khi đo → cặp (burst,space)
// bị lệch pha. Đo trực tiếp thời gian mức bằng micros() cho khớp cạnh.
const int IRPIN = 15;

// chờ mức lvl rồi đo thời gian nó giữ (µs); 0 nếu quá timeout
unsigned long levelUs(int pin, int lvl, unsigned long toUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != lvl) { if (micros() - t0 > toUs) return 0; }
  unsigned long t1 = micros();
  while (digitalRead(pin) == lvl) { if (micros() - t1 > toUs) return micros() - t1; }
  return micros() - t1;
}

uint32_t necRead() {
  // Bỏ qua mức LOW đang có sẵn — chỉ bắt cạnh xuống (idle HIGH → LOW).
  unsigned long t0 = micros();
  while (digitalRead(IRPIN) == LOW) { if (micros() - t0 > 45000) return 0; }
  unsigned long burst = levelUs(IRPIN, LOW, 40000);   // leader: 9ms LOW
  if (burst < 8000 || burst > 10000) return 0;
  unsigned long space = levelUs(IRPIN, HIGH, 10000);  // leader: 4.5ms HIGH
  if (space < 3500 || space > 5500) return 0;
  uint32_t code = 0;
  for (int i = 0; i < 32; i++) {
    if (levelUs(IRPIN, LOW, 2000) == 0) return 0;     // burst ~560us
    unsigned long sp = levelUs(IRPIN, HIGH, 3000);    // space 560us (0) / 1690us (1)
    if (sp == 0) return 0;
    if (sp > 1100) code |= (1UL << i);
  }
  return code;
}

void setup() {
  Serial.begin(115200);
  pinMode(IRPIN, INPUT);
  Serial.println("[LAB5] San sang nhan IR — bam nut tren remote");
}
void loop() {
  uint32_t c = necRead();
  if (c) Serial.printf("IR code: 0x%08lX\\n", (unsigned long)c);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"ir1","type":"ir-receiver","x":620,"y":540,"props":{}},
{"id":"rem1","type":"ir-remote","x":780,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"ir1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"ir1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO15"},"color":"#5d9cec"},
{"id":"w3","a":{"part":"ir1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'San sang nhan IR', desc: 'Firmware khởi động xong, sẵn sàng nhận IR' },
      { type: 'serial', pattern: 'IR code: 0x[0-9A-Fa-f]{8}', desc: 'Bấm nút remote → serial in mã NEC 8 hex' },
    ],
  },
  {
    id: 'rfid-uart',
    name: 'Lab 6 · RFID mở khóa',
    desc: 'Quẹt thẻ → UID vào UART0 (module xuất UART — QEMU thiếu SPI, mức hành vi).',
    sketch: `// Lab 6 — RFID qua UART (giao thức RDM6300-style): "RFID:<uid>\\n"
const int LED = 2;
String line;
void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  Serial.println("[LAB6] San sang — keo the lai dau doc RC522");
}
void loop() {
  while (Serial.available()) {
    char ch = (char)Serial.read();
    if (ch == '\\n') {
      line.trim();
      if (line.startsWith("RFID:")) {
        String uid = line.substring(5);
        Serial.printf("THE %s — hop le, mo khoa 2s\\n", uid.c_str());
        digitalWrite(LED, HIGH); delay(2000); digitalWrite(LED, LOW);
      }
      line = "";
    } else line += ch;
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"rf1","type":"rfid-reader","x":620,"y":540,"props":{}},
{"id":"card1","type":"rfid-card","x":820,"y":560,"props":{"uid":"A1B2C3D4"}},
{"id":"led1","type":"led","x":300,"y":540,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":300,"y":480,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'hop le', desc: 'Kéo thẻ lại đầu đọc → serial "hop le"' },
      { type: 'pin', gpio: 2, expect: 'toggle', desc: 'GPIO2 (LED mở khóa) đảo mức' },
    ],
  },
  {
    id: 'mqtt-eth',
    name: 'Lab 7 · MQTT qua mạng ảo',
    desc: 'OpenEth + PubSubClient → broker 10.0.2.2:1883 trong container; xem tab MQTT/Dashboard.',
    sketch: `// mqttlab.ino — MQTT thật qua OpenEth (QEMU open_eth = OpenCores ethmac).
// Driver NIC tối thiểu viết tay trong sketch (Arduino core thiếu
// CONFIG_ETH_USE_OPENETH) → esp_netif custom driver → lwIP → PubSubClient.
// Trên board thật: thay phần ethInit bằng WiFi.begin(ssid, pass) — MQTT giữ nguyên.
#include <esp_netif.h>
#include <esp_netif_net_stack.h>
#include <esp_event.h>
#include <string.h>
#include <WiFi.h>
#include <PubSubClient.h>

// ---------- OpenCores ethmac @ 0x3FF69000 (QEMU open_eth) ----------
#define OE_BASE 0x3FF69000u
#define OE_REG(i) (*(volatile uint32_t*)(OE_BASE + (i) * 4))
struct OeBd { uint32_t len_flags; uint32_t buf_ptr; };
#define OE_DESC ((volatile OeBd*)(OE_BASE + 0x400))

#define MODER 0
#define TXBD_NUM 8
#define MAC_ADDR0 16
#define MAC_ADDR1 17

#define MODER_PAD 0x8000
#define MODER_HUGEN 0x4000
#define MODER_PRO 0x20
#define MODER_BRO 0x8
#define MODER_TXEN 0x2
#define MODER_RXEN 0x1

#define RXD_E 0x8000
#define RXD_WRAP 0x2000
#define TXD_LEN 0xffff0000
#define TXD_RD 0x8000
#define TXD_WR 0x2000
#define TXD_CRC 0x800

#define NTX 4          // TX dùng BD 0..3  → TX_BD_NUM = 4
#define NRX 32         // RX dùng BD 4..35 (BD 35 có WRAP)
static uint8_t txBuf[NTX][1600];
static uint8_t rxBuf[NRX][1600];
static uint8_t txIdx = 0;
static esp_netif_t* s_netif = NULL;
static const uint8_t oe_mac[6] = { 0x02, 0xAA, 0xBB, 0xCC, 0xDD, 0xEE };

// lwip gọi qua esp_netif driver config — copy frame vào TX BD, đánh dấu RD.
static esp_err_t oe_transmit(void* h, void* buf, size_t len)
{
  (void)h;
  if (len > sizeof(txBuf[0])) len = sizeof(txBuf[0]);
  memcpy(txBuf[txIdx], buf, len);
  volatile OeBd* bd = &OE_DESC[txIdx];
  bd->buf_ptr = (uint32_t)txBuf[txIdx];
  bd->len_flags = (len << 16) | TXD_RD | TXD_CRC |
                  (txIdx == NTX - 1 ? TXD_WR : 0);
  txIdx = (txIdx + 1) % NTX;
  return ESP_OK;
}

static void oe_free_rx(void* h, void* buf)
{
  (void)h;
  free(buf);
}

static int drv_instance;
static esp_netif_driver_ifconfig_t drv_ifconfig = {
  .handle = &drv_instance,
  .transmit = oe_transmit,
  .transmit_wrap = NULL,
  .driver_free_rx_buffer = oe_free_rx,
  .driver_set_mac_filter = NULL,
};

static esp_err_t oe_post_attach(esp_netif_t* netif, esp_netif_iodriver_handle h)
{
  esp_netif_driver_base_t* base = (esp_netif_driver_base_t*)h;
  base->netif = netif;
  esp_netif_set_driver_config(netif, &drv_ifconfig);
  esp_netif_set_mac(netif, (uint8_t*)oe_mac);
  return ESP_OK;
}

static esp_netif_driver_base_t oe_base = { .post_attach = oe_post_attach, .netif = NULL };

// giao cho lwIP các gói RX đã đổ đầy
static void oe_poll_rx()
{
  if (!s_netif) return;
  for (int i = 0; i < NRX; i++) {
    volatile OeBd* bd = &OE_DESC[NTX + i];
    if (bd->len_flags & RXD_E) continue;
    uint32_t len = (bd->len_flags & 0xffff0000u) >> 16;
    if (len > 0 && len <= sizeof(rxBuf[0])) {
      void* p = malloc(len);
      if (p) {
        memcpy(p, (void*)bd->buf_ptr, len);
        if (esp_netif_receive(s_netif, p, len, NULL) != ESP_OK) free(p);
      }
    }
    bd->len_flags = RXD_E | (i == NRX - 1 ? RXD_WRAP : 0);  // trả lại BD cho MAC
  }
}

// RX pump: connect() blocks in select() — polling must not live in loop()
// or SYN-ACKs sit in the BD until the pcb times out.
static void oe_rx_task(void*)
{
  for (;;) {
    oe_poll_rx();
    vTaskDelay(1);
  }
}

static void oe_hw_init()
{
  // MAC address: MAC_ADDR1 = byte0<<8|byte1; MAC_ADDR0 = byte2..5
  OE_REG(MAC_ADDR1) = (oe_mac[0] << 8) | oe_mac[1];
  OE_REG(MAC_ADDR0) = (oe_mac[2] << 24) | (oe_mac[3] << 16) |
                      (oe_mac[4] << 8) | oe_mac[5];
  for (int i = 0; i < NRX; i++) {
    volatile OeBd* bd = &OE_DESC[NTX + i];
    bd->buf_ptr = (uint32_t)rxBuf[i];
    bd->len_flags = RXD_E | (i == NRX - 1 ? RXD_WRAP : 0);
  }
  OE_REG(TXBD_NUM) = NTX;
  OE_REG(MODER) = MODER_PAD | MODER_PRO | MODER_BRO | MODER_RXEN | MODER_TXEN;
}

// ---------- esp_netif + MQTT ----------
static void ethInit()
{
  oe_hw_init();
  esp_netif_init();
  esp_event_loop_create_default();

  esp_netif_inherent_config_t base = ESP_NETIF_INHERENT_DEFAULT_ETH();
  esp_netif_config_t cfg = { .base = &base, .driver = &drv_ifconfig,
                             .stack = ESP_NETIF_NETSTACK_DEFAULT_ETH };
  s_netif = esp_netif_new(&cfg);
  esp_netif_attach(s_netif, &oe_base);
  esp_netif_set_default_netif(s_netif);
  esp_netif_action_start(s_netif, NULL, 0, NULL);     // lwip netif add
  esp_netif_action_connected(s_netif, NULL, 0, NULL); // link up → netif_up + DHCP start
}

const int LED = 2;
const char* TOPIC_PUB = "dntu/iot/temp";
const char* TOPIC_SUB = "dntu/iot/led";
WiFiClient netClient;
PubSubClient mqtt(netClient);
bool ipReported = false;

void onMsg(char* topic, byte* payload, unsigned int len)
{
  Serial.printf("MQTT <- %s: %.*s\\n", topic, len, (char*)payload);
  if (String(topic) == TOPIC_SUB)
    digitalWrite(LED, len && payload[0] == '1' ? HIGH : LOW);
}

void setup()
{
  Serial.begin(115200);
  delay(300);
  pinMode(LED, OUTPUT);
  ethInit();
  xTaskCreatePinnedToCore(oe_rx_task, "oerx", 4096, NULL, 5, NULL, 0);
  mqtt.setServer("10.0.2.2", 1883);
  mqtt.setCallback(onMsg);
  Serial.println("[LAB7] ETH dang DHCP...");
}

unsigned long lastPub = 0;
int tick = 0;
void loop()
{
  if (!ipReported) {
    esp_netif_ip_info_t ip;
    if (esp_netif_get_ip_info(s_netif, &ip) == ESP_OK && ip.ip.addr != 0) {
      ipReported = true;
      uint32_t a = ip.ip.addr;
      Serial.printf("[LAB7] IP: %lu.%lu.%lu.%lu\\n", a & 0xff, (a >> 8) & 0xff, (a >> 16) & 0xff, (a >> 24) & 0xff);
    }
  }
  if (!mqtt.connected()) {
    if (mqtt.connect("esp32-virt")) {
      Serial.println("MQTT connected 10.0.2.2:1883");
      mqtt.subscribe(TOPIC_SUB);
    } else {
      Serial.printf("MQTT fail rc=%d\\n", mqtt.state());
      delay(1500);
    }
  }
  mqtt.loop();
  if (mqtt.connected() && millis() - lastPub > 2000) {
    lastPub = millis();
    char buf[16];
    snprintf(buf, sizeof(buf), "%.1f", 24.0f + (tick % 20) * 0.3f);
    mqtt.publish(TOPIC_PUB, buf);
    tick++;
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
],"dashboard":[
{"id":"wtemp","type":"gauge","topic":"dntu/iot/temp","label":"Nhiệt độ","min":20,"max":40},
{"id":"wled","type":"switch","topic":"dntu/iot/led","label":"LED GPIO2"},
{"id":"wchart","type":"chart","topic":"dntu/iot/temp","label":"Lịch sử nhiệt độ"}
]}`,
    checks: [
      { type: 'serial', pattern: 'MQTT connected', desc: 'Firmware kết nối MQTT broker (OpenEth DHCP)' },
      { type: 'mqtt', topic: 'dntu/iot/temp', desc: 'Nhận message publish trên dntu/iot/temp' },
      { type: 'mqtt', topic: 'dntu/iot/led', desc: 'Firmware subscribe xử lý dntu/iot/led (gửi 0/1 từ console)' },
    ],
  },
  {
    id: 'hc595',
    name: 'Lab 8 · 74HC595 — 8 LED qua thanh ghi dịch',
    desc: 'Điều khiển 8 LED chỉ bằng 3 chân: shiftOut(DS,SH) + latch ST. Q0–Q7 ra LED qua trở 330Ω.',
    sketch: `// Lab 8 — 74HC595: đếm nhị phân 8 LED qua thanh ghi dịch
// DS=GPIO23 (data), SH=GPIO18 (clock), ST=GPIO5 (latch)
const int DS = 23, SH = 18, ST = 5;
void setup() {
  Serial.begin(115200);
  pinMode(DS, OUTPUT); pinMode(SH, OUTPUT); pinMode(ST, OUTPUT);
  Serial.println("[LAB8] 74HC595 dem nhi phan");
}
void loop() {
  for (int v = 0; v < 256; v++) {
    shiftOut(DS, SH, MSBFIRST, v);   // 8 cạnh lên SH đẩy bit vào thanh ghi
    digitalWrite(ST, HIGH);          // cạnh lên ST latch ra Q0..Q7
    digitalWrite(ST, LOW);
    Serial.printf("Q = 0x%02X\\n", v);
    delay(150);
  }
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"ic1","type":"hc595","x":560,"y":500,"props":{}},
{"id":"r0","type":"resistor","x":780,"y":480,"props":{"ohms":330}},
{"id":"r1","type":"resistor","x":826,"y":480,"props":{"ohms":330}},
{"id":"r2","type":"resistor","x":872,"y":480,"props":{"ohms":330}},
{"id":"r3","type":"resistor","x":918,"y":480,"props":{"ohms":330}},
{"id":"r4","type":"resistor","x":964,"y":480,"props":{"ohms":330}},
{"id":"r5","type":"resistor","x":1010,"y":480,"props":{"ohms":330}},
{"id":"r6","type":"resistor","x":1056,"y":480,"props":{"ohms":330}},
{"id":"r7","type":"resistor","x":1102,"y":480,"props":{"ohms":330}},
{"id":"d0","type":"led","x":790,"y":545,"props":{"color":"red"}},
{"id":"d1","type":"led","x":836,"y":545,"props":{"color":"red"}},
{"id":"d2","type":"led","x":882,"y":545,"props":{"color":"red"}},
{"id":"d3","type":"led","x":928,"y":545,"props":{"color":"red"}},
{"id":"d4","type":"led","x":974,"y":545,"props":{"color":"red"}},
{"id":"d5","type":"led","x":1020,"y":545,"props":{"color":"red"}},
{"id":"d6","type":"led","x":1066,"y":545,"props":{"color":"red"}},
{"id":"d7","type":"led","x":1112,"y":545,"props":{"color":"red"}}
],"wires":[
{"id":"wv","a":{"part":"board1","pin":"3V3"},"b":{"part":"ic1","pin":"VCC"},"color":"#e5484d"},
{"id":"wg","a":{"part":"ic1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"wds","a":{"part":"board1","pin":"GPIO23"},"b":{"part":"ic1","pin":"DS"},"color":"#e5a54d"},
{"id":"wsh","a":{"part":"board1","pin":"GPIO18"},"b":{"part":"ic1","pin":"SH"},"color":"#4d8fe5"},
{"id":"wst","a":{"part":"board1","pin":"GPIO5"},"b":{"part":"ic1","pin":"ST"},"color":"#a04de5"},
{"id":"q0","a":{"part":"ic1","pin":"Q0"},"b":{"part":"r0","pin":"1"},"color":"#00a57d"},
{"id":"q0b","a":{"part":"r0","pin":"2"},"b":{"part":"d0","pin":"A"},"color":"#00a57d"},
{"id":"q0k","a":{"part":"d0","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q1","a":{"part":"ic1","pin":"Q1"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"q1b","a":{"part":"r1","pin":"2"},"b":{"part":"d1","pin":"A"},"color":"#00a57d"},
{"id":"q1k","a":{"part":"d1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q2","a":{"part":"ic1","pin":"Q2"},"b":{"part":"r2","pin":"1"},"color":"#00a57d"},
{"id":"q2b","a":{"part":"r2","pin":"2"},"b":{"part":"d2","pin":"A"},"color":"#00a57d"},
{"id":"q2k","a":{"part":"d2","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q3","a":{"part":"ic1","pin":"Q3"},"b":{"part":"r3","pin":"1"},"color":"#00a57d"},
{"id":"q3b","a":{"part":"r3","pin":"2"},"b":{"part":"d3","pin":"A"},"color":"#00a57d"},
{"id":"q3k","a":{"part":"d3","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q4","a":{"part":"ic1","pin":"Q4"},"b":{"part":"r4","pin":"1"},"color":"#00a57d"},
{"id":"q4b","a":{"part":"r4","pin":"2"},"b":{"part":"d4","pin":"A"},"color":"#00a57d"},
{"id":"q4k","a":{"part":"d4","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q5","a":{"part":"ic1","pin":"Q5"},"b":{"part":"r5","pin":"1"},"color":"#00a57d"},
{"id":"q5b","a":{"part":"r5","pin":"2"},"b":{"part":"d5","pin":"A"},"color":"#00a57d"},
{"id":"q5k","a":{"part":"d5","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q6","a":{"part":"ic1","pin":"Q6"},"b":{"part":"r6","pin":"1"},"color":"#00a57d"},
{"id":"q6b","a":{"part":"r6","pin":"2"},"b":{"part":"d6","pin":"A"},"color":"#00a57d"},
{"id":"q6k","a":{"part":"d6","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"q7","a":{"part":"ic1","pin":"Q7"},"b":{"part":"r7","pin":"1"},"color":"#00a57d"},
{"id":"q7b","a":{"part":"r7","pin":"2"},"b":{"part":"d7","pin":"A"},"color":"#00a57d"},
{"id":"q7k","a":{"part":"d7","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'Q = 0x', desc: 'Serial in giá trị đang xuất (Q = 0x…)' },
      { type: 'pin', gpio: 18, expect: 'toggle', desc: 'SH (GPIO18) đảo mức — clock dịch bit' },
      { type: 'pin', gpio: 5, expect: 'toggle', desc: 'ST (GPIO5) đảo mức — latch ra Q' },
    ],
  },
  {
    id: 'l293d',
    name: 'Lab 9 · L293D — đảo chiều động cơ DC',
    desc: 'H-bridge: EN1 bật (nối chung EN motor), IN1/IN2 đảo → OUT1/OUT2 đổi chiều → motor quay 2 chiều.',
    sketch: `// Lab 9 — L293D: đảo chiều động cơ DC qua H-bridge
// EN1=GPIO4, IN1=GPIO16, IN2=GPIO17 — motor nối OUT1/OUT2
const int EN = 4, IN1 = 16, IN2 = 17;
void setup() {
  Serial.begin(115200);
  pinMode(EN, OUTPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
  digitalWrite(EN, HIGH);            // EN1 mở kênh 1 của H-bridge
  Serial.println("[LAB9] L293D dao chieu DC motor");
}
void loop() {
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  Serial.println("quay THUAN");  delay(2000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, LOW);
  Serial.println("HAM");         delay(1000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, HIGH);
  Serial.println("quay NGHICH"); delay(2000);
  digitalWrite(IN1, LOW);  digitalWrite(IN2, LOW);
  Serial.println("HAM");         delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"drv1","type":"l293d","x":560,"y":500,"props":{}},
{"id":"m1","type":"dc-motor","x":800,"y":500,"props":{}}
],"wires":[
{"id":"we","a":{"part":"board1","pin":"GPIO4"},"b":{"part":"drv1","pin":"EN1"},"color":"#a04de5"},
{"id":"wi1","a":{"part":"board1","pin":"GPIO16"},"b":{"part":"drv1","pin":"IN1"},"color":"#4d8fe5"},
{"id":"wi2","a":{"part":"board1","pin":"GPIO17"},"b":{"part":"drv1","pin":"IN2"},"color":"#e5a54d"},
{"id":"wv1","a":{"part":"board1","pin":"3V3"},"b":{"part":"drv1","pin":"VCC1"},"color":"#e5484d"},
{"id":"wv2","a":{"part":"board1","pin":"VIN"},"b":{"part":"drv1","pin":"VCC2"},"color":"#e5484d"},
{"id":"wg","a":{"part":"drv1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"wo1","a":{"part":"drv1","pin":"OUT1"},"b":{"part":"m1","pin":"IN1"},"color":"#00a57d"},
{"id":"wo2","a":{"part":"drv1","pin":"OUT2"},"b":{"part":"m1","pin":"IN2"},"color":"#00a57d"},
{"id":"wmen","a":{"part":"m1","pin":"EN"},"b":{"part":"board1","pin":"GPIO4"},"color":"#a04de5"}
]}`,
    checks: [
      { type: 'serial', pattern: 'quay THUAN', desc: 'Serial báo chiều quay thuận' },
      { type: 'serial', pattern: 'quay NGHICH', desc: 'Serial báo chiều quay nghịch (đã đảo)' },
      { type: 'pin', gpio: 16, expect: 'toggle', desc: 'IN1 (GPIO16) đảo mức' },
      { type: 'pin', gpio: 17, expect: 'saw1', desc: 'IN2 (GPIO17) từng lên 1 (pha nghịch)' },
    ],
  },
  {
    id: 'dht-oled',
    name: 'Lab 10 · DHT22 + OLED SSD1306',
    desc: 'Đọc DHT22 thật (1-wire timing) → serial + OLED I2C (U8g2). Kéo slider trên cảm biến đổi nhiệt/ẩm.',
    libs: 'U8g2',
    sketch: `// Lab 10 — DHT22 (DAT=GPIO27) + OLED SSD1306 I2C (SDA=21, SCL=22)
#include <Wire.h>
#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_F_HW_I2C oled(U8G2_R0, U8X8_PIN_NONE);

const int DHT = 27;

// 2-phase pulse measure — đúng kiểu driver DHT thật
unsigned long expectPulse(int pin, int lvl, unsigned long toUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != lvl) { if (micros() - t0 > toUs) return 0; }
  unsigned long t1 = micros();
  while (digitalRead(pin) == lvl) { if (micros() - t1 > toUs) return micros() - t1; }
  return micros() - t1;
}

bool dhtRead(float& temp, float& hum) {
  pinMode(DHT, OUTPUT);
  digitalWrite(DHT, LOW);  delay(2);
  digitalWrite(DHT, HIGH); delayMicroseconds(40);
  pinMode(DHT, INPUT);
  noInterrupts();
  if (expectPulse(DHT, LOW, 2000) == 0) { interrupts(); return false; }
  if (expectPulse(DHT, HIGH, 2000) == 0) { interrupts(); return false; }
  uint8_t data[5] = {0};
  for (int i = 0; i < 40; i++) {
    if (expectPulse(DHT, LOW, 2000) == 0) { interrupts(); return false; }
    unsigned long h = expectPulse(DHT, HIGH, 2000);
    if (h == 0) { interrupts(); return false; }
    data[i / 8] <<= 1;
    if (h > 45) data[i / 8] |= 1;
  }
  interrupts();
  if ((uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) return false;
  hum = ((data[0] << 8) | data[1]) / 10.0f;
  temp = ((data[2] << 8) | data[3]) / 10.0f;
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  oled.begin();
  oled.setFont(u8g2_font_6x12_tf);
  Serial.println("[LAB10] DHT22 + OLED");
}

void loop() {
  float t, h;
  if (dhtRead(t, h)) {
    Serial.printf("[LAB10] T=%.1fC H=%.1f%%\\n", t, h);
    oled.clearBuffer();
    oled.drawStr(4, 16, "DNTU IoT Lab");
    char buf[24];
    snprintf(buf, sizeof(buf), "Nhiet do: %.1f C", t);
    oled.drawStr(4, 34, buf);
    snprintf(buf, sizeof(buf), "Do am:    %.1f %%", h);
    oled.drawStr(4, 50, buf);
    oled.sendBuffer();
  } else {
    Serial.println("[LAB10] DHT doc loi");
  }
  delay(1200);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"dht1","type":"dht22","x":620,"y":540,"props":{"temp":23.5,"hum":60}},
{"id":"oled1","type":"ssd1306","x":60,"y":520,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"dht1","pin":"DAT"},"b":{"part":"board1","pin":"GPIO27"},"color":"#f5a524"},
{"id":"w2","a":{"part":"dht1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w3","a":{"part":"dht1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w4","a":{"part":"oled1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"oled1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#e8833a"},
{"id":"w6","a":{"part":"oled1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w7","a":{"part":"oled1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'T=[0-9.]+C H=[0-9.]+%', desc: 'Serial in nhiệt độ + độ ẩm đọc được' },
    ],
  },
  {
    id: 'lcd-i2c',
    name: 'Lab 11 · LCD 16×2 (PCF8574)',
    desc: 'LCD khiển qua PCF8574 I2C — raw nibble protocol, không cần lib.',
    sketch: `// Lab 11 — LCD1602 qua PCF8574 @ 0x27 (SDA=21, SCL=22)
#include <Wire.h>
const uint8_t LCD = 0x27, BL = 0x08, EN = 0x04, RS = 0x01;

void lcdWrite(uint8_t b) {
  Wire.beginTransmission(LCD);
  Wire.write(b | BL | EN); Wire.endTransmission();
  Wire.beginTransmission(LCD);
  Wire.write(b | BL); Wire.endTransmission();
  delayMicroseconds(60);
}
void lcdByte(uint8_t v, bool rs) {
  lcdWrite((v & 0xf0) | (rs ? RS : 0));
  lcdWrite(((v << 4) & 0xf0) | (rs ? RS : 0));
}
void lcdCmd(uint8_t c) { lcdByte(c, false); delay(2); }
void lcdChar(char c) { lcdByte((uint8_t)c, true); }
void lcdPrint(const char* s) { while (*s) lcdChar(*s++); }
void lcdGo(uint8_t c, uint8_t r) { lcdCmd(0x80 | (r ? 0x40 : 0) | c); }

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  delay(50);
  lcdCmd(0x33); lcdCmd(0x32); lcdCmd(0x28);  // 4-bit, 2 dòng
  lcdCmd(0x0c); lcdCmd(0x06); lcdCmd(0x01); delay(2);
  lcdGo(0, 0); lcdPrint("DNTU IoT Lab");
  lcdGo(0, 1); lcdPrint("LCD1602 -> I2C");
  Serial.println("[LAB11] LCD hien thi 2 dong");
}
void loop() {
  static int n = 0;
  lcdGo(0, 1); lcdPrint("Dem: ");
  char buf[10]; snprintf(buf, sizeof(buf), "%-6d", n++);
  lcdPrint(buf);
  Serial.printf("[LAB11] dem %d\\n", n);
  delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"lcd1","type":"lcd1602","x":620,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"lcd1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#5d9cec"},
{"id":"w2","a":{"part":"lcd1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#e8833a"},
{"id":"w3","a":{"part":"lcd1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w4","a":{"part":"lcd1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'LAB11', desc: 'Serial báo LCD hiển thị' },
    ],
  },
  {
    id: 'max7219-spi',
    name: 'Lab 12 · MAX7219 ma trận (SPI)',
    desc: 'LED matrix 8×8 qua SPI thật — raw register writes, không cần lib.',
    sketch: `// Lab 12 — MAX7219: DIN=23(MOSI), CS=5, CLK=18
#include <SPI.h>
const int CS = 5;

void mtxWrite(uint8_t reg, uint8_t val) {
  digitalWrite(CS, LOW);
  SPI.transfer(reg); SPI.transfer(val);
  digitalWrite(CS, HIGH);
}

void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23);   // SCK, MISO(không dùng), MOSI
  pinMode(CS, OUTPUT); digitalWrite(CS, HIGH);
  mtxWrite(0x09, 0x00);    // no decode (raw matrix)
  mtxWrite(0x0a, 0x08);    // intensity 8/15
  mtxWrite(0x0b, 0x07);    // scan all 8
  mtxWrite(0x0c, 0x01);    // normal op
  mtxWrite(0x0f, 0x00);    // display test off
  Serial.println("[LAB12] MAX7219 ve hinh tim");
}
const uint8_t HEART[8] = {0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0x00};
void loop() {
  for (int r = 0; r < 8; r++) mtxWrite(r + 1, HEART[r]);
  Serial.println("[LAB12] heart");
  delay(2000);
  for (int r = 1; r <= 8; r++) mtxWrite(r, 0);
  delay(800);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"mtx1","type":"max7219","x":620,"y":540,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"mtx1","pin":"DIN"},"b":{"part":"board1","pin":"GPIO23"},"color":"#5d9cec"},
{"id":"w2","a":{"part":"mtx1","pin":"CS"},"b":{"part":"board1","pin":"GPIO5"},"color":"#e8833a"},
{"id":"w3","a":{"part":"mtx1","pin":"CLK"},"b":{"part":"board1","pin":"GPIO18"},"color":"#f5a524"},
{"id":"w4","a":{"part":"mtx1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w5","a":{"part":"mtx1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'LAB12', desc: 'Serial báo vẽ hình' },
    ],
  },
  {
    id: 'rc522-spi',
    name: 'Lab 13 · RC522 đọc thẻ (SPI)',
    desc: 'RC522 thật qua SPI + PICC protocol (REQA/ANTICOLL/SELECT). Kéo thẻ lại đầu đọc.',
    libs: 'MFRC522',
    sketch: `// Lab 13 — MFRC522 qua SPI: SCK=18, MISO=19, MOSI=23, SS=5, RST=22
#include <SPI.h>
#include <MFRC522.h>
const int SS_PIN = 5, RST_PIN = 22;
MFRC522 mfrc(SS_PIN, RST_PIN);

void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23);
  mfrc.PCD_Init();
  byte v = mfrc.PCD_ReadRegister(mfrc.VersionReg);
  Serial.printf("[LAB13] RC522 version=0x%02X — keo the lai dau doc\\n", v);
}

void loop() {
  if (!mfrc.PICC_IsNewCardPresent() || !mfrc.PICC_ReadCardSerial()) { delay(100); return; }
  Serial.printf("[LAB13] UID:");
  for (byte i = 0; i < mfrc.uid.size; i++) Serial.printf(" %02X", mfrc.uid.uidByte[i]);
  Serial.println();
  delay(1000);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"rf1","type":"rfid-reader","x":620,"y":540,"props":{}},
{"id":"card1","type":"rfid-card","x":840,"y":560,"props":{"uid":"A1B2C3D4"}}
],"wires":[
{"id":"w1","a":{"part":"rf1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO5"},"color":"#e8833a"},
{"id":"w2","a":{"part":"rf1","pin":"SCK"},"b":{"part":"board1","pin":"GPIO18"},"color":"#f5a524"},
{"id":"w3","a":{"part":"rf1","pin":"MOSI"},"b":{"part":"board1","pin":"GPIO23"},"color":"#5d9cec"},
{"id":"w4","a":{"part":"rf1","pin":"MISO"},"b":{"part":"board1","pin":"GPIO19"},"color":"#00a57d"},
{"id":"w5","a":{"part":"rf1","pin":"RST"},"b":{"part":"board1","pin":"GPIO22"},"color":"#8b5cf6"},
{"id":"w6","a":{"part":"rf1","pin":"3V3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w7","a":{"part":"rf1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'version=0x[0-9A-F]{2}', desc: 'Đọc được VersionReg RC522 (SPI thật)' },
      { type: 'serial', pattern: 'UID:', desc: 'Kéo thẻ lại đầu đọc → serial in UID' },
    ],
  },
  {
    id: 'analog-adc',
    name: 'Lab 14 · ADC — biến trở + TMP36',
    desc: 'analogRead trên ADC thật (SAR): biến trở GPIO34, TMP36 GPIO35. Kéo slider đổi giá trị.',
    sketch: `// Lab 14 — ADC: POT=GPIO34 (ADC1_CH6), TMP36=GPIO35 (ADC1_CH7)
const int POT = 34, TMP = 35;
void setup() {
  Serial.begin(115200);
  analogSetAttenuation(ADC_11db);
  Serial.println("[LAB14] Doc ADC pot + TMP36");
}
void loop() {
  int pot = analogRead(POT);
  int raw = analogRead(TMP);
  // QEMU chưa mô phỏng eFuse VREF → analogReadMilliVolts trả 0; quy đổi tay
  // raw(12bit) -> mV theo thang ~3.1V (attenuation 11dB).
  int mv = raw * 3100 / 4095;
  float temp = (mv - 500) / 10.0f;
  Serial.printf("[LAB14] pot=%d (%d%%) tmp=%dmV T=%.1fC\\n",
                pot, pot * 100 / 4095, mv, temp);
  delay(600);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"pot1","type":"pot","x":600,"y":540,"props":{"value":50}},
{"id":"tmp1","type":"tmp36","x":720,"y":540,"props":{"temp":25}}
],"wires":[
{"id":"w1","a":{"part":"pot1","pin":"W"},"b":{"part":"board1","pin":"GPIO34"},"color":"#f5a524"},
{"id":"w2","a":{"part":"pot1","pin":"3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w3","a":{"part":"pot1","pin":"1"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w4","a":{"part":"tmp1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO35"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"tmp1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w6","a":{"part":"tmp1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'pot=[0-9]+', desc: 'Serial in giá trị ADC biến trở' },
      { type: 'serial', pattern: 'T=[0-9.]+C', desc: 'Serial in nhiệt độ TMP36' },
    ],
  },
  {
    id: 'webserver',
    name: 'Lab 15 · Web server (DNTUNet)',
    desc: 'WiFi API chuẩn qua OpenEth — nút "Web" trên toolbar mở trang của firmware (hostfwd :80).',
    sketch: `// Lab 15 — web server trong firmware: WiFi API chuẩn, chạy qua OpenEth.
// DNTUNet shim đổi WiFi.* → card mạng ảo; trên board thật bỏ 1 dòng include.
#include <DNTUNet.h>
#include <WiFi.h>

WiFiServer server(80);
const int LED = 2;

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  WiFi.begin("DNTU-Lab");       // → OpenEth + DHCP
  while (WiFi.status() != WL_CONNECTED) { delay(200); Serial.print('.'); }
  Serial.printf("\\n[LAB15] IP: %s\\n", WiFi.localIP().toString().c_str());
  server.begin();
  Serial.println("[LAB15] HTTP :80 — mo bang nut 'Web' tren toolbar");
}

void loop() {
  WiFiClient c = server.available();
  if (!c) { delay(10); return; }
  String req = c.readStringUntil('\\r');
  Serial.printf("[LAB15] GET %s\\n", req.c_str());
  if (req.indexOf("/led/on") > 0) digitalWrite(LED, HIGH);
  else if (req.indexOf("/led/off") > 0) digitalWrite(LED, LOW);
  String body = "<h1>DNTU IoT Lab</h1><p>ESP32 trong QEMU — LED GPIO2 hien " +
    String(digitalRead(LED) ? "BAT" : "TAT") +
    "</p><p><a href='/led/on'>BAT LED</a> | <a href='/led/off'>TAT LED</a></p>";
  c.printf("HTTP/1.1 200 OK\\r\\nContent-Type: text/html\\r\\nContent-Length: %d\\r\\n\\r\\n%s",
           body.length(), body.c_str());
  delay(5);
  c.stop();
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"green"}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w3","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
    checks: [
      { type: 'serial', pattern: 'IP: [0-9.]+', desc: 'DHCP thành công, in IP' },
      { type: 'serial', pattern: 'GET /', desc: 'Nhận HTTP request từ trình duyệt' },
    ],
  },
  {
    id: 'slidepot-reed',
    name: 'Lab 16 · Biến trở trượt + công tắc từ',
    desc: 'Đọc ADC từ slide-pot (GPIO34) và mức số từ reed switch (GPIO35).',
    sketch: `// Lab 16 — slide-pot (ADC) + reed switch (digital)
void setup() {
  Serial.begin(115200);
  pinMode(35, INPUT);
  Serial.println("[LAB16] slide-pot + reed");
}
void loop() {
  int adc = analogRead(34);
  int reed = digitalRead(35);
  Serial.printf("POT=%d REED=%s\\n", adc, reed ? "DONG" : "HO");
  delay(700);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":300,"y":40,"props":{}},
{"id":"pot1","type":"slide-pot","x":720,"y":80,"props":{"value":50}},
{"id":"reed1","type":"reed","x":720,"y":340,"props":{"on":false}}
],"wires":[
{"id":"w1","a":{"part":"pot1","pin":"3"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"pot1","pin":"1"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"pot1","pin":"W"},"b":{"part":"board1","pin":"GPIO34"},"color":"#f5a524"},
{"id":"w4","a":{"part":"reed1","pin":"1"},"b":{"part":"board1","pin":"GPIO35"},"color":"#00a57d"},
{"id":"w5","a":{"part":"reed1","pin":"2"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"}
]}`,
    checks: [
      { type: 'serial', pattern: 'POT=\\d+', desc: 'Serial in giá trị ADC của slide-pot' },
      { type: 'serial', pattern: 'REED=DONG', desc: 'Click reed → REED=DONG' },
      { type: 'pin', gpio: 35, expect: 'saw1', desc: 'GPIO35 lên 1 khi reed đóng' },
    ],
  },
  {
    id: 'bh1750-lux',
    name: 'Lab 17 · Cảm biến sáng BH1750 (I2C)',
    desc: 'Đọc lux từ BH1750 qua bus I2C — thanh ghi nạp sẵn bằng i2cset.',
    sketch: `// Lab 17 — BH1750 qua I2C (SDA=21 SCL=22)
#include <Wire.h>
void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  Serial.println("[LAB17] BH1750");
}
void loop() {
  Wire.beginTransmission(0x23);
  Wire.write(0x10);            // continuous H-resolution
  Wire.endTransmission();
  Wire.requestFrom(0x23, 2);
  int hi = Wire.available() ? Wire.read() : -1;
  int lo = Wire.available() ? Wire.read() : -1;
  float lux = (hi >= 0 && lo >= 0) ? ((hi << 8) | lo) / 1.2f : -1;
  Serial.printf("LUX=%.1f\\n", lux);
  delay(800);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":300,"y":40,"props":{}},
{"id":"bh1","type":"bh1750","x":720,"y":80,"props":{"lux":500}}
],"wires":[
{"id":"w1","a":{"part":"bh1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"bh1","pin":"GND"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"bh1","pin":"SCL"},"b":{"part":"board1","pin":"GPIO22"},"color":"#7c6bd9"},
{"id":"w4","a":{"part":"bh1","pin":"SDA"},"b":{"part":"board1","pin":"GPIO21"},"color":"#3b82f6"}
]}`,
    checks: [
      { type: 'serial', pattern: 'LUX=[0-9]+', desc: 'Serial in giá trị lux đọc được' },
    ],
  },
  {
    id: 'gps-neo6m',
    name: 'Lab 18 · GPS NEO-6M — đọc vị trí NMEA',
    desc: 'Module GPS phát chuỗi NMEA 9600 baud trên chân TX → firmware giải mã $GNRMC lấy vĩ độ/kinh độ.',
    sketch: `// Lab 18 — GPS NEO-6M: TX module -> GPIO35, UART 9600 8N1.
// Đọc bitbang theo đúng baud để bắt câu $GNRMC rồi tách vĩ độ/kinh độ.
const int GPSTX = 35;

int uartBit(int pin, unsigned long timeoutUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin)) { if (micros() - t0 > timeoutUs) return -1; }
  delayMicroseconds(156);                        // 1.5 bit
  int b = 0;
  for (int i = 0; i < 8; i++) { if (digitalRead(pin)) b |= 1 << i; delayMicroseconds(104); }
  delayMicroseconds(40);
  return b;
}

bool readLine(char *buf, int cap, unsigned long ms) {
  unsigned long t0 = millis();
  int n = 0;
  while (millis() - t0 < ms && n < cap - 1) {
    int b = uartBit(GPSTX, 2000000);
    if (b < 0) break;
    buf[n++] = (char)b;
    if (b == '\n') break;
  }
  buf[n] = 0;
  return n > 0;
}

void setup() {
  Serial.begin(115200);
  pinMode(GPSTX, INPUT);
  delay(2500);                                   // chờ module arm từ host
  Serial.println("[LAB18] GPS NEO-6M — doi NMEA...");
}

void loop() {
  char line[160];
  if (!readLine(line, sizeof(line), 15000)) { Serial.println("GPS: timeout"); return; }
  if (!strstr(line, "$GNRMC")) return;
  // $GNRMC,083559.00,A,1040.3374,N,10640.1431,E,...
  char *f = strtok(line, ",");
  for (int i = 0; i < 5 && f; i++) f = strtok(NULL, ",");
  const char *lat = f;
  f = strtok(NULL, ","); const char *latH = f;
  f = strtok(NULL, ","); const char *lon = f;
  f = strtok(NULL, ","); const char *lonH = f;
  Serial.printf("GPS FIX lat=%s %s lon=%s %s\\n", lat, latH, lon, lonH);
}
`,
    circuit: `{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"gps1","type":"gps-neo6m","x":640,"y":520,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"gps1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d"},
{"id":"w2","a":{"part":"gps1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w3","a":{"part":"gps1","pin":"TX"},"b":{"part":"board1","pin":"GPIO35"},"color":"#3b82f6"}
]}`,
    checks: [
      { type: 'serial', pattern: 'GPS FIX lat=1040', desc: 'Đọc được vĩ độ từ câu $GNRMC' },
      { type: 'serial', pattern: 'lon=10640', desc: 'Đọc được kinh độ từ câu $GNRMC' },
    ],
  },
  {
    id: 'blynk',
    name: 'Lab 19 · Blynk: LED + DHT22',
    desc: 'V0 điều khiển LED qua chân vào GPIO23. Tab Blynk gửi nhiệt độ và độ ẩm DHT22 lên V1, V2.',
    sketch: `// Lab 19 - Trong tab Blynk, ket noi V0 (Switch 0/1) voi GPIO23.
// Cau noi doc truc tiep cam bien ao: V1 = nhiet do, V2 = do am.
// Khong dan Auth Token vao sketch.
const int SWITCH_PIN = 23;
const int LED_PIN = 2;
int lastLevel = -1;

void setup() {
  Serial.begin(115200);
  pinMode(SWITCH_PIN, INPUT_PULLDOWN);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int level = digitalRead(SWITCH_PIN);
  if (level != lastLevel) {
    digitalWrite(LED_PIN, level);
    Serial.printf("GPIO23=%d -> LED %s\\n", level, level ? "ON" : "OFF");
    lastLevel = level;
  }
  delay(20);
}
`,
    circuit: `{"version":2,"parts":[
{"id":"board1","type":"esp32-devkit","x":420,"y":140,"props":{}},
{"id":"r1","type":"resistor","x":580,"y":292,"props":{"ohms":330}},
{"id":"led1","type":"led","x":686,"y":246,"props":{"color":"green"}},
{"id":"dht1","type":"dht22","x":272,"y":164,"props":{"temp":23.5,"hum":60}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#00a57d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w3","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b","points":[{"x":710,"y":328}]},
{"id":"w4","a":{"part":"dht1","pin":"DAT"},"b":{"part":"board1","pin":"GPIO27"},"color":"#f5a524"},
{"id":"w5","a":{"part":"dht1","pin":"VCC"},"b":{"part":"board1","pin":"3V3"},"color":"#e5484d","points":[{"x":282,"y":364},{"x":530,"y":364}]},
{"id":"w6","a":{"part":"dht1","pin":"GND"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"}
],"blynk":[{"pin":0,"signal":"input:23"},{"pin":1,"signal":"sensor:dht1:temp"},{"pin":2,"signal":"sensor:dht1:hum"}]}`,
    checks: [
      { type: 'serial', pattern: 'GPIO23=1 -> LED ON', desc: 'Sketch nhận mức cao ở GPIO23 và bật LED' },
      { type: 'pin', gpio: 2, expect: 'toggle', desc: 'GPIO2 đổi mức khi bật rồi tắt công tắc' },
    ],
  },
]
