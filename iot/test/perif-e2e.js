// perif-e2e.js — E2E test cho iotlab-periph QEMU patch.
// Kết nối serial TCP (5555) + pin socket (4321) của container dntu/iot-sim:dev
// đang chạy firmware periftest, gửi command theo kịch bản, assert kết quả.
//
// Usage: node perif-e2e.js [--host 127.0.0.1]
// Exit 0 = PASS tất cả check.

const net = require('net');

const HOST = process.argv.includes('--host')
  ? process.argv[process.argv.indexOf('--host') + 1] : '127.0.0.1';
const SER = 5555, PIN = 4321;

const serialLines = [];
const pinLines = [];
const senders = [];
let ready = false;

function log(tag, l) { process.stdout.write(`${tag} ${l}`); }

const ser = net.connect(SER, HOST, () => log('>>', 'serial connected\n'));
let sbuf = '';
ser.on('data', (d) => {
  sbuf += d.toString('latin1');
  let i;
  while ((i = sbuf.indexOf('\n')) >= 0) {
    const line = sbuf.slice(0, i + 1); sbuf = sbuf.slice(i + 1);
    serialLines.push(line.trim());
    if (line.includes('[T:')) log('SER', line);
    if (line.includes('[T:ready]')) ready = true;
  }
});
ser.on('error', (e) => { console.error('serial error', e.message); });

const pin = net.connect(PIN, HOST, () => log('>>', 'pin socket connected\n'));
let pbuf = '';
pin.on('data', (d) => {
  pbuf += d.toString('latin1');
  let i;
  while ((i = pbuf.indexOf('\n')) >= 0) {
    const line = pbuf.slice(0, i + 1); pbuf = pbuf.slice(i + 1);
    pinLines.push(line.trim());
    log('PIN', line);
  }
});
pin.on('error', (e) => { console.error('pin error', e.message); });

function sendPin(l) { log('TX ', l + '\n'); pin.write(l + '\n'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const checks = [];
function expect(name, re, src) { checks.push({ name, re, src }); }

// --- expectations ---
// Serial (firmware-side)
expect('boot line',          /^\[T:boot\] periftest up/, 'ser');
expect('isr armed',          /^\[T:isr\] armed/, 'ser');
expect('i2c ack ssd1306',    /^\[T:i2c\] ack at 0x3C/, 'ser');
expect('i2c ack pcflcd',     /^\[T:i2c\] ack at 0x27/, 'ser');
expect('i2c ack regfile',    /^\[T:i2c\] ack at 0x68/, 'ser');
expect('i2c regfile read',   /^\[T:i2c\] regfile\[0x10\]=0x5A/, 'ser');
expect('max7219 writes',     /^\[T:spi\] max7219 wrote 5 regs/, 'ser');
expect('rc522 version 0x92', /^\[T:spi\] rc522 version=0x92/, 'ser');
expect('ready marker',       /^\[T:ready\]/, 'ser');
expect('isr fired >=2',      /^\[T:isr\] count=[2-9]/, 'ser');
expect('adc after inject',   /^\[T:adc\] raw=(1[0-9]{3}|2[0-3][0-9]{2})\b/, 'ser');
expect('dht parsed',         /^\[T:dht\] ok hum=60\.2 tem=23\.5/, 'ser');
// Pin socket (emulator-side events)
expect('pwm event',          /^pwm \d+ \d+ [1-9]\d*/, 'pin');
expect('in echo 4 1',        /^in 4 1/, 'pin');
expect('in echo 4 0',        /^in 4 0/, 'pin');
expect('dht echo',           /^dht 27 235 602/, 'pin');
expect('ssd1306 disp frame', /^disp 0 [0-9a-f]{100,}/, 'pin');
expect('i2cset echo',        /^i2cset 68 10 a5/, 'pin');
expect('rfid echo',          /^rfid uid 01020304/, 'pin');

(async () => {
  const t0 = Date.now();
  while (!ready && Date.now() - t0 < 90000) await sleep(200);
  if (!ready) { console.error('TIMEOUT waiting [T:ready]'); process.exit(2); }

  // Kịch bản inject
  sendPin('dht 27 235 602');            // arm DHT22: 23.5C, 60.2%
  await sleep(300);
  sendPin('adc 1 6 1200');              // ADC1 ch6 = GPIO34 -> 1200mV
  await sleep(300);
  sendPin('set 4 1');                   // GPIO interrupt rising
  await sleep(400);
  sendPin('set 4 0');                   // falling
  await sleep(300);
  sendPin('i2cset 68 10 a5');           // regfile[0x10]=0xA5 (args are hex)
  await sleep(300);
  sendPin('rfid uid 01020304');         // RC522 card UID
  await sleep(8000);                    // chờ adc/dht cycle kế tiếp

  let pass = 0, fail = 0;
  for (const c of checks) {
    const hay = c.src === 'ser' ? serialLines : pinLines;
    const hit = hay.find((l) => c.re.test(l));
    if (hit) { pass++; console.log(`PASS ${c.name}   <- "${hit}"`); }
    else     { fail++; console.log(`FAIL ${c.name}`); }
  }
  console.log(`\n=== ${pass} PASS, ${fail} FAIL ===`);
  ser.destroy(); pin.destroy();
  process.exit(fail ? 1 : 0);
})();
