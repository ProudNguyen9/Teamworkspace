// DNTUNet.h — shim WiFi-compat cho môi trường QEMU ESP32 (DNTU IoT Lab).
//
// Trong QEMU không có WiFi — card mạng giả lập là OpenCores ethmac (open_eth).
// Thư viện này cung cấp một object "WiFi" với API giống WiFi thật:
//   WiFi.begin("ssid", "pass")  -> khởi tạo OpenEth + DHCP (bỏ qua ssid/pass)
//   WiFi.status()               -> WL_CONNECTED khi có IP
//   WiFi.localIP()              -> IP của netif OpenEth
//   WiFi.macAddress(), SSID(), RSSI(), gatewayIP(), subnetMask()
// WiFiClient / WiFiServer / WiFiUDP dùng y nguyên (định tuyến qua default netif).
//
// Trên board thật: bỏ #include <DNTUNet.h> — WiFi.h gốc chạy đúng với WiFi thật.
#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <esp_netif.h>
#include <esp_netif_net_stack.h>
#include <esp_event.h>
#include <string.h>

// ---------- OpenCores ethmac @ 0x3FF69000 (QEMU open_eth) ----------
#define DNTU_OE_BASE 0x3FF69000u
#define DNTU_OE_REG(i) (*(volatile uint32_t*)(DNTU_OE_BASE + (i) * 4))
struct DntuOeBd { uint32_t len_flags; uint32_t buf_ptr; };
#define DNTU_OE_DESC ((volatile DntuOeBd*)(DNTU_OE_BASE + 0x400))

#define DNTU_MODER 0
#define DNTU_TXBD_NUM 8
#define DNTU_MAC_ADDR0 16
#define DNTU_MAC_ADDR1 17

#define DNTU_MODER_PAD 0x8000
#define DNTU_MODER_HUGEN 0x4000
#define DNTU_MODER_PRO 0x20
#define DNTU_MODER_BRO 0x8
#define DNTU_MODER_TXEN 0x2
#define DNTU_MODER_RXEN 0x1

#define DNTU_RXD_E 0x8000
#define DNTU_RXD_WRAP 0x2000
#define DNTU_TXD_LEN 0xffff0000
#define DNTU_TXD_RD 0x8000
#define DNTU_TXD_WR 0x2000
#define DNTU_TXD_CRC 0x800

#define DNTU_NTX 4          // TX dùng BD 0..3
#define DNTU_NRX 32         // RX dùng BD 4..35 (BD 35 có WRAP)

static uint8_t dntu_oe_txBuf[DNTU_NTX][1600];
static uint8_t dntu_oe_rxBuf[DNTU_NRX][1600];
static uint8_t dntu_oe_txIdx = 0;
static esp_netif_t* dntu_oe_netif = NULL;
static const uint8_t dntu_oe_mac[6] = { 0x02, 0xAA, 0xBB, 0xCC, 0xDD, 0xEE };
static volatile bool dntu_oe_got_ip = false;
static esp_netif_ip_info_t dntu_oe_ip_info;

static esp_err_t dntu_oe_transmit(void* h, void* buf, size_t len)
{
  (void)h;
  if (len > sizeof(dntu_oe_txBuf[0])) len = sizeof(dntu_oe_txBuf[0]);
  memcpy(dntu_oe_txBuf[dntu_oe_txIdx], buf, len);
  volatile DntuOeBd* bd = &DNTU_OE_DESC[dntu_oe_txIdx];
  bd->buf_ptr = (uint32_t)dntu_oe_txBuf[dntu_oe_txIdx];
  bd->len_flags = (len << 16) | DNTU_TXD_RD | DNTU_TXD_CRC |
                  (dntu_oe_txIdx == DNTU_NTX - 1 ? DNTU_TXD_WR : 0);
  dntu_oe_txIdx = (dntu_oe_txIdx + 1) % DNTU_NTX;
  return ESP_OK;
}

static void dntu_oe_free_rx(void* h, void* buf)
{
  (void)h;
  free(buf);
}

static int dntu_oe_drv_instance;
static esp_netif_driver_ifconfig_t dntu_oe_ifconfig = {
  .handle = &dntu_oe_drv_instance,
  .transmit = dntu_oe_transmit,
  .transmit_wrap = NULL,
  .driver_free_rx_buffer = dntu_oe_free_rx,
  .driver_set_mac_filter = NULL,
};

static esp_err_t dntu_oe_post_attach(esp_netif_t* netif, esp_netif_iodriver_handle h)
{
  esp_netif_driver_base_t* base = (esp_netif_driver_base_t*)h;
  base->netif = netif;
  esp_netif_set_driver_config(netif, &dntu_oe_ifconfig);
  esp_netif_set_mac(netif, (uint8_t*)dntu_oe_mac);
  return ESP_OK;
}

static esp_netif_driver_base_t dntu_oe_base = { .post_attach = dntu_oe_post_attach, .netif = NULL };

static void dntu_oe_poll_rx()
{
  if (!dntu_oe_netif) return;
  for (int i = 0; i < DNTU_NRX; i++) {
    volatile DntuOeBd* bd = &DNTU_OE_DESC[DNTU_NTX + i];
    if (bd->len_flags & DNTU_RXD_E) continue;
    uint32_t len = (bd->len_flags & 0xffff0000u) >> 16;
    if (len > 0 && len <= sizeof(dntu_oe_rxBuf[0])) {
      void* p = malloc(len);
      if (p) {
        memcpy(p, (void*)bd->buf_ptr, len);
        if (esp_netif_receive(dntu_oe_netif, p, len, NULL) != ESP_OK) free(p);
      }
    }
    bd->len_flags = DNTU_RXD_E | (i == DNTU_NRX - 1 ? DNTU_RXD_WRAP : 0);
  }
}

