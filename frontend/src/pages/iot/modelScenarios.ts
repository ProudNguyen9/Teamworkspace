// Kịch bản thực tế (Lab 22–31): mỗi bài là một mô hình đã gắn mạch, bấm chạy là có chuyện để xử lý.
import type { IotLabPreset } from './iotLabs'
import { circuit, fromTemplate, led, mount, SERVO } from './modelLabKit'
import { builder, houseItems } from './model3d/templates'

const COI = (chan: string) => `digitalWrite(${chan}, (millis() / 200) % 2);   // bip bip`

function fire(): IotLabPreset {
  const b = builder('f')
  houseItems(b, { lamp: 'led2' })
  const pick = (t: string, n = 0) => b.items.filter(i => i.type === t)[n]
  pick('window').links = { drive: 'servo1' }
  b.add('fire', [1.5, 0.6, -5.5], { s: [4, 5.5, 4], params: { lit: 0 }, name: 'Đám cháy (bấm để châm)' })
  b.add('gas-tank', [12, 0.6, -5.4], { links: { flow: 'relay2' }, name: 'Bình ga (bấm để mở)' })
  b.add('exhaust-fan', [-15, 5.4, 3.4], { yaw: -90, links: { spin: 'relay1' } })
  b.add('siren', [10, 9.4, 11], { s: [2.4, 2.8, 2.4], r: [90, 0, 0], links: { light: 'buz1' } })
  mount(b, 'mq1', 'mq2', [4, 12.6, 1], [180, 0, 0]); mount(b, 'mq2', 'mq5', [13, 0.6, -1.6])
  mount(b, 'servo1', 'servo', [0, 10.2, -11.1], [90, 180, 0]); mount(b, 'buz1', 'buzzer', [6, 10, 11], [90, 0, 0]); mount(b, 'led1', 'led', [7.6, 10, 11], [90, 0, 0])
  mount(b, 'board1', 'esp32-devkit', [26, 0.05, 2]); mount(b, 'relay1', 'relay', [22, 0.05, -4]); mount(b, 'relay2', 'relay', [27, 0.05, -5]); mount(b, 'btn1', 'button', [22, 0.05, 4]); mount(b, 'led2', 'led', [22, 0.05, 7])
  const d = led('led1', 27, 'red', 100, 420), l = led('led2', 32, 'yellow', 230, 420)
  return {
    id: 'model-fire', name: 'Lab 22 · Báo cháy, rò ga 3D', desc: 'Khói dồn dưới mái, ga đọng sát sàn. Còi hú, cửa sổ mở, quạt hút chạy, van ga tự khoá.',
    sketch: `// Lab 22 — Bao chay, ro ga: MQ-2 tren tran bat khoi, MQ-5 sat san bat ga
// Bam vao dam chay de cham lua, bam vao binh ga de mo van.
const int KHOI = 34, GA = 35, SERVO = 13, COI = 26, LED_DO = 27, QUAT = 25, VAN = 33, NUT = 14, DEN = 32;
bool chay = false, roGa = false, khoaVan = false;

${SERVO.split('float docKhoang')[0]}
float mV(int chan) { long t = 0; for (int i = 0; i < 8; i++) t += analogRead(chan); return t / 8.0f * 3100 / 4095; }

void setup() {
  Serial.begin(115200);
  pinMode(COI, OUTPUT); pinMode(LED_DO, OUTPUT); pinMode(QUAT, OUTPUT); pinMode(VAN, OUTPUT); pinMode(DEN, OUTPUT);
  pinMode(NUT, INPUT_PULLUP);
  servoSetup(SERVO); servoGoc(SERVO, 0);
  digitalWrite(VAN, HIGH);          // van dien tu: co dien thi mo, mat dien thi tu khoa
  digitalWrite(DEN, HIGH);
  Serial.println("[LAB22] Dang ham nong cam bien khi...");
  delay(2500);                      // MQ can thoi gian ham nong, so dau tien chua tin duoc
  Serial.println("[LAB22] Bao chay san sang");
}

void loop() {
  static unsigned long lanDo = 0;
  if (millis() - lanDo > 300) {
    lanDo = millis();
    int khoi = (mV(KHOI) - 300) / 1.5f, ga = (mV(GA) - 300) * 3000 / 2800;
    // hai nguong de coi khong chap chon; MQ-2 cung ngui thay ga nen chi tin la khoi khi no cao hon MQ-5
    chay = khoi > (chay ? 350 : 500) && khoi > ga;
    roGa = roGa ? ga > 400 : ga > 600;
    if (roGa) khoaVan = true;                  // da ro thi khoa toi khi co nguoi kiem tra
    bool nguy = chay || roGa;
    digitalWrite(VAN, !khoaVan); digitalWrite(QUAT, nguy); digitalWrite(LED_DO, nguy);
    digitalWrite(DEN, !roGa);                  // co ga thi ngat dien den, tranh tia lua
    servoGoc(SERVO, nguy ? 90 : 0);
    Serial.printf("khoi %d ppm | ga %d ppm | %s | van: %s\\n", khoi, ga, chay ? "CHAY" : roGa ? "RO GA" : "an toan", khoaVan ? "KHOA" : "MO");
  }
  if (digitalRead(NUT) == LOW && !roGa) khoaVan = false;   // nut dat lai
  if (chay || roGa) ${COI('COI')}
  else digitalWrite(COI, LOW);
  delay(20);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 420, 140], ['mq1', 'mq2', 660, 40], ['mq2', 'mq5', 820, 40], ['servo1', 'servo', 100, 40], ['buz1', 'buzzer', 100, 220], ['btn1', 'button', 240, 220],
      ['relay1', 'relay', 680, 220], ['relay2', 'relay', 680, 360], ...d.parts, ...l.parts,
    ], [
      'mq1.A0 board1.GPIO34', 'mq1.VCC board1.VIN', 'mq1.GND board1.GND3', 'mq2.A0 board1.GPIO35', 'mq2.VCC board1.VIN', 'mq2.GND board1.GND3',
      'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2', 'buz1.+ board1.GPIO26', 'buz1.− board1.GND2', 'btn1.1 board1.GPIO14', 'btn1.2 board1.GND2',
      'relay1.IN board1.GPIO25', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2', 'relay2.IN board1.GPIO33', 'relay2.VCC board1.VIN', 'relay2.GND board1.GND2', ...d.wires, ...l.wires,
    ], { w: 70, d: 52, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'CHAY', desc: 'Châm lửa trong nhà thì báo cháy' },
      { type: 'serial', pattern: 'RO GA \\| van: KHOA', desc: 'Mở bình ga thì phát hiện rò và khoá van' },
      { type: 'pin', gpio: 26, expect: 'toggle', desc: 'Còi kêu ngắt quãng' },
    ],
  }
}

function garden(): IotLabPreset {
  const b = builder('g'), pick = fromTemplate(b, 'vuon')
  b.items.forEach(i => {
    if (i.type === 'crop' || i.type === 'garden-bed') { i.params = { moist: 26 }; i.links = { pumpIn: 'pump1' } }
    if (i.type === 'sprinkler') i.links = { flow: 'pump1' }
  })
  Object.assign(pick('tank-inox'), { links: { pumpOut: 'pump1' }, params: { level: 80, flow: 1 } })
  mount(b, 'soil1', 'soil', [22, 3.4, -3.2], [90, 0, 0]); mount(b, 'rain1', 'rain', [-4, 0, -26]); mount(b, 'pump1', 'pump', [-23, 0, 15.6])
  mount(b, 'board1', 'esp32-devkit', [2, 0, 25]); mount(b, 'relay1', 'relay', [-4, 0, 14]); mount(b, 'bat1', 'bat9v', [6, 0, 25])
  return {
    id: 'model-garden', name: 'Lab 23 · Nông trại tưới tự động 3D', desc: 'Đất khô thì bơm mở, béc phun tới khi đủ ẩm. Trời mưa thì hoãn tưới cho đỡ tốn nước.',
    sketch: `// Lab 23 — Tuoi tu dong theo do am dat, troi mua thi hoan
const int DAT = 34, MUA = 35, BOM = 26;
const int KHO = 35, DU = 60;          // % do am dat
bool tuoi = false;

float mV(int chan) { long t = 0; for (int i = 0; i < 8; i++) t += analogRead(chan); return t / 8.0f * 3100 / 4095; }

void setup() {
  Serial.begin(115200);
  pinMode(BOM, OUTPUT);
  Serial.println("[LAB23] Nong trai san sang");
}

void loop() {
  int am = constrain((3300 - mV(DAT)) / 21, 0, 100);
  bool mua = mV(MUA) < 2800;
  if (am < KHO) tuoi = true;
  if (am >= DU || mua) tuoi = false;
  digitalWrite(BOM, tuoi);
  Serial.printf("dat %d%% | %s | bom: %s\\n", am, mua ? "MUA" : "tanh", tuoi ? "BAT" : "TAT");
  delay(400);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 360, 120], ['soil1', 'soil', 100, 40], ['rain1', 'rain', 100, 220], ['relay1', 'relay', 620, 60], ['pump1', 'pump', 900, 60], ['bat1', 'bat9v', 860, 300],
    ], [
      'soil1.A0 board1.GPIO34', 'soil1.VCC board1.3V3', 'soil1.GND board1.GND3', 'rain1.A0 board1.GPIO35', 'rain1.VCC board1.3V3', 'rain1.GND board1.GND3',
      'relay1.IN board1.GPIO26', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2', 'relay1.COM bat1.VP', 'pump1.+ relay1.NO', 'pump1.− bat1.VM', 'bat1.VM board1.GND2',
    ], { w: 88, d: 66, mat: 'grass' }, b),
    checks: [
      { type: 'serial', pattern: 'bom: BAT', desc: 'Đất khô thì bơm bật' },
      { type: 'serial', pattern: 'dat [6-9]\\d% \\| \\w+ \\| bom: TAT', desc: 'Đủ ẩm thì bơm tắt' },
      { type: 'serial', pattern: 'MUA \\| bom: TAT', desc: 'Trời mưa thì hoãn tưới' },
    ],
  }
}

