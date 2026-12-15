/* ============================================================
   DNTU IoT Lab — ESP32 Dashboard
   Kết nối giữ NGUYÊN như bản cũ:
     WS   ws(s)://host/ws        -> {t:'pin'|'state'|'serial'|'emu'}
     POST /api/pin               -> {pin, level}   (lái chân input)
     POST /api/pin/release       -> {pin, level}   (thả chân input)
     POST /api/serial            -> {data}         (ghi vào UART0)

   Telemetry: firmware in ra Serial các dòng `key=value` hoặc JSON
     temp=25.3 hum=60 lux=1200 rssi=-48        (khuyến nghị)
     [LAB10] T=24.5C H=60.2%                 (lab DHT — tự nhận)
     {"temp":25.3,"hum":60}                  (JSON 1 dòng)
   Key nhận diện: temp|tem|t hum|h lux|light|ldr gas|mq|smoke
                 adc|raw rssi soil dist pres count pwm dim fan
   ============================================================ */
'use strict';

/* ---------- Cấu hình nhanh ---------- */
const CFG = {
  chartMaxPoints: 50,
  gaugeMax: 50,            // gauge nhiệt độ 0..50 °C
  analogScale: { adc: 4095, soil: 4095, gas: 4095, dist: 400, light: 4095 }, // quy về % trên trục phụ
  wsPath: '/ws',
  wsRetryMs: 2000,
};

const $ = id => document.getElementById(id);
const pinsEl = $('pins'), led2 = $('led2'), ser = $('ser'), evlog = $('evlog');
const connPill = $('connPill'), connText = $('connText');
const rssiPill = $('rssiPill'), rssiVal = $('rssiVal'), lastUpdateEl = $('lastUpdate');

/* ================== Theme sáng/tối ================== */
const themeBtn = $('themeBtn');
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('iot-theme', t);
  themeBtn.innerHTML = t === 'dark' ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
  applyChartTheme();
}
themeBtn.onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

/* ================== Event log ================== */
function log(t) {
  const d = document.createElement('div');
  d.textContent = new Date().toLocaleTimeString('vi-VN') + '  ' + t;
  evlog.prepend(d);
  while (evlog.children.length > 60) evlog.lastChild.remove();
}

/* ================== GPIO pin grid ================== */
const pinEls = [];
for (let i = 0; i < 40; i++) {
  const d = document.createElement('div');
  d.className = 'pin';
  d.innerHTML = `<span class="n">${i}</span><span class="lv">·</span>`;
  if (i === 2 || i === 4 || i === 23) d.classList.add('sel'); // chân đang dùng trong lab
  pinsEl.appendChild(d);
  pinEls[i] = d;
}
function renderPin(p, v) {
  if (!pinEls[p]) return;
  pinEls[p].classList.toggle('hi', v === 1);
  pinEls[p].querySelector('.lv').textContent = v ? '1' : '0';
  if (p === 2) led2.classList.toggle('on', v === 1);
}

