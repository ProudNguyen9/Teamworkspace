// Lab 5 — đầu thu IR trên GPIO15, giải mã NEC đúng timing thật.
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
  if (c) Serial.printf("IR code: 0x%08lX\n", (unsigned long)c);
}