function park(): IotLabPreset {
  const b = builder('c'), pick = fromTemplate(b, 'congvien')
  b.items.forEach(i => { if (i.type === 'street-light' || i.type === 'garden-light') i.links = { light: 'led1' } })
  pick('person').params = { go: 7 }; pick('person').r = [0, 90, 0]; pick('dog').p = [-14, 0.3, 24.4]
  b.add('pillar', [6, 0, 28.4], { s: [1, 8, 1], mat: 'metal', color: '#4a4f55', name: 'Cột cảm biến' })
  mount(b, 'pir1', 'pir', [6, 6, 27.9], [90, 180, 0]); mount(b, 'ldr1', 'ldr', [6, 8, 28.4])
  mount(b, 'board1', 'esp32-devkit', [14, 0, 28]); mount(b, 'led1', 'led', [19, 0, 28])
  const d = led('led1', 26, 'yellow', 160, 380)
  return {
    id: 'model-park', name: 'Lab 24 · Đèn công viên tiết kiệm điện 3D', desc: 'Trời tối thì đèn sáng mờ, có người đi tới thì sáng hẳn, vắng người lại dịu xuống.',
    sketch: `// Lab 24 — Den cong vien: quang tro biet troi toi, PIR biet co nguoi, PWM chinh do sang
const int LDR = 34, PIR = 19, DEN = 26;
unsigned long nguoiLuc = 0;
int muc = 0;                          // 0..255

void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT);
  analogWrite(DEN, 0);
  Serial.println("[LAB24] Den cong vien");
}

void loop() {
  static unsigned long in = 0;
  bool toi = analogRead(LDR) > 2500;
  if (digitalRead(PIR)) nguoiLuc = millis();
  bool coNguoi = nguoiLuc && millis() - nguoiLuc < 4000;
  int dich = !toi ? 0 : coNguoi ? 255 : 60;
  muc += constrain(dich - muc, -12, 20);       // sang len, diu xuong tu tu
  analogWrite(DEN, muc);
  if (millis() - in > 400) {
    in = millis();
    Serial.printf("%s | %s | den %d%%\\n", toi ? "TOI" : "sang", coNguoi ? "CO NGUOI" : "vang", muc * 100 / 255);
  }
  delay(30);
}
`,
    circuit: circuit([['board1', 'esp32-devkit', 420, 140], ['pir1', 'pir', 660, 60], ['ldr1', 'ldr', 700, 260], ...d.parts], [
      'pir1.OUT board1.GPIO19', 'pir1.VCC board1.3V3', 'pir1.GND board1.GND3', 'ldr1.1 board1.3V3', 'ldr1.2 board1.GPIO34', ...d.wires,
    ], { w: 88, d: 68, mat: 'grass' }, b),
    checks: [
      { type: 'serial', pattern: 'sang \\| [\\w ]+ \\| den 0%', desc: 'Ban ngày đèn tắt' },
      { type: 'serial', pattern: 'TOI \\| CO NGUOI \\| den 100%', desc: 'Tối và có người thì sáng hết' },
      { type: 'serial', pattern: 'TOI \\| vang \\| den 23%', desc: 'Tối mà vắng người thì sáng mờ' },
    ],
  }
}

