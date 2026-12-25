// Lab 32: ngôi nhà nhiều phòng với hộp điều khiển treo tường, cảm biến trong nhà và ngoài vườn.
import type { IotLabPreset } from './iotLabs'
import { circuit, led, SERVO, type P } from './modelLabKit'
import { HUB_K, makeHub, scalePart, SENSOR_K } from './model3d/hub'
import type { V3 } from './model3d/modelDoc'
import { partItem } from './model3d/partSize'
import { builder, roomsItems } from './model3d/templates'

export function smartHome(): IotLabPreset {
  const b = builder('n')
  roomsItems(b, { door: 'servo1', fan: 'relay1', exhaust: 'relay2', siren: 'buz1', pump: 'pump1', awning: 'servo2', porch: 'led1' })
  const Y = 0.6, l = led('led1', 23, 'yellow', 120, 560)
  const parts: P[] = [
    ['board1', 'esp32-devkit', 460, 160], ['pir1', 'pir', 760, 40], ['btn1', 'button', 760, 380], ['dht1', 'dht22', 1080, 40], ['mq1', 'mq5', 1080, 340],
    ['soil1', 'soil', 1420, 40], ['rain1', 'rain', 1420, 420], ['ldr1', 'ldr', 760, 560], ['servo1', 'servo', 60, 40], ['servo2', 'servo', 60, 300], ['buz1', 'buzzer', 340, 700],
    ['relay1', 'relay', 1080, 760], ['relay2', 'relay', 1520, 760], ['relay3', 'relay', 460, 900], ['pump1', 'pump', 1000, 1060], ['bat1', 'bat9v', 1380, 1060], ...l.parts,
  ]
  const item = (id: string) => { const [, type, x, y, props = {}] = parts.find(q => q[0] === id)!; return partItem(`n-${id}`, { id, type, x, y, props }) }
  const mount = (id: string, p: V3, r: V3, k = SENSOR_K) => { b.items.push({ ...scalePart(item(id), k), p, r }) }
  // mặt tường: trước 16, trong phòng khách −0,6 (vách giữa), trái −21,2, phải 21,2
  mount('pir1', [8.2, 10.9, 16.01], [90, 0, 0]); mount('servo1', [8.2, 10.7, 15.19], [90, 180, 0]); mount('btn1', [13.2, 6.4, 15.19], [90, 180, 0], 0.8)
  mount('dht1', [-21.19, 7, 13], [90, 90, 0]); mount('mq1', [21.19, 2.8, -4.4], [90, -90, 0]); mount('buz1', [8.8, 11.6, -0.59], [90, 0, 0], 0.8)
  mount('soil1', [-34, 2.5, 13], [90, 0, 0], 0.6); mount('rain1', [-27, 8, 26], [0, 0, 0]); mount('ldr1', [33, 6, 20], [0, 0, 0], 1)
  mount('servo2', [22.01, 10.7, -4], [90, 90, 0]); mount('pump1', [-31, 0, -17], [0, 0, 0], 0.7)
  b.items.push(...makeHub('n-hub', 'n-hub-g', ['board1', 'relay1', 'relay2', 'relay3', 'bat1', 'rled1', 'led1'].map(id => ({ it: scalePart(item(id), HUB_K) })), [-16, Y + 6.6, -0.59], [90, 0, 0]))
  return {
    id: 'model-home', name: 'Lab 32 · Nhà IoT, đi trong nhà 3D', desc: 'Bốn không gian, một hộp mạch treo tường. Đi vào nhà bằng góc nhìn thứ nhất, bê hộp đi chỗ khác, kéo dây ra cảm biến ngoài vườn.',
    sketch: `// Lab 32 — Nha IoT: mot hop dieu khien, cam bien trong nha va ngoai vuon
// Bam "Di trong nha": WASD de di, E cam hop hoac cam bien, F keo day.
const int PIR = 19, NUT = 16, DHT = 4, GA = 34, DAT = 35, MUA = 32, LDR = 39;
const int SERVO_CUA = 13, SERVO_MAI = 14, QUAT = 25, HUT = 33, BOM = 27, COI = 26, DEN = 23;
const float NONG = 29;          // do C: bat quat tran
const int KHO = 35, DU = 60;    // % do am dat
unsigned long nguoiLuc = 0, dhtLuc = 0, inLuc = 0;
bool cua = false, tuoi = false, roGa = false;
float nhiet = 0, am = 0;

${SERVO.split('float docKhoang')[0]}
float mV(int chan) { long t = 0; for (int i = 0; i < 8; i++) t += analogRead(chan); return t / 8.0f * 3100 / 4095; }

unsigned long doXung(int pin, int muc, unsigned long toiDa) {
  unsigned long t0 = micros();
  while (digitalRead(pin) != muc) if (micros() - t0 > toiDa) return 0;
  unsigned long t1 = micros();
  while (digitalRead(pin) == muc) if (micros() - t1 > toiDa) break;
  return micros() - t1;
}
bool docDHT() {
  pinMode(DHT, OUTPUT);
  digitalWrite(DHT, LOW); delay(2);
  digitalWrite(DHT, HIGH); delayMicroseconds(40);
  pinMode(DHT, INPUT);
  uint8_t d[5] = {0};
  noInterrupts();
  bool ok = doXung(DHT, LOW, 2000) && doXung(DHT, HIGH, 2000);
  for (int i = 0; ok && i < 40; i++) {
    ok = doXung(DHT, LOW, 2000);
    unsigned long h = ok ? doXung(DHT, HIGH, 2000) : 0;
    ok = ok && h;
    d[i / 8] = d[i / 8] << 1 | (h > 45);
  }
  interrupts();
  if (!ok || (uint8_t)(d[0] + d[1] + d[2] + d[3]) != d[4]) return false;
  am = (d[0] << 8 | d[1]) / 10.0f; nhiet = (d[2] << 8 | d[3]) / 10.0f;
  return true;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT); pinMode(NUT, INPUT_PULLUP);
  for (int p : {QUAT, HUT, BOM, COI, DEN}) pinMode(p, OUTPUT);
  servoSetup(SERVO_CUA); servoSetup(SERVO_MAI);
  servoGoc(SERVO_CUA, 0); servoGoc(SERVO_MAI, 0);
  Serial.println("[LAB32] Nha IoT san sang");
}

void loop() {
  unsigned long gio = millis();
  // cua: PIR ngoai hien hoac nut bam trong nha
  if (digitalRead(PIR) || digitalRead(NUT) == LOW) { cua = true; nguoiLuc = gio; }
  if (cua && gio - nguoiLuc > 4000) cua = false;
  servoGoc(SERVO_CUA, cua ? 90 : 0);

  if (gio - dhtLuc > 2000) { dhtLuc = gio; docDHT(); }
  digitalWrite(QUAT, nhiet >= NONG);

  int ga = (mV(GA) - 300) * 3000 / 2800;
  roGa = roGa ? ga > 400 : ga > 600;
  digitalWrite(HUT, roGa);
  digitalWrite(COI, roGa && (gio / 200) % 2);

  int dat = constrain((3300 - mV(DAT)) / 21, 0, 100);
  bool mua = mV(MUA) < 2800, toi = mV(LDR) > 1500;
  if (dat < KHO) tuoi = true;
  if (dat >= DU || mua) tuoi = false;
  digitalWrite(BOM, tuoi);
  servoGoc(SERVO_MAI, mua ? 90 : 0);
  digitalWrite(DEN, toi);

  if (gio - inLuc > 500) {
    inLuc = gio;
    Serial.printf("cua:%s | %.1fC %.0f%% quat:%s | ga:%d%s | dat:%d%% bom:%s | mai:%s | den:%s\\n", cua ? "MO" : "DONG", nhiet, am, nhiet >= NONG ? "BAT" : "TAT",
      ga, roGa ? " RO GA" : "", dat, tuoi ? "BAT" : "TAT", mua ? "KEO" : "THU", toi ? "BAT" : "TAT");
  }
  delay(20);
}
`,
    circuit: circuit(parts, [
      'pir1.OUT board1.GPIO19', 'pir1.VCC board1.3V3', 'pir1.GND board1.GND3', 'btn1.1 board1.GPIO16', 'btn1.2 board1.GND3', 'dht1.DAT board1.GPIO4', 'dht1.VCC board1.3V3', 'dht1.GND board1.GND3',
      'mq1.A0 board1.GPIO34', 'mq1.VCC board1.VIN', 'mq1.GND board1.GND2', 'soil1.A0 board1.GPIO35', 'soil1.VCC board1.3V3', 'soil1.GND board1.GND3', 'rain1.A0 board1.GPIO32', 'rain1.VCC board1.3V3', 'rain1.GND board1.GND3',
      'ldr1.1 board1.3V3', 'ldr1.2 board1.VN', 'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2', 'servo2.SIG board1.GPIO14', 'servo2.VCC board1.VIN', 'servo2.GND board1.GND2',
      'buz1.+ board1.GPIO26', 'buz1.− board1.GND2', 'relay1.IN board1.GPIO25', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2', 'relay2.IN board1.GPIO33', 'relay2.VCC board1.VIN', 'relay2.GND board1.GND2',
      'relay3.IN board1.GPIO27', 'relay3.VCC board1.VIN', 'relay3.GND board1.GND2', 'relay3.COM bat1.VP', 'pump1.+ relay3.NO', 'pump1.− bat1.VM', 'bat1.VM board1.GND2', ...l.wires,
    ], { w: 100, d: 80, mat: 'grass' }, b),
    checks: [
      { type: 'serial', pattern: 'cua:MO', desc: 'Đứng trước hiên hoặc bấm nút trong nhà thì cửa mở' },
      { type: 'serial', pattern: 'quat:BAT', desc: 'Tăng nhiệt độ thì quạt trần chạy' },
      { type: 'serial', pattern: 'RO GA', desc: 'Mở bình ga trong bếp thì báo rò và hút khí' },
      { type: 'serial', pattern: 'dat:[6-9]\\d% bom:TAT', desc: 'Đất trong bồn khô thì tưới tới khi đủ ẩm' },
      { type: 'serial', pattern: 'mai:KEO', desc: 'Trời mưa thì mái hiên kéo ra' },
    ],
  }
}
