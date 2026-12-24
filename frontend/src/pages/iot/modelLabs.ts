// Lab có mô hình 3D: mạch + code + mô hình đã gắn sẵn linh kiện, chạy là thấy vật chuyển động.
import type { IotLabPreset } from './iotLabs'
import { circuit, mount, SERVO } from './modelLabKit'
import { smartHome } from './modelHome'
import { SCENARIOS } from './modelScenarios'
import { builder, houseItems, parkingItems, tankItems } from './model3d/templates'

function parking(): IotLabPreset {
  const b = builder('p')
  parkingItems(b, { gate: 'servo1', red: 'led1', green: 'led2' })
  mount(b, 'board1', 'esp32-devkit', [-22, 0, 22], [0, 90, 0])
  mount(b, 'servo1', 'servo', [-10.4, 0, 6])
  mount(b, 'us1', 'ultrasonic', [9.4, 2.6, 14], [90, -90, 0])
  b.add('bar', [9.9, 0, 14], { s: [1, 4.5, 5], name: 'Trụ gắn siêu âm' })
  ;['ir1', 'ir2', 'ir3', 'ir4'].forEach((id, i) => mount(b, id, 'ir-obstacle', [-18 + i * 12, 2.4, -24.2], [90, 0, 0]))
  b.add('wall', [0, 0, -24.6], { s: [50, 4.4, 0.8], name: 'Bờ tường bãi' })
  return {
    id: 'model-parking', name: 'Lab 19 · Bãi giữ xe 3D', desc: 'Kéo ô tô tới barrier: còn chỗ thì thanh chắn tự nâng, đủ xe thì đèn đỏ.', 
    sketch: `// Lab 19 — Bai giu xe: sieu am o cong, 4 cam bien IR o tung o do, servo nang barrier
const int SERVO = 13, TRIG = 5, ECHO = 18, LED_DO = 26, LED_XANH = 27;
const int O_DO[4] = {32, 33, 34, 35};
unsigned long xeQuaLuc = 0;
bool mo = false;

${SERVO}
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);
  pinMode(LED_DO, OUTPUT); pinMode(LED_XANH, OUTPUT);
  for (int i = 0; i < 4; i++) pinMode(O_DO[i], INPUT);
  servoSetup(SERVO); servoGoc(SERVO, 0);
  Serial.println("[LAB19] Bai giu xe san sang");
}

void loop() {
  int trong = 0;
  for (int i = 0; i < 4; i++) if (digitalRead(O_DO[i]) == LOW) trong++;
  float cm = docKhoangCach(TRIG, ECHO);
  bool coXe = cm < 9;
  digitalWrite(LED_XANH, trong > 0); digitalWrite(LED_DO, trong == 0);

  if (coXe && trong > 0) { mo = true; xeQuaLuc = millis(); }
  if (mo && !coXe && millis() - xeQuaLuc > 2500) mo = false;   // xe da qua cong
  servoGoc(SERVO, mo ? 90 : 0);

  Serial.printf("Cho trong: %d | cong: %.1f cm | barrier: %s\\n", trong, cm, mo ? "MO" : "DONG");
  delay(250);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 420, 160], ['servo1', 'servo', 120, 60], ['us1', 'ultrasonic', 120, 260],
      ['ir1', 'ir-obstacle', 640, 40], ['ir2', 'ir-obstacle', 640, 220], ['ir3', 'ir-obstacle', 860, 40], ['ir4', 'ir-obstacle', 860, 220],
      ['r1', 'resistor', 160, 440, { ohms: 330 }], ['led1', 'led', 100, 500, { color: 'red' }], ['r2', 'resistor', 280, 440, { ohms: 330 }], ['led2', 'led', 260, 500, { color: 'green' }],
    ], [
      'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2', 'us1.TRIG board1.GPIO5', 'us1.ECHO board1.GPIO18', 'us1.VCC board1.3V3', 'us1.GND board1.GND3',
      ...[32, 33, 34, 35].flatMap((g, i) => [`ir${i + 1}.OUT board1.GPIO${g}`, `ir${i + 1}.VCC board1.3V3`, `ir${i + 1}.GND board1.GND3`]),
      'r1.1 board1.GPIO26', 'r1.2 led1.A', 'led1.K board1.GND2', 'r2.1 board1.GPIO27', 'r2.2 led2.A', 'led2.K board1.GND2',
    ], { w: 62, d: 56, mat: 'concrete' }, b),
    checks: [
      { type: 'serial', pattern: 'Cho trong: 3', desc: 'Đếm đúng 3 chỗ trống khi có một xe trong bãi' },
      { type: 'serial', pattern: 'barrier: MO', desc: 'Kéo ô tô tới cổng thì barrier mở' },
      { type: 'pin', gpio: 27, expect: 'saw1', desc: 'Đèn xanh sáng khi còn chỗ' },
    ],
  }
}

function tank(): IotLabPreset {
  const b = builder('t')
  tankItems(b, { pump: 'pump1' })
  mount(b, 'us1', 'ultrasonic', [0, 20.1, 0], [180, 0, 0])
  mount(b, 'pump1', 'pump', [15, 7, 3])
  mount(b, 'relay1', 'relay', [-6, 0, 11], [0, 90, 0]); mount(b, 'board1', 'esp32-devkit', [4, 0, 12], [0, 90, 0]); mount(b, 'bat1', 'bat9v', [13, 0, 12]); mount(b, 'buz1', 'buzzer', [-13, 0, 12])
  return {
    id: 'model-tank', name: 'Lab 20 · Bồn nước tự động 3D', desc: 'Siêu âm treo trên miệng bình đo mực nước, relay đóng bơm khi cạn và ngắt khi đầy.',
    sketch: `// Lab 20 — Bon nuoc: sieu am do mat nuoc, relay dieu khien bom, coi bao can
const int TRIG = 5, ECHO = 18, BOM = 26, COI = 27;
const float CAN = 11.0, DAY = 5.0;   // khoang cach cam bien -> mat nuoc (cm)
bool bom = false;

float docKhoangCach(int trig, int echo) {
  digitalWrite(trig, LOW);  delayMicroseconds(2);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);
  unsigned long us = pulseIn(echo, HIGH, 40000UL);
  return us ? us / 58.0f : -1;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);
  pinMode(BOM, OUTPUT); pinMode(COI, OUTPUT);
  Serial.println("[LAB20] Bon nuoc tu dong");
}