function bin(): IotLabPreset {
  const b = builder('r')
  b.add('grass', [0, 0, -11], { s: [46, 0.4, 14] }); b.add('sheet', [0, 0, 6], { s: [46, 0.4, 20], mat: 'paving', color: '#cfc6b4', name: 'Vỉa hè' })
  b.add('trash-bin', [0, 0.4, -1], { s: [9, 13, 9], links: { drive: 'servo1' } })
  b.add('bench', [-14, 0.4, -2], { s: [12, 6.4, 4.6] }); b.add('tree', [15, 0.4, -11], { s: [13, 21, 13] }); b.add('street-light', [-21, 0.4, -7], { s: [6, 24, 2] })
  b.add('hedge', [-6, 0.4, -16], { s: [28, 4.4, 3] }); [-4, 3, 8].forEach((x, i) => b.add('flower', [x, 0.4, -11 - i % 2], { s: [4.4, 4.6, 4.4] }))
  b.add('person', [12, 0.4, 13], { s: [4.6, 14, 3.4], yaw: 200 })
  mount(b, 'us1', 'ultrasonic', [0, 8.4, 3.6], [90, 0, 0]); mount(b, 'servo1', 'servo', [0, 10, -5.8], [90, 180, 0])
  mount(b, 'board1', 'esp32-devkit', [8.4, 0.4, -3], [0, 90, 0]); mount(b, 'led1', 'led', [2.6, 11, 3.2], [90, 0, 0])
  const d = led('led1', 27, 'green', 140, 360)
  return {
    id: 'model-bin', name: 'Lab 25 · Thùng rác thông minh 3D', desc: 'Kéo người tới gần, nắp thùng tự mở; đi khỏi vài giây thì nắp hạ xuống.',
    sketch: `// Lab 25 — Thung rac tu mo nap: sieu am nhin phia truoc, servo nang nap
const int TRIG = 5, ECHO = 18, SERVO = 13, LED_XANH = 27;
unsigned long thayLuc = 0;
bool mo = false;
int luotMo = 0;

${SERVO}
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT); pinMode(LED_XANH, OUTPUT);
  servoSetup(SERVO); servoGoc(SERVO, 0);
  Serial.println("[LAB25] Thung rac san sang");
}

void loop() {
  float cm = docKhoangCach(TRIG, ECHO);
  if (cm < 10) { if (!mo) luotMo++; mo = true; thayLuc = millis(); }
  else if (mo && millis() - thayLuc > 2500) mo = false;
  servoGoc(SERVO, mo ? 90 : 0); digitalWrite(LED_XANH, mo);
  Serial.printf("cach %.1f cm | nap: %s | da mo %d luot\\n", cm, mo ? "MO" : "DONG", luotMo);
  delay(200);
}
`,
    circuit: circuit([['board1', 'esp32-devkit', 420, 120], ['us1', 'ultrasonic', 660, 60], ['servo1', 'servo', 120, 80], ...d.parts], [
      'us1.TRIG board1.GPIO5', 'us1.ECHO board1.GPIO18', 'us1.VCC board1.3V3', 'us1.GND board1.GND3', 'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2', ...d.wires,
    ], { w: 48, d: 36, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'nap: MO', desc: 'Có người tới gần thì nắp mở' },
      { type: 'serial', pattern: 'nap: DONG \\| da mo [1-9]', desc: 'Người đi rồi thì nắp đóng lại' },
    ],
  }
}