/* ================== Serial monitor ================== */
let serBuf = '';
function appendSer(t) {
  const s = document.createElement('span');
  if (/^\s*\[/.test(t)) s.className = 'sys';       // dòng tag [LAB]… tô màu accent
  s.textContent = t;
  ser.appendChild(s);
  ser.scrollTop = ser.scrollHeight;
  while (ser.children.length > 800) ser.firstChild.remove();
}

/* ================== KPI card + count-up ================== */
const CHIP_TXT = { ok: 'Ổn định', warn: 'Cảnh báo', danger: 'Nguy hiểm' };
const THRESH = { // ngưỡng trạng thái: ok < warn < danger
  temp:  v => v >= 45 ? 'danger' : v >= 35 ? 'warn' : 'ok',
  hum:   v => (v < 20 || v > 85) ? 'danger' : (v < 30 || v > 70) ? 'warn' : 'ok',
  light: v => v > 90 ? 'warn' : 'ok',          // % của scale
  gas:   v => v > 70 ? 'danger' : v > 40 ? 'warn' : 'ok',
};
const kpiVal = {};   // giá trị số đang hiển thị (để count-up)

function countUp(el, to, decimals = 1) {
  const from = parseFloat(el.dataset.cur ?? to);
  el.dataset.cur = to;
  if (from === to) { el.textContent = to.toFixed(decimals); return; }
  const t0 = performance.now();
  (function step(t) {
    const k = Math.min((t - t0) / 350, 1);         // 350 ms ease-out
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = (from + (to - from) * e).toFixed(decimals);
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

function updateKpi(key, v) {
  const card = $('kpi-' + key);
  if (!card) return;
  card.classList.remove('waiting');
  const num = card.querySelector('[data-val]');
  countUp(num, v, Number.isInteger(v) && Math.abs(v) >= 100 ? 0 : 1);
  const st = (THRESH[key] || (() => 'ok'))(v);
  const chip = card.querySelector('[data-chip]');
  chip.className = 'chip ' + st;
  chip.textContent = CHIP_TXT[st];
  card.querySelector('[data-sub]').textContent =
    'Cập nhật ' + new Date().toLocaleTimeString('vi-VN');
  kpiVal[key] = v;
}

/* ================== Gauge ================== */
const gaugeArc = $('gaugeArc'), gaugeVal = $('gaugeVal'), gaugeChip = $('gaugeChip');
function updateGauge(v) {
  const pct = Math.max(0, Math.min(v / CFG.gaugeMax, 1));
  gaugeArc.style.strokeDashoffset = String(100 - pct * 100);
  countUp(gaugeVal, v, 1);
  const st = THRESH.temp(v);
  gaugeChip.className = 'chip ' + st;
  gaugeChip.textContent = CHIP_TXT[st];
}

/* ================== Chart.js ================== */
let chart = null;
const extraDs = {};                            // key -> dataset index
const SERIES_COLOR = ['#f59e0b', '#a78bfa', '#34d399', '#f472b6'];
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

function initChart() {
  if (!window.Chart) { $('chartEmpty').innerHTML = '<div>Không tải được Chart.js (CDN).<br>Kiểm tra kết nối mạng.</div>'; return; }
  const ctx = $('chart').getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, 'rgba(6,182,212,.35)');
  grad.addColorStop(1, 'rgba(6,182,212,0)');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'Nhiệt độ °C', data: [], yAxisID: 'y', borderColor: '#06b6d4',
          backgroundColor: grad, fill: true, tension: .35, pointRadius: 0, borderWidth: 2 },
        { label: 'Độ ẩm %', data: [], yAxisID: 'y1', borderColor: '#3b82f6',
          fill: false, tension: .35, pointRadius: 0, borderWidth: 2 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration: 250 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { boxWidth: 12, usePointStyle: true } },
        tooltip: { backgroundColor: '#1e293b', borderColor: 'rgba(148,163,184,.25)', borderWidth: 1, padding: 10 },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 6 } },
        y:  { position: 'left',  title: { display: true, text: '°C' }, suggestedMin: 0, suggestedMax: 50 },
        y1: { position: 'right', title: { display: true, text: '%' }, suggestedMin: 0, suggestedMax: 100,
              grid: { drawOnChartArea: false } },
      },
    },
  });
  applyChartTheme();
}
function applyChartTheme() {
  if (!chart) return;
  const c2 = cssVar('--text-2'), brd = cssVar('--border');
  chart.options.plugins.legend.labels.color = c2;
  chart.options.plugins.tooltip.titleColor = '#e2e8f0';
  chart.options.plugins.tooltip.bodyColor = '#cbd5e1';
  for (const s of Object.values(chart.options.scales)) {
    s.ticks.color = c2; s.grid.color = brd; if (s.title) s.title.color = c2;
  }
  chart.update('none');
}
function pushChart(key, v) {
  if (!chart) return;
  const t = new Date().toLocaleTimeString('vi-VN');
  const ds = chart.data.datasets;
  if (key === 'temp' || key === 'hum') {
    const i = key === 'temp' ? 0 : 1;
    ds[i].data.push(v);
    if (ds[i].data.length > CFG.chartMaxPoints) ds[i].data.shift();
  } else {
    // series phụ (adc, lux, gas…) — quy về % theo analogScale
    if (!(key in extraDs) && ds.length < 6) {
      const color = SERIES_COLOR[Object.keys(extraDs).length % SERIES_COLOR.length];
      extraDs[key] = ds.length;
      ds.push({ label: key, data: [], yAxisID: 'y1', borderColor: color,
                fill: false, tension: .35, pointRadius: 0, borderWidth: 1.5, borderDash: [5, 4] });
    }
    if (key in extraDs) {
      const max = CFG.analogScale[key];
      const pv = max && v > 100 ? (v / max) * 100 : v;
      const d = ds[extraDs[key]].data;
      d.push(pv); if (d.length > CFG.chartMaxPoints) d.shift();
    } else return;
  }
  // nhãn thời gian theo nhịp chung
  chart.data.labels.push(t);
  if (chart.data.labels.length > CFG.chartMaxPoints) chart.data.labels.shift();
  $('chartEmpty').classList.add('hide');
  chart.update();
}

/* ================== Telemetry từ Serial ================== */
const KEYMAP = {
  tem: 'temp', temp: 'temp', t: 'temp',
  hum: 'hum', h: 'hum',
  lux: 'light', light: 'light', ldr: 'light',
  gas: 'gas', mq: 'gas', smoke: 'gas',
  adc: 'adc', raw: 'adc',
  rssi: 'rssi',
  soil: 'soil', dist: 'dist', pres: 'pres', count: 'count',
};
const KV_RE = /([a-zA-Z_]\w*)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g;

function report(key, v) {
  const k = KEYMAP[key.toLowerCase()];
  if (!k) return;                                  // key lạ (l0=, w0=…) -> bỏ qua
  if (k === 'rssi') {
    rssiPill.hidden = false;
    rssiVal.textContent = `${v} dBm`;
    return;
  }
  if (k === 'temp') updateGauge(v);
  updateKpi(k, v);                                 // không có card -> no-op
  pushChart(k, v);
}

