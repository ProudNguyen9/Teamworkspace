// periftest — E2E sketch cho iotlab-periph QEMU patch.
// Exercise: ADC(analogRead), LEDC pwm, GPIO interrupt, Wire -> ssd1306/pcflcd/regfile,
//           SPI -> max7219 + rc522, DHT22 bit-bang.
// Mọi kết quả in qua Serial với tag [T:*] để host bắt đối chiếu.

#include <Wire.h>
#include <SPI.h>

#define PIN_ISR   4
#define PIN_ADC   34
#define PIN_PWM   2
#define PIN_DHT   27
#define I2C_SDA   21
#define I2C_SCL   22
#define SPI_CS_MX 5
#define SPI_CS_RF 15

volatile int isrCount = 0;
void IRAM_ATTR onIsr() { isrCount++; }

// ---------- DHT22 bit-bang (không cần lib) ----------
uint8_t dhtBuf[5];
// expectPulse: đợi pin về `lvl` rồi đo độ rộng phase đó (đúng kiểu driver DHT
// thật — mỗi phase được đo đúng 1 lần, không skip như pulseIn 3-phase).
static unsigned long expectPulse(int pin, int lvl, unsigned long timeoutUs) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != lvl) {
    if (micros() - t0 > timeoutUs) return 0;
  }
  unsigned long s = micros();
  while (digitalRead(pin) == lvl) {
    if (micros() - s > timeoutUs) return 0;
  }
  return micros() - s;
}

bool dhtRead(int pin) {
  memset(dhtBuf, 0, 5);
  pinMode(pin, OUTPUT);
  digitalWrite(pin, LOW);
  unsigned long t0 = micros();
  delay(2);                       // start pulse >= 200us
  unsigned long d2 = micros() - t0;
  pinMode(pin, INPUT_PULLUP);
  delayMicroseconds(40);
  noInterrupts();  // giống driver thật: tắt tick ISR trong lúc bắt waveform
  unsigned long l0 = expectPulse(pin, LOW, 2000);
  if (l0 == 0) { interrupts(); Serial.printf("[T:dht] fail l0=0 d2=%lu\n", d2); return false; }
  unsigned long h0 = expectPulse(pin, HIGH, 2000);
  if (h0 == 0) { interrupts(); Serial.printf("[T:dht] fail l0=%lu h0=0 d2=%lu\n", l0, d2); return false; }
  unsigned long w0 = 0, w1 = 0;
  int faili = -1;
  for (int i = 0; i < 40; i++) {
    expectPulse(pin, LOW, 2000);                        // 50us low
    unsigned long w = expectPulse(pin, HIGH, 2000);     // 26-28us (0) / 70us (1)
    if (i == 0) w0 = w;
    if (i == 1) w1 = w;
    if (w == 0) { faili = i; break; }
    if (w > 40) dhtBuf[i / 8] |= (1 << (7 - (i % 8)));
  }
  interrupts();
  if (faili >= 0) { Serial.printf("[T:dht] fail i=%d l0=%lu h0=%lu w0=%lu w1=%lu d2=%lu\n", faili, l0, h0, w0, w1, d2); return false; }
  Serial.printf("[T:dht] dbg l0=%lu h0=%lu w0=%lu w1=%lu d2=%lu\n", l0, h0, w0, w1, d2);
  return true;
}