function traffic(): IotLabPreset {
  const b = builder('n'), pick = fromTemplate(b, 'ngatu')
  ;[0, 1, 2, 3].forEach(i => { const a = i % 2 ? 'b' : 'a'; pick('traffic-light', i).links = { red: `${a}do`, yellow: `${a}vang`, green: `${a}xanh` } })
  b.items.forEach(i => { if (/^(car|truck|motorbike)$/.test(i.type)) i.params = { go: i.type === 'truck' ? 9 : i.type === 'motorbike' ? 14 : 12 } })
  mount(b, 'board1', 'esp32-devkit', [-38, 0, 12]); mount(b, 'btn1', 'button', [10.4, 0, 16])
  ;['ado', 'avang', 'axanh', 'bdo', 'bvang', 'bxanh'].forEach((id, i) => mount(b, id, 'led', [-41 + (i % 3) * 1.6, 0, 18 + Math.floor(i / 3) * 2]))
  const L = ([['ado', 13, 'red'], ['avang', 14, 'yellow'], ['axanh', 27, 'green'], ['bdo', 26, 'red'], ['bvang', 25, 'yellow'], ['bxanh', 33, 'green']] as const).map(([id, g, c], i) => led(id, g, c, 40 + (i % 3) * 110, 60 + Math.floor(i / 3) * 180))
  return {
    id: 'model-traffic', name: 'Lab 26 · Ngã tư đèn tín hiệu 3D', desc: 'Xe tự chạy và dừng khi đèn đỏ. Người đi bộ bấm nút để được qua đường sớm hơn.',
    sketch: `// Lab 26 — Nga tu: hai huong A (doc) va B (ngang), nut xin qua duong
const int A_DO = 13, A_VANG = 14, A_XANH = 27, B_DO = 26, B_VANG = 25, B_XANH = 33, NUT = 32;
// pha 0: A xanh | 1: A vang | 2: do ca hai | 3: B xanh | 4: B vang | 5: do ca hai
const unsigned long DAI[6] = {7000, 1500, 1200, 7000, 1500, 1200};
int pha = 0;
unsigned long tu = 0;
bool xin = false;

void den() {
  digitalWrite(A_XANH, pha == 0); digitalWrite(A_VANG, pha == 1); digitalWrite(A_DO, pha >= 2);
  digitalWrite(B_XANH, pha == 3); digitalWrite(B_VANG, pha == 4); digitalWrite(B_DO, pha < 3 || pha == 5);
}

void setup() {
  Serial.begin(115200);
  for (int p : {A_DO, A_VANG, A_XANH, B_DO, B_VANG, B_XANH}) pinMode(p, OUTPUT);
  pinMode(NUT, INPUT_PULLUP);
  den(); tu = millis();
  Serial.println("[LAB26] Nga tu hoat dong");
}

void loop() {
  static unsigned long in = 0;
  if (digitalRead(NUT) == LOW && !xin) { xin = true; Serial.println("Nguoi di bo xin qua duong"); }
  unsigned long qua = millis() - tu, dai = DAI[pha];
  if (xin && pha == 0 && dai > 3000) dai = 3000;        // rut ngan den xanh cua xe
  if (qua >= dai) {
    if (pha == 2) xin = false;
    pha = (pha + 1) % 6; tu = millis(); den();
  } else if (millis() - in > 500) {
    in = millis();
    Serial.printf("A:%s B:%s con %lu s\\n", pha == 0 ? "XANH" : pha == 1 ? "VANG" : "DO", pha == 3 ? "XANH" : pha == 4 ? "VANG" : "DO", (dai - qua) / 1000 + 1);
  }
  delay(20);
}
`,
    circuit: circuit([['board1', 'esp32-devkit', 460, 120], ['btn1', 'button', 760, 160], ...L.flatMap(x => x.parts)], ['btn1.1 board1.GPIO32', 'btn1.2 board1.GND3', ...L.flatMap(x => x.wires)], { w: 86, d: 86, mat: 'paving' }, b),
    checks: [
      { type: 'serial', pattern: 'A:XANH B:DO', desc: 'Hướng A xanh thì hướng B đỏ' },
      { type: 'serial', pattern: 'A:DO B:XANH', desc: 'Đổi lượt cho hướng B' },
      { type: 'serial', pattern: 'xin qua duong', desc: 'Nút của người đi bộ được nhận' },
    ],
  }
}