function parseLine(line) {
  // JSON một dòng: {"temp":24.5,"hum":60}
  const j = line.indexOf('{');
  if (j >= 0) {
    try {
      const o = JSON.parse(line.slice(j));
      for (const [k, v] of Object.entries(o))
        if (typeof v === 'number') report(k, v);
      return;
    } catch { /* không phải JSON */ }
  }
  KV_RE.lastIndex = 0;
  let m;
  while ((m = KV_RE.exec(line))) report(m[1], parseFloat(m[2]));
}

function feedSerial(text) {
  serBuf += text;
  let i;
  while ((i = serBuf.indexOf('\n')) >= 0) {
    parseLine(serBuf.slice(0, i));
    serBuf = serBuf.slice(i + 1);
  }
}

/* ================== REST giữ nguyên ================== */
async function apiPin(pin, level) {
  try {
    await fetch('/api/pin', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, level }) });
    log(`set ${pin} ${level}`);
  } catch { log('Không gửi được lệnh pin'); }
}
async function apiPinRelease(pin) {
  try {
    await fetch('/api/pin/release', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, level: 0 }) });
    log(`rel ${pin}`);
  } catch { log('Không gửi được lệnh pin'); }
}
async function apiSerial(data) {
  try {
    await fetch('/api/serial', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }) });
  } catch { log('Không gửi được serial'); }
}

/* ---------- Toggle switches ---------- */
function bindSwitch(id, onOn, onOff) {
  const el = $(id), row = $(id + 'row'), st = row.querySelector('[data-state]');
  el.addEventListener('change', () => {
    row.classList.toggle('on', el.checked);
    st.textContent = el.checked ? 'ON' : 'OFF';
    el.checked ? onOn() : onOff();
  });
}
bindSwitch('sw23', () => apiPin(23, 0), () => apiPinRelease(23)); // nút nhấn: bật = nhấn giữ
bindSwitch('sw22', () => apiPin(22, 1), () => apiPin(22, 0));     // công tắc mức
bindSwitch('sw19', () => apiPin(19, 1), () => apiPin(19, 0));

/* Nút "Nhấn nhanh" GPIO23 — momentary như bản cũ */
const btn23 = $('btn23');
const down = e => { e.preventDefault(); apiPin(23, 0); };
const upBtn = () => apiPinRelease(23);
btn23.addEventListener('pointerdown', down);
btn23.addEventListener('pointerup', upBtn);
btn23.addEventListener('pointerleave', () => { if (btn23.matches(':active')) upBtn(); });

/* ---------- Sliders -> lệnh serial ---------- */
function bindSlider(id, fmt, label) {
  const el = $(id), out = $(id + 'Val');
  let queued = false;
  const paint = () => {
    out.textContent = fmt === 'fan=%d\n' ? el.value + '%' : el.value;
    el.style.setProperty('--fill', (el.value / el.max) * 100 + '%');
  };
  el.addEventListener('input', () => {
    paint();
    if (queued) return;                            // throttle ~60fps
    queued = true;
    requestAnimationFrame(() => {
      apiSerial(fmt.replace('%d', el.value));
      queued = false;
    });
  });
  paint();
}
bindSlider('dim', 'dim=%d\n', 'Độ sáng');
bindSlider('fan', 'fan=%d\n', 'Quạt');

/* ---------- Serial input ---------- */
const serIn = $('serIn');
function sendSer() {
  if (!serIn.value) return;
  apiSerial(serIn.value + '\n');
  serIn.value = '';
}
$('serSend').onclick = sendSer;
serIn.addEventListener('keydown', e => { if (e.key === 'Enter') sendSer(); });
$('serClear').onclick = () => { ser.innerHTML = ''; };

/* ================== WebSocket (giữ nguyên protocol) ================== */
let ws;
function setConn(state, text) {
  connPill.className = 'conn-pill ' + state;
  connText.textContent = text;
}
function stamp() { lastUpdateEl.textContent = new Date().toLocaleTimeString('vi-VN'); }

function connect() {
  setConn('', 'Đang kết nối…');
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}${CFG.wsPath}`);
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    stamp();
    if (m.t === 'pin') { renderPin(m.p, m.v); }
    else if (m.t === 'state') { m.pins.forEach((v, i) => renderPin(i, v)); }
    else if (m.t === 'serial') { appendSer(m.d); feedSerial(m.d); }
    else if (m.t === 'emu') {
      setConn(m.up ? 'on' : 'off', m.up ? 'QEMU online' : 'QEMU offline');
      log(m.up ? 'Kết nối QEMU pin socket OK' : 'Mất kết nối QEMU — đang thử lại…');
    }
  };
  ws.onclose = () => {
    setConn('off', 'Mất kết nối — thử lại…');
    setTimeout(connect, CFG.wsRetryMs);            // tự reconnect thay vì reload trang
  };
}
connect();
initChart();
setTheme(localStorage.getItem('iot-theme') || 'dark'); // sau initChart để applyChartTheme có chart