// ---------- RC522 raw SPI reg read ----------
uint8_t rc522Read(uint8_t addr) {
  digitalWrite(SPI_CS_RF, LOW);
  SPI.transfer(((addr << 1) & 0x7E) | 0x80);
  uint8_t v = SPI.transfer(0);
  digitalWrite(SPI_CS_RF, HIGH);
  return v;
}

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println("[T:boot] periftest up");

  // --- GPIO interrupt ---
  pinMode(PIN_ISR, INPUT);
  attachInterrupt(PIN_ISR, onIsr, CHANGE);
  Serial.println("[T:isr] armed");

  // --- ADC ---
  analogSetPinAttenuation(PIN_ADC, ADC_11db);
  int a0 = analogRead(PIN_ADC);
  Serial.printf("[T:adc] raw=%d\n", a0);

  // --- LEDC PWM (core 3.x API) ---
  ledcAttach(PIN_PWM, 5000, 8);
  ledcWrite(PIN_PWM, 128);
  Serial.println("[T:pwm] ch0 50%@5kHz on gpio2");

  // --- I2C scan ---
  Wire.begin(I2C_SDA, I2C_SCL);
  int found = 0;
  for (uint8_t a = 1; a < 127; a++) {
    Wire.beginTransmission(a);
    if (Wire.endTransmission() == 0) {
      Serial.printf("[T:i2c] ack at 0x%02X\n", a);
      found++;
    }
  }
  Serial.printf("[T:i2c] scan done, %d devices\n", found);

  // SSD1306 init: control byte 0x00 + display ON, then 4 bytes of GDRAM data
  Wire.beginTransmission(0x3C);
  Wire.write(0x00); Wire.write(0xAF);
  Wire.endTransmission();
  Wire.beginTransmission(0x3C);
  Wire.write(0x40);                     // Co=0, D/C#=1 -> data stream
  Wire.write(0xAA); Wire.write(0x55); Wire.write(0xAA); Wire.write(0x55);
  Wire.endTransmission();

  // PCF8574 backlight on (P3=1)
  Wire.beginTransmission(0x27);
  Wire.write(0x08);
  Wire.endTransmission();

  // regfile: write reg 0x10 then read back
  Wire.beginTransmission(0x68);
  Wire.write(0x10); Wire.write(0x5A);
  Wire.endTransmission();
  Wire.beginTransmission(0x68);
  Wire.write(0x10);
  Wire.endTransmission(false);
  Wire.requestFrom(0x68, 1);
  if (Wire.available()) Serial.printf("[T:i2c] regfile[0x10]=0x%02X\n", Wire.read());

  // --- SPI: VSPI = host 3 ---
  SPI.begin(18, 19, 23, SPI_CS_MX);
  pinMode(SPI_CS_MX, OUTPUT); digitalWrite(SPI_CS_MX, HIGH);
  pinMode(SPI_CS_RF, OUTPUT); digitalWrite(SPI_CS_RF, HIGH);

  // MAX7219: shutdown off (0x0C01), display test off, scan limit 7, decode none
  auto mx = [](uint8_t r, uint8_t v) {
    digitalWrite(SPI_CS_MX, LOW);
    SPI.transfer(r); SPI.transfer(v);
    digitalWrite(SPI_CS_MX, HIGH);
  };
  mx(0x0C, 0x01); mx(0x0F, 0x00); mx(0x0B, 0x07); mx(0x09, 0x00);
  mx(0x01, 0x3C);  // digit0 pattern
  Serial.println("[T:spi] max7219 wrote 5 regs");

  // RC522 VersionReg
  uint8_t ver = rc522Read(0x37);
  Serial.printf("[T:spi] rc522 version=0x%02X\n", ver);

  Serial.println("[T:ready]");
}

void loop() {
  static int lastIsr = 0, n = 0;
  if (isrCount != lastIsr) {
    lastIsr = isrCount;
    Serial.printf("[T:isr] count=%d\n", isrCount);
  }
  if (++n % 20 == 0) {
    Serial.printf("[T:adc] raw=%d\n", analogRead(PIN_ADC));
  }
  if (n % 40 == 0) {  // every ~4s: DHT read attempt
    bool ok = dhtRead(PIN_DHT);
    if (ok) {
      int hum = (dhtBuf[0] << 8) | dhtBuf[1];
      int tem = ((dhtBuf[2] & 0x7F) << 8) | dhtBuf[3];
      if (dhtBuf[2] & 0x80) tem = -tem;
      Serial.printf("[T:dht] ok hum=%d.%d tem=%d.%d\n", hum / 10, hum % 10, tem / 10, tem % 10);
    } else {
      Serial.println("[T:dht] fail");
    }
  }
  delay(100);
}