function guard(): IotLabPreset {
  const b = builder('s')
  houseItems(b, { lamp: 'led2' })
  Object.assign(b.items.find(i => i.type === 'person')!, { p: [24, 0.05, 19], color: '#2b2f36', name: 'Kẻ lạ' })
  b.add('siren', [-10, 9.4, 11], { s: [2.4, 2.8, 2.4], r: [90, 0, 0], links: { light: 'buz1' } })
  b.add('camera', [12, 9.6, 11.4], { s: [2.4, 2.8, 4.6], links: { drive: 'servo1' } })
  mount(b, 'pir1', 'pir', [6.5, 10.4, 11], [90, 0, 0]); mount(b, 'servo1', 'servo', [9, 9.6, 11], [90, 0, 0]); mount(b, 'buz1', 'buzzer', [-7.6, 10, 11], [90, 0, 0])
  mount(b, 'btn1', 'button', [-3.8, 5.6, 11], [90, 0, 0]); mount(b, 'led1', 'led', [-3.8, 7.4, 11], [90, 0, 0]); mount(b, 'led2', 'led', [26, 0.05, -4]); mount(b, 'board1', 'esp32-devkit', [26, 0.05, 2])
  const d = led('led1', 27, 'red', 100, 400), l = led('led2', 32, 'white', 230, 400)
  return {
    id: 'model-guard', name: 'Lab 27 · Chống trộm 3D', desc: 'Bấm nút cạnh cửa để bật canh gác. Có người lảng vảng thì hú còi, bật đèn, camera khoá hướng.',
    sketch: `// Lab 27 — Chong trom: nut bat/tat canh gac, PIR phat hien, coi + den + camera
const int PIR = 19, SERVO = 13, COI = 26, LED_DO = 27, DEN = 32, NUT = 14;
bool gac = false, bao = false;
unsigned long baoLuc = 0;

${SERVO.split('float docKhoang')[0]}
void setup() {
  Serial.begin(115200);
  pinMode(PIR, INPUT); pinMode(COI, OUTPUT); pinMode(LED_DO, OUTPUT); pinMode(DEN, OUTPUT); pinMode(NUT, INPUT_PULLUP);
  servoSetup(SERVO); servoGoc(SERVO, 90);
  Serial.println("[LAB27] He thong chong trom");
}

void loop() {
  static bool nutCu = HIGH; static unsigned long in = 0;
  bool nut = digitalRead(NUT);
  if (nutCu == HIGH && nut == LOW) { gac = !gac; bao = false; Serial.println(gac ? "BAT canh gac" : "TAT canh gac"); }
  nutCu = nut;
  if (gac && digitalRead(PIR)) { if (!bao) Serial.println("PHAT HIEN DOT NHAP"); bao = true; baoLuc = millis(); }
  if (bao && millis() - baoLuc > 6000) { bao = false; Serial.println("Het bao dong"); }

  digitalWrite(DEN, bao);
  if (bao) ${COI('COI')}
  else digitalWrite(COI, LOW);
  digitalWrite(LED_DO, bao ? HIGH : gac && (millis() / 700) % 2);
  // binh thuong camera quet qua lai, co dong thi khoa huong ra cong
  servoGoc(SERVO, bao ? 60 : gac ? 90 + 60 * sin(millis() / 1500.0) : 90);
  if (millis() - in > 800) { in = millis(); Serial.printf("canh gac:%s bao dong:%s\\n", gac ? "BAT" : "TAT", bao ? "CO" : "khong"); }
  delay(40);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 420, 140], ['pir1', 'pir', 660, 60], ['servo1', 'servo', 100, 40], ['buz1', 'buzzer', 100, 220], ['btn1', 'button', 240, 220], ...d.parts, ...l.parts,
    ], [
      'pir1.OUT board1.GPIO19', 'pir1.VCC board1.3V3', 'pir1.GND board1.GND3', 'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2',
      'buz1.+ board1.GPIO26', 'buz1.− board1.GND2', 'btn1.1 board1.GPIO14', 'btn1.2 board1.GND2', ...d.wires, ...l.wires,
    ], { w: 70, d: 52, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'BAT canh gac', desc: 'Bấm nút để bật canh gác' },
      { type: 'serial', pattern: 'PHAT HIEN DOT NHAP', desc: 'Kéo kẻ lạ ngang cửa thì báo động' },
      { type: 'serial', pattern: 'Het bao dong', desc: 'Yên tĩnh trở lại thì tắt còi' },
    ],
  }
}

function bedroom(): IotLabPreset {
  const b = builder('k'), pick = fromTemplate(b, 'phongngu')
  pick('stand-fan').links = { spin: 'motor1' }; pick('aircon').links = { light: 'relay1' }; Object.assign(pick('curtain'), { links: { drive: 'servo1' }, params: { a0: 0, a1: 90 } })
  b.items.forEach(i => { if (/^(ceiling|desk)-lamp$/.test(i.type)) i.links = { light: 'led1' } })
  mount(b, 'ntc1', 'lm35', [4, 7, -15.2], [90, 0, 0]); mount(b, 'ldr1', 'ldr', [21.4, 0, -12]); mount(b, 'servo1', 'servo', [16.4, 14.6, -15.2], [90, 0, 0])
  mount(b, 'motor1', 'dc-motor', [17, 0.8, 13]); mount(b, 'relay1', 'relay', [-14, 0.8, 13], [0, 90, 0]); mount(b, 'board1', 'esp32-devkit', [-6, 0.8, 13.4], [0, 90, 0]); mount(b, 'led1', 'led', [0, 0.8, 14])
  const d = led('led1', 27, 'yellow', 120, 380)
  return {
    id: 'model-bedroom', name: 'Lab 28 · Phòng ngủ tiện nghi 3D', desc: 'Nóng thì quạt quay nhanh dần, nóng quá thì bật máy lạnh. Tối thì kéo rèm và bật đèn.',
    sketch: `// Lab 28 — Phong ngu: LM35 chinh toc do quat va may lanh, quang tro dieu khien rem va den
const int NHIET = 34, LDR = 35, IN1 = 25, IN2 = 33, EN = 32, MAY_LANH = 26, DEN = 27, SERVO = 13;
bool lanh = false;

${SERVO.split('float docKhoang')[0]}
float mV(int chan) { long t = 0; for (int i = 0; i < 16; i++) t += analogRead(chan); return t / 16.0f * 3100 / 4095; }

void setup() {
  Serial.begin(115200);
  pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT); pinMode(MAY_LANH, OUTPUT); pinMode(DEN, OUTPUT);
  digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);
  servoSetup(SERVO);
  Serial.println("[LAB28] Phong ngu san sang");
}

void loop() {
  float t = mV(NHIET) / 10;                        // LM35: 10 mV moi do C
  int quat = t < 26 ? 0 : constrain(map(t * 10, 260, 340, 35, 100), 0, 100);
  lanh = lanh ? t > 29.5 : t > 32;
  bool toi = analogRead(LDR) > 2500;
  analogWrite(EN, quat * 255 / 100);
  digitalWrite(MAY_LANH, lanh); digitalWrite(DEN, toi);
  servoGoc(SERVO, toi ? 0 : 90);                   // 90 do: vach rem mo
  Serial.printf("%.1f C | quat %d%% | may lanh %s | rem %s\\n", t, quat, lanh ? "BAT" : "tat", toi ? "KEO" : "MO");
  delay(400);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 420, 140], ['ntc1', 'lm35', 680, 60], ['ldr1', 'ldr', 780, 60], ['servo1', 'servo', 100, 40], ['motor1', 'dc-motor', 100, 220], ['relay1', 'relay', 680, 240], ...d.parts,
    ], [
      'ntc1.OUT board1.GPIO34', 'ntc1.VCC board1.VIN', 'ntc1.GND board1.GND3', 'ldr1.1 board1.3V3', 'ldr1.2 board1.GPIO35', 'servo1.SIG board1.GPIO13', 'servo1.VCC board1.VIN', 'servo1.GND board1.GND2',
      'motor1.IN1 board1.GPIO25', 'motor1.IN2 board1.GPIO33', 'motor1.EN board1.GPIO32', 'relay1.IN board1.GPIO26', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2', ...d.wires,
    ], { w: 46, d: 38, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'quat [3-6]\\d%', desc: 'Nhiệt độ thường thì quạt quay chậm' },
      { type: 'serial', pattern: 'quat 100% \\| may lanh BAT', desc: 'Nóng quá thì bật máy lạnh' },
      { type: 'serial', pattern: 'rem KEO', desc: 'Trời tối thì kéo rèm' },
    ],
  }
}