static void dntu_oe_rx_task(void*)
{
  for (;;) {
    dntu_oe_poll_rx();
    vTaskDelay(1);
  }
}

static void dntu_oe_hw_init()
{
  DNTU_OE_REG(DNTU_MAC_ADDR1) = (dntu_oe_mac[0] << 8) | dntu_oe_mac[1];
  DNTU_OE_REG(DNTU_MAC_ADDR0) = (dntu_oe_mac[2] << 24) | (dntu_oe_mac[3] << 16) |
                                (dntu_oe_mac[4] << 8) | dntu_oe_mac[5];
  for (int i = 0; i < DNTU_NRX; i++) {
    volatile DntuOeBd* bd = &DNTU_OE_DESC[DNTU_NTX + i];
    bd->buf_ptr = (uint32_t)dntu_oe_rxBuf[i];
    bd->len_flags = DNTU_RXD_E | (i == DNTU_NRX - 1 ? DNTU_RXD_WRAP : 0);
  }
  DNTU_OE_REG(DNTU_TXBD_NUM) = DNTU_NTX;
  DNTU_OE_REG(DNTU_MODER) = DNTU_MODER_PAD | DNTU_MODER_PRO | DNTU_MODER_BRO |
                            DNTU_MODER_RXEN | DNTU_MODER_TXEN;
}

static void dntu_oe_on_ip(void* arg, esp_event_base_t base, int32_t id, void* data)
{
  if (id == IP_EVENT_ETH_GOT_IP) {
    ip_event_got_ip_t* ev = (ip_event_got_ip_t*)data;
    memcpy(&dntu_oe_ip_info, &ev->ip_info, sizeof(dntu_oe_ip_info));
    dntu_oe_got_ip = true;
  }
}

static void dntu_oe_net_init()
{
  if (dntu_oe_netif) return;
  dntu_oe_hw_init();
  esp_netif_init();
  esp_event_loop_create_default();
  esp_event_handler_register(IP_EVENT, IP_EVENT_ETH_GOT_IP, dntu_oe_on_ip, NULL);

  esp_netif_inherent_config_t base = ESP_NETIF_INHERENT_DEFAULT_ETH();
  esp_netif_config_t cfg = { .base = &base, .driver = &dntu_oe_ifconfig,
                             .stack = ESP_NETIF_NETSTACK_DEFAULT_ETH };
  dntu_oe_netif = esp_netif_new(&cfg);
  esp_netif_attach(dntu_oe_netif, &dntu_oe_base);
  esp_netif_set_default_netif(dntu_oe_netif);
  esp_netif_action_start(dntu_oe_netif, NULL, 0, NULL);
  esp_netif_action_connected(dntu_oe_netif, NULL, 0, NULL);
  xTaskCreate(dntu_oe_rx_task, "dntu-oe-rx", 4096, NULL, 20, NULL);
}

// ---------- WiFi-compatible facade ----------
class DNTUNetClass {
public:
  void begin(const char* ssid = "DNTU-Lab", const char* pass = nullptr, int32_t channel = 0, const uint8_t* bssid = nullptr, bool connect = true) {
    (void)ssid; (void)pass; (void)channel; (void)bssid; (void)connect;
    dntu_oe_net_init();
  }
  void begin() { dntu_oe_net_init(); }

  wl_status_t status() { return dntu_oe_got_ip ? WL_CONNECTED : WL_DISCONNECTED; }
  bool isConnected() { return dntu_oe_got_ip; }

  IPAddress localIP() {
    if (!dntu_oe_got_ip) return IPAddress();
    return IPAddress(dntu_oe_ip_info.ip.addr);
  }
  IPAddress gatewayIP() {
    if (!dntu_oe_got_ip) return IPAddress();
    return IPAddress(dntu_oe_ip_info.gw.addr);
  }
  IPAddress subnetMask() {
    if (!dntu_oe_got_ip) return IPAddress();
    return IPAddress(dntu_oe_ip_info.netmask.addr);
  }
  String SSID() const { return "DNTU-Lab"; }
  int32_t RSSI() { return -42; }
  uint8_t channel() { return 1; }
  void macAddress(uint8_t* out) { memcpy(out, dntu_oe_mac, 6); }
  String macAddress() {
    char buf[18];
    snprintf(buf, sizeof(buf), "%02X:%02X:%02X:%02X:%02X:%02X",
             dntu_oe_mac[0], dntu_oe_mac[1], dntu_oe_mac[2],
             dntu_oe_mac[3], dntu_oe_mac[4], dntu_oe_mac[5]);
    return String(buf);
  }
  bool disconnect(bool wifioff = false) { (void)wifioff; return true; }
  bool reconnect() { dntu_oe_net_init(); return true; }
  void mode(int m) { (void)m; }
  int getMode() { return 1; }
  void setSleep(bool en) { (void)en; }
  bool getSleep() { return false; }
};

static DNTUNetClass DNTUNet;

// Mọi lời gọi WiFi.xxx() trong sketch được đổi thành DNTUNet.xxx().
// WiFiClient/WiFiServer/WiFiUDP là kiểu riêng — không bị ảnh hưởng.
#define WiFi DNTUNet
