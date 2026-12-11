// mqttlab.ino — MQTT thật qua OpenEth (QEMU open_eth = OpenCores ethmac).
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
  Serial.printf("MQTT <- %s: %.*s\n", topic, len, (char*)payload);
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
      Serial.printf("[LAB7] IP: %lu.%lu.%lu.%lu\n", a & 0xff, (a >> 8) & 0xff, (a >> 16) & 0xff, (a >> 24) & 0xff);
    }
  }
  if (!mqtt.connected()) {
    if (mqtt.connect("esp32-virt")) {
      Serial.println("MQTT connected 10.0.2.2:1883");
      mqtt.subscribe(TOPIC_SUB);
    } else {
      Serial.printf("MQTT fail rc=%d\n", mqtt.state());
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
