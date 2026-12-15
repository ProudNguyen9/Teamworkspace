// Lab 10 — DHT22 (DAT=GPIO27) + OLED SSD1306 I2C (SDA=21, SCL=22)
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
    Serial.printf("[LAB10] T=%.1fC H=%.1f%%\n", t, h);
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