void loop() {
  float cm = docKhoangCach(TRIG, ECHO);
  if (cm > CAN) bom = true;            // nuoc can -> bat bom
  else if (cm > 0 && cm < DAY) bom = false;  // nuoc day -> tat bom
  digitalWrite(BOM, bom);
  digitalWrite(COI, cm > CAN + 1.5);
  Serial.printf("Mat nuoc cach %.1f cm | bom: %s\\n", cm, bom ? "BAT" : "TAT");
  delay(300);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 360, 120], ['us1', 'ultrasonic', 100, 40], ['relay1', 'relay', 620, 60], ['pump1', 'pump', 1100, 60], ['bat1', 'bat9v', 860, 380], ['buz1', 'buzzer', 160, 320],
    ], [
      'us1.TRIG board1.GPIO5', 'us1.ECHO board1.GPIO18', 'us1.VCC board1.3V3', 'us1.GND board1.GND3', 'relay1.IN board1.GPIO26', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2',
      'relay1.COM bat1.VP', 'pump1.+ relay1.NO', 'pump1.− bat1.VM', 'bat1.VM board1.GND2', 'buz1.+ board1.GPIO27', 'buz1.− board1.GND2',
    ], { w: 48, d: 34, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'bom: BAT', desc: 'Bơm bật khi nước cạn' },
      { type: 'serial', pattern: 'bom: TAT', desc: 'Bơm tắt khi nước đầy' },
      { type: 'pin', gpio: 26, expect: 'toggle', desc: 'GPIO26 đóng ngắt relay' },
    ],
  }
}

