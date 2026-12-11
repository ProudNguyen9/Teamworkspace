// Bài lab mẫu: sketch + circuit đi kèm — nạp thẳng vào workspace.
export interface IotLabPreset { id: string; name: string; desc: string; sketch: string; circuit: string }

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
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"red"}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"}
]}`,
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
{"id":"btn1","type":"button","x":620,"y":560,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"led1","pin":"A"},"color":"#00a57d"},
{"id":"w2","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w3","a":{"part":"btn1","pin":"1"},"b":{"part":"board1","pin":"GPIO23"},"color":"#f5a524"},
{"id":"w4","a":{"part":"btn1","pin":"2"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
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
{"id":"led1","type":"led","x":460,"y":540,"props":{"color":"red"}}
],"wires":[
{"id":"w1","a":{"part":"pir1","pin":"OUT"},"b":{"part":"board1","pin":"GPIO19"},"color":"#f5a524"},
{"id":"w2","a":{"part":"pir1","pin":"GND"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"},
{"id":"w3","a":{"part":"pir1","pin":"VCC"},"b":{"part":"board1","pin":"VIN"},"color":"#e5484d"},
{"id":"w4","a":{"part":"buz1","pin":"+"},"b":{"part":"board1","pin":"GPIO22"},"color":"#5d9cec"},
{"id":"w5","a":{"part":"buz1","pin":"−"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w6","a":{"part":"led1","pin":"A"},"b":{"part":"board1","pin":"GPIO2"},"color":"#e5484d"},
{"id":"w7","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}`,
  },
]