function belt(): IotLabPreset {
  const b = builder('d')
  b.add('sheet', [0, 0, 0], { s: [62, 0.3, 34], mat: 'concrete', color: '#b9bcc0', name: 'Sàn xưởng' })
  b.add('conveyor', [-3, 0.3, -3], { s: [42, 7, 8], links: { spin: 'motor1' }, params: { feed: 1 } })
  ;[-20, -10, 0].forEach((x, i) => b.add('parcel', [x, 7.3, -3], { s: [4.6, 3.6, 4.6], color: ['#c49a62', '#b58a52', '#d1ab74'][i] }))
  b.add('block', [24, 0.3, -3], { s: [13, 1, 12], mat: 'wood', color: '#b98a5a', name: 'Pallet nhận hàng' })
  b.add('bar', [7, 0.3, 2.2], { s: [2, 10.5, 0.8], mat: 'metal', color: '#5b626e', name: 'Trụ cảm biến' })
  b.add('cabinet', [-24, 0.3, -13], { s: [10, 13, 4], mat: 'metal', color: '#4f5d6b' }); b.add('person', [-19, 0.3, 9], { color: '#d98a2b', yaw: 160 }); b.add('cone', [19, 0.3, 8]); b.add('cone', [28, 0.3, 8])
  b.add('block', [-6, 0.3, 11], { s: [12, 3, 5], mat: 'metal', color: '#3d434e', name: 'Bàn điều khiển' })
  mount(b, 'ir1', 'ir-obstacle', [7, 9.2, 1.8], [-90, 0, 0], { range: 5 }); mount(b, 'motor1', 'dc-motor', [-22, 1.6, 2.6]); mount(b, 'lcd1', 'lcd1602', [-6, 3.3, 11], [35, 0, 0])
  mount(b, 'board1', 'esp32-devkit', [8, 0.3, 11], [0, 90, 0]); mount(b, 'buz1', 'buzzer', [2, 0.3, 11])
  return {
    id: 'model-belt', name: 'Lab 29 · Băng chuyền đếm hàng 3D', desc: 'Băng chở kiện hàng qua mắt đếm, LCD hiện số. Đủ năm kiện thì dừng băng để đóng thùng.',
    sketch: `// Lab 29 — Bang chuyen: IR dem kien hang, LCD hien so, du 5 kien thi dung bang
#include <Wire.h>
const int MAT = 19, IN1 = 25, IN2 = 26, EN = 27, COI = 32, MOI_THUNG = 5;
int kien = 0, thung = 0;

const uint8_t LCD = 0x27, BL = 0x08, E = 0x04, RS = 0x01;
void lcdGui(uint8_t b) {
  Wire.beginTransmission(LCD); Wire.write(b | BL | E); Wire.endTransmission();
  Wire.beginTransmission(LCD); Wire.write(b | BL); Wire.endTransmission();
  delayMicroseconds(60);
}
void lcdByte(uint8_t v, bool rs) { lcdGui((v & 0xf0) | (rs ? RS : 0)); lcdGui(((v << 4) & 0xf0) | (rs ? RS : 0)); }
void lcdLenh(uint8_t c) { lcdByte(c, false); delay(2); }
void lcdDong(int d, const char *s) { lcdLenh(0x80 | (d ? 0x40 : 0)); while (*s) lcdByte(*s++, true); }

void bang(bool chay) { digitalWrite(IN1, chay); digitalWrite(IN2, LOW); analogWrite(EN, chay ? 230 : 0); }
void hien(const char *tt) {
  char s[17];
  snprintf(s, sizeof s, "Kien %d/%d  T:%-3d", kien, MOI_THUNG, thung); lcdDong(0, s);
  snprintf(s, sizeof s, "%-16s", tt); lcdDong(1, s);
}

void setup() {
  Serial.begin(115200);
  pinMode(MAT, INPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT); pinMode(COI, OUTPUT);
  Wire.begin(21, 22); delay(50);
  for (uint8_t c : {0x33, 0x32, 0x28, 0x0c, 0x06, 0x01}) lcdLenh(c);
  hien("Dang chay"); bang(true);
  Serial.println("[LAB29] Bang chuyen chay");
}

void loop() {
  static bool cu = false;
  bool co = digitalRead(MAT) == HIGH;
  if (co && !cu) {
    kien++;
    Serial.printf("Kien thu %d (thung %d)\\n", kien, thung);
    if (kien >= MOI_THUNG) {
      thung++; bang(false); hien("Du thung - dung");
      Serial.printf("DU THUNG %d - dung bang\\n", thung);
      for (int i = 0; i < 3; i++) { digitalWrite(COI, HIGH); delay(150); digitalWrite(COI, LOW); delay(150); }
      delay(2000); kien = 0; bang(true);
      Serial.println("Chay tiep");
    }
    hien("Dang chay");
  }
  cu = co;
  delay(20);
}
`,
    circuit: circuit([['board1', 'esp32-devkit', 360, 80], ['ir1', 'ir-obstacle', 620, 40], ['motor1', 'dc-motor', 100, 60], ['lcd1', 'lcd1602', 620, 240], ['buz1', 'buzzer', 120, 240]], [
      'ir1.OUT board1.GPIO19', 'ir1.VCC board1.3V3', 'ir1.GND board1.GND3', 'motor1.IN1 board1.GPIO25', 'motor1.IN2 board1.GPIO26', 'motor1.EN board1.GPIO27',
      'lcd1.SDA board1.GPIO21', 'lcd1.SCL board1.GPIO22', 'lcd1.VCC board1.VIN', 'lcd1.GND board1.GND3', 'buz1.+ board1.GPIO32', 'buz1.− board1.GND2',
    ], { w: 66, d: 38, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'Kien thu 3', desc: 'Đếm được kiện hàng đi qua' },
      { type: 'serial', pattern: 'DU THUNG 1', desc: 'Đủ năm kiện thì dừng băng' },
      { type: 'serial', pattern: 'Chay tiep', desc: 'Đóng thùng xong thì chạy tiếp' },
    ],
  }
}