function house(): IotLabPreset {
  const b = builder('h')
  houseItems(b, { door: 'servo1', lamp: 'led1', awning: 'servo2' })
  mount(b, 'pir1', 'pir', [6.5, 10.4, 11], [90, 0, 0]); mount(b, 'servo1', 'servo', [-4.6, 9.8, 9.5])
  mount(b, 'board1', 'esp32-devkit', [0, 0.6, -5], [0, 90, 0]); mount(b, 'servo2', 'servo', [-15, 10.8, -3], [90, -90, 0])
  mount(b, 'ldr1', 'ldr', [27, 0.05, 6]); mount(b, 'rain1', 'rain', [27, 0.05, 0]); mount(b, 'led1', 'led', [4, 10, 11], [90, 0, 0])
  return {
    id: 'model-house', name: 'Lab 21 · Nhà thông minh 3D', desc: 'Người tới thì cửa mở, trời tối thì đèn sáng, trời mưa thì mái hiên kéo ra che đồ phơi.',
    sketch: `// Lab 21 — Nha thong minh: PIR mo cua, quang tro bat den, cam bien mua keo mai hien
const int PIR = 19, SERVO_CUA = 13, SERVO_MAI = 14, DEN = 26, LDR = 34, MUA = 35;
unsigned long nguoiLuc = 0;
bool cua = false;

void servoSetup(int pin) { ledcAttach(pin, 50, 16); }
void servoGoc(int pin, int goc) { ledcWrite(pin, map(goc, 0, 180, 1638, 8192)); }

void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT); pinMode(DEN, OUTPUT);
  servoSetup(SERVO_CUA); servoSetup(SERVO_MAI);
  servoGoc(SERVO_CUA, 0); servoGoc(SERVO_MAI, 0);
  Serial.println("[LAB21] Nha thong minh");
}

void loop() {
  if (digitalRead(PIR)) { cua = true; nguoiLuc = millis(); }
  if (cua && millis() - nguoiLuc > 3000) cua = false;
  servoGoc(SERVO_CUA, cua ? 90 : 0);

  int sang = analogRead(LDR);     // troi toi -> dien ap cao
  bool toi = sang > 2500;
  digitalWrite(DEN, toi);

  int mua = analogRead(MUA);      // uot -> dien ap giam
  bool coMua = mua < 3400;
  servoGoc(SERVO_MAI, coMua ? 90 : 0);

  Serial.printf("cua:%s den:%s mai:%s (ldr %d, mua %d)\\n", cua ? "MO" : "DONG", toi ? "BAT" : "TAT", coMua ? "KEO" : "THU", sang, mua);
  delay(200);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 420, 140], ['pir1', 'pir', 660, 60], ['servo1', 'servo', 100, 60], ['servo2', 'servo', 100, 260],
      ['ldr1', 'ldr', 700, 240], ['rain1', 'rain', 840, 60], ['r1', 'resistor', 260, 440, { ohms: 330 }], ['led1', 'led', 340, 480, { color: 'yellow' }],
    ], [
      'pir1.OUT board1.GPIO19', 'pir1.VCC board1.3V3', 'pir1.GND board1.GND3', 'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2',
      'servo2.SIG board1.GPIO14', 'servo2.VCC board1.VIN', 'servo2.GND board1.GND2', 'ldr1.1 board1.3V3', 'ldr1.2 board1.GPIO34', 'rain1.A0 board1.GPIO35', 'rain1.VCC board1.3V3', 'rain1.GND board1.GND3',
      'r1.1 board1.GPIO26', 'r1.2 led1.A', 'led1.K board1.GND2',
    ], { w: 70, d: 52, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'cua:MO', desc: 'Kéo người ngang qua PIR thì cửa mở' },
      { type: 'serial', pattern: 'den:BAT', desc: 'Giảm ánh sáng thì đèn bật' },
      { type: 'serial', pattern: 'mai:KEO', desc: 'Tăng mưa thì mái hiên kéo ra' },
    ],
  }
}
export const MODEL_LABS: IotLabPreset[] = [parking(), tank(), house(), ...SCENARIOS, smartHome()]
