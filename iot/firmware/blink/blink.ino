// Giai đoạn 0 — firmware thật biên dịch bằng Arduino CLI, chạy trên QEMU ESP32.
// GPIO2: LED nháy (output). GPIO23: nút bấm giả lập INPUT_PULLUP (input).
// Cùng file này nạp được vào board ESP32 thật mà không cần sửa.

const int LED_PIN = 2;
const int BTN_PIN = 23;

unsigned long lastBlink = 0;
bool ledOn = false;
int lastBtn = -1;

void setup() {
  Serial.begin(115200);
  delay(100);
  Serial.println("[DNTU-IoT] Blink firmware chay tren ESP32 (QEMU)");
  pinMode(LED_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
}

void loop() {
  unsigned long now = millis();
  if (now - lastBlink >= 500) {
    lastBlink = now;
    ledOn = !ledOn;
    digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
    Serial.printf("LED %s\n", ledOn ? "ON " : "OFF");
  }
  int btn = digitalRead(BTN_PIN);
  if (btn != lastBtn) {
    lastBtn = btn;
    Serial.printf("BTN %s\n", btn == LOW ? "PRESSED" : "RELEASED");
  }
}