function flood(): IotLabPreset {
  const b = builder('l')
  b.add('pond', [0, 0, -8], { s: [40, 9, 24], params: { level: 40, flow: 5 }, links: { pumpOut: 'pump1' }, name: 'Hồ chứa' })
  b.add('bar', [0, 0, -21.4], { s: [1.4, 17, 1.4], mat: 'metal', color: '#5b626e', name: 'Cột đo' }); b.add('bar', [0, 16, -15], { s: [1.2, 1, 13], mat: 'metal', color: '#5b626e', name: 'Tay đo' })
  b.add('road', [0, 0, 11], { s: [9, 0.3, 66], yaw: 90 }); b.add('block', [-20, 0, 20], { s: [12, 8, 9], mat: 'plaster', color: '#f4ead8', name: 'Nhà dân' }); b.add('roof-gable', [-20, 8, 20], { s: [15, 5, 12] }); b.add('door', [-20, 0, 24.6], { s: [3, 5, 0.4] })
  b.add('block', [4, 0, 21], { s: [11, 7, 8], mat: 'plaster', color: '#dfe6e0', name: 'Nhà dân' }); b.add('roof-hip', [4, 7, 21], { s: [14, 5, 11], color: '#5d6f78' }); b.add('door', [4, 0, 25.1], { s: [3, 4.6, 0.4] })
  b.add('tree', [-29, 0, -4], { s: [10, 16, 10] }); b.add('tree', [28, 0, -16], { s: [11, 18, 11] }); b.add('tree', [17, 0, 22], { s: [8, 13, 8] }); b.add('palm', [28, 0, 3], { s: [10, 17, 10] }); b.add('rock', [23, 0, -2], { s: [5, 3.4, 4] })
  b.add('person', [-6, 0, 18], { yaw: 180 }); b.add('siren', [23, 7, 20], { links: { light: 'buz1' } }); b.add('pillar', [23, 0, 20], { s: [1.4, 7, 1.4], mat: 'metal', color: '#5b626e', name: 'Cột còi' })
  mount(b, 'us1', 'ultrasonic', [0, 16, -9.6], [180, 0, 0]); mount(b, 'pump1', 'pump', [-22.6, 0, 3]); mount(b, 'board1', 'esp32-devkit', [25, 0, 11.4]); mount(b, 'relay1', 'relay', [29.4, 0, 11.4]); mount(b, 'bat1', 'bat9v', [29.4, 0, 18]); mount(b, 'buz1', 'buzzer', [23, 3, 20.7], [90, 0, 0])
  mount(b, 'led1', 'led', [21.4, 0, 16]); mount(b, 'led2', 'led', [21.4, 0, 14])
  const d = led('led1', 27, 'red', 100, 380), l = led('led2', 14, 'green', 230, 380)
  return {
    id: 'model-flood', name: 'Lab 30 · Cảnh báo lũ hồ chứa 3D', desc: 'Kéo thanh Mưa lên, nước hồ dâng thật. Tới mức nguy hiểm thì hú còi và bơm xả.',
    sketch: `// Lab 30 — Canh bao lu: sieu am do mat nuoc ho, coi bao dan, bom xa khi qua muc
const int TRIG = 5, ECHO = 18, BOM = 26, COI = 25, LED_DO = 27, LED_XANH = 14;
const float CAO_DAY = 13.1, CAO_BO = 5.95;     // cam bien -> day ho, cam bien -> mep bo (cm)
bool xa = false;

${SERVO.slice(SERVO.indexOf('float docKhoang'))}
void setup() {
  Serial.begin(115200);
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);
  for (int p : {BOM, COI, LED_DO, LED_XANH}) pinMode(p, OUTPUT);
  Serial.println("[LAB30] Tram do ho chua");
}

void loop() {
  static unsigned long lanDo = 0; static int muc = 0, truoc = -1;
  if (millis() - lanDo > 400) {
    lanDo = millis();
    muc = constrain((CAO_DAY - docKhoangCach(TRIG, ECHO)) * 100 / (CAO_DAY - CAO_BO), 0, 100);
    if (muc >= 80) xa = true; else if (muc <= 55) xa = false;
    digitalWrite(BOM, xa); digitalWrite(LED_DO, muc >= 80); digitalWrite(LED_XANH, muc < 70);
    Serial.printf("ho %d%% %s | %s | bom xa: %s\\n", muc, truoc < 0 || muc == truoc ? "=" : muc > truoc ? "dang len" : "dang rut", muc >= 80 ? "NGUY HIEM" : muc >= 70 ? "canh bao" : "binh thuong", xa ? "BAT" : "TAT");
    truoc = muc;
  }
  if (muc >= 80) ${COI('COI')}
  else digitalWrite(COI, LOW);
  delay(20);
}
`,
    circuit: circuit([
      ['board1', 'esp32-devkit', 360, 120], ['us1', 'ultrasonic', 100, 40], ['relay1', 'relay', 620, 60], ['pump1', 'pump', 900, 60], ['bat1', 'bat9v', 860, 300], ['buz1', 'buzzer', 120, 220], ...d.parts, ...l.parts,
    ], [
      'us1.TRIG board1.GPIO5', 'us1.ECHO board1.GPIO18', 'us1.VCC board1.3V3', 'us1.GND board1.GND3', 'relay1.IN board1.GPIO26', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2',
      'relay1.COM bat1.VP', 'pump1.+ relay1.NO', 'pump1.− bat1.VM', 'bat1.VM board1.GND2', 'buz1.+ board1.GPIO25', 'buz1.− board1.GND2', ...d.wires, ...l.wires,
    ], { w: 68, d: 54, mat: 'grass' }, b),
    checks: [
      { type: 'serial', pattern: 'dang len', desc: 'Mưa làm nước hồ dâng' },
      { type: 'serial', pattern: 'NGUY HIEM \\| bom xa: BAT', desc: 'Quá mức thì hú còi và bơm xả' },
      { type: 'serial', pattern: 'dang rut[^\\n]*bom xa: TAT|bom xa: BAT[\\s\\S]*bom xa: TAT', desc: 'Nước rút thì ngừng bơm' },
    ],
  }
}

