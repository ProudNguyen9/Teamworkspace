// Bài lab mẫu: sketch + circuit đi kèm — nạp thẳng vào workspace.
export interface LabCheck {
  type: 'serial' | 'pin' | 'mqtt'
  desc: string
  pattern?: string                 // serial/mqtt: regex khớp log/payload
  gpio?: number                    // pin: chân cần kiểm
  expect?: 'toggle' | 'saw0' | 'saw1'  // pin: đã đảo mức / đã thấy 0 / đã thấy 1
  topic?: string                   // mqtt: topic cần thấy message
}
export interface IotLabPreset { id: string; name: string; desc: string; sketch: string; circuit: string; checks?: LabCheck[] }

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
]