function sprinkle(): IotLabPreset {
  const b = builder('w')
  b.add('sheet', [0, 0, 0], { s: [48, 0.5, 34], mat: 'concrete', color: '#b7b6b0', name: 'Sàn kho' })
  b.add('wall-brick', [0, 0.5, -16], { s: [48, 17, 1] }); b.add('wall-brick', [-23.5, 0.5, 0], { s: [31, 17, 1], yaw: 90 })
  ;[[-14, -11], [-8.6, -11.4], [13, -11]].forEach(([x, z], i) => b.add('parcel', [x, 0.5, z], { s: [5.4, 4.6, 5.2], yaw: i * 9 })); b.add('parcel', [-11.4, 5.1, -11.2], { s: [5, 4, 5], yaw: 12 })
  b.add('cabinet', [15, 0.5, -13], { s: [11, 12, 4] }).p = [17, 0.5, -13.2]
  b.add('fire', [0, 0.5, -6], { s: [6, 8.5, 6], params: { lit: 0 }, name: 'Đám cháy (bấm để châm)' })
  ;[-9, 9].forEach(x => b.add('sprinkler', [x, 0.5, -3], { s: [1.8, 9, 1.8], links: { flow: 'pump1' } }))
  b.add('tank-round', [18, 0.5, 9], { s: [10, 13, 10], params: { level: 90, flow: 2 }, links: { pumpOut: 'pump1' } }); b.add('pipe', [13, 0.6, -3], { s: [1, 22, 1], r: [0, 0, 90], name: 'Ống dẫn' })
  b.add('person', [-14, 0.5, 11], { color: '#c96f2c', yaw: 150 }); b.add('siren', [-10, 11, -15.4], { s: [2.4, 2.8, 2.4], r: [90, 0, 0], links: { light: 'buz1' } }); b.add('label', [6, 13, -15.4], { s: [15, 3.4, 0.4], color: '#f4efe4', params: { text: 'KHO HÀNG' } })
  mount(b, 'fl1', 'flame', [0, 8, -15.4], [90, 0, 0]); mount(b, 'pump1', 'pump', [10.6, 0.5, 9]); mount(b, 'buz1', 'buzzer', [-7.4, 11.4, -15.4], [90, 0, 0])
  mount(b, 'board1', 'esp32-devkit', [-3, 0.5, 12], [0, 90, 0]); mount(b, 'relay1', 'relay', [4, 0.5, 12], [0, 90, 0]); mount(b, 'bat1', 'bat9v', [10, 0.5, 14])
  return {
    id: 'model-sprinkler', name: 'Lab 31 · Chữa cháy tự động 3D', desc: 'Bấm châm lửa trong kho: mắt lửa phát hiện, bơm phun nước dập tắt, khói bốc hơi rồi tan.',
    sketch: `// Lab 31 — Chua chay tu dong: mat hong ngoai thay lua, bom phun cho toi khi tat han
const int LUA = 34, BOM = 26, COI = 25;
bool phun = false;
unsigned long conLuaLuc = 0;
int soLan = 0;

void setup() {
  Serial.begin(115200);
  pinMode(BOM, OUTPUT); pinMode(COI, OUTPUT);
  delay(1500);                      // cho cam bien on dinh
  Serial.println("[LAB31] Kho hang duoc bao ve");
}

void loop() {
  static unsigned long in = 0;
  int lua = constrain((analogRead(LUA) * 3100L / 4095 - 200) / 26, 0, 100);   // % cuong do lua
  if (lua > 30) {
    if (!phun) { soLan++; Serial.printf("CO CHAY lan %d - mo bom\\n", soLan); }
    phun = true; conLuaLuc = millis();
  } else if (lua > 3 && phun) conLuaLuc = millis();
  else if (phun && millis() - conLuaLuc > 2000) { phun = false; Serial.println("DA DAP TAT - khoa bom"); }
  digitalWrite(BOM, phun);
  if (phun) ${COI('COI')}
  else digitalWrite(COI, LOW);
  if (millis() - in > 400) { in = millis(); Serial.printf("lua %d%% | bom: %s\\n", lua, phun ? "PHUN" : "tat"); }
  delay(30);
}
`,
    circuit: circuit([['board1', 'esp32-devkit', 360, 120], ['fl1', 'flame', 100, 60], ['relay1', 'relay', 620, 60], ['pump1', 'pump', 900, 60], ['bat1', 'bat9v', 860, 300], ['buz1', 'buzzer', 120, 240]], [
      'fl1.A0 board1.GPIO34', 'fl1.VCC board1.3V3', 'fl1.GND board1.GND3', 'relay1.IN board1.GPIO26', 'relay1.VCC board1.VIN', 'relay1.GND board1.GND2',
      'relay1.COM bat1.VP', 'pump1.+ relay1.NO', 'pump1.− bat1.VM', 'bat1.VM board1.GND2', 'buz1.+ board1.GPIO25', 'buz1.− board1.GND2',
    ], { w: 52, d: 38, mat: 'fomex' }, b),
    checks: [
      { type: 'serial', pattern: 'CO CHAY lan 1', desc: 'Châm lửa thì phát hiện ngay' },
      { type: 'serial', pattern: 'bom: PHUN', desc: 'Bơm phun nước vào đám cháy' },
      { type: 'serial', pattern: 'DA DAP TAT', desc: 'Lửa tắt hẳn thì khoá bơm' },
    ],
  }
}

export const SCENARIOS: IotLabPreset[] = [fire(), garden(), park(), bin(), traffic(), guard(), bedroom(), belt(), flood(), sprinkle()]
