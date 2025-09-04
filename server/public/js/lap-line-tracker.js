// /public/js/lap-line-tracker.js
const socket = io();

const mainUI         = document.getElementById('mainUI');
const timerEl        = document.getElementById('timer');
const statePill      = document.getElementById('statePill');
const runStatus      = document.getElementById('runStatus');
const carsContainer  = document.getElementById('carsContainer');
const lapInfoSection = document.getElementById('lapInfoSection');

mainUI?.classList.remove('hidden');

let raceActive = false;
const CAR_COUNT = 8;

// Build 1..8 buttons + info cards (click only)
for (let i = 1; i <= CAR_COUNT; i++) {
  const btn = document.createElement('button');
  btn.className = 'car-button';
  btn.textContent = i;
  btn.dataset.car = String(i);
  btn.disabled = true;
  btn.addEventListener('click', () => pingCar(i));
  carsContainer.appendChild(btn);

  const box = document.createElement('div');
  box.className = 'lap-info-box';
  box.innerHTML = `
    <div class="lap-info-title">Car ${i}</div>
    <div class="lap">Lap: 0</div>
    <div class="best">Best: —</div>
  `;
  box.id = `lap-info-${i}`;
  lapInfoSection.appendChild(box);
}

// ✅ ask for current state on load
socket.emit('get-state');

socket.on('state', ({ raceInProgress, raceMode, timeRemaining, carLapData }) => {
  raceActive = !!raceInProgress;
  setButtonsEnabled(raceActive);
  setTimer(timeRemaining || 0);
  setPill(raceActive ? 'running' : (raceMode === 'finish' ? 'finished' : 'neutral'));
  runStatus.textContent = raceActive ? 'Tap car numbers when they cross the line.' : 'Waiting for race…';

  Object.keys(carLapData || {}).forEach(car => {
    const d = carLapData[car];
    const box = document.getElementById(`lap-info-${car}`);
    if (!box) return;
    box.querySelector('.lap').textContent = `Lap: ${d.lapCount || 0}`;
    box.querySelector('.best').textContent = `Best: ${fmt(d.fastestLapTime)}`;
  });
});

// ---- live events from server ----
socket.on('race-started', ({ timeRemaining }) => {
  raceActive = true;
  setButtonsEnabled(true);
  setTimer(timeRemaining);
  setPill('running', 'Running');
  runStatus.textContent = 'Tap car numbers when they cross the line.';
});

socket.on('timer-update', (secs) => setTimer(secs));

socket.on('race-ended', () => {
  raceActive = false;
  setButtonsEnabled(false);
  setTimer(0);
  setPill('finished', 'Finished');
  runStatus.textContent = 'Race ended.';
});

socket.on('race-finished', () => {
  raceActive = false;
  setButtonsEnabled(false);
  setPill('finished', 'Finished');
  runStatus.textContent = 'Race finished.';
});

socket.on('race-mode-changed', (mode) => {
  if (mode === 'finish') {
    raceActive = false;
    setButtonsEnabled(false);
    setPill('finished', 'Finished');
  }
});

socket.on('lap-update', ({ car, lap, fastestLapTime }) => {
  const box = document.getElementById(`lap-info-${car}`);
  if (!box) return;
  box.querySelector('.lap').textContent = `Lap: ${lap}`;
  box.querySelector('.best').textContent = `Best: ${fmt(fastestLapTime)}`;
});

// ----- helpers -----
function pingCar(car) {
  if (!raceActive) return;
  const btn = carsContainer.querySelector(`.car-button[data-car="${car}"]`);
  if (!btn || btn.disabled) return;
  flash(btn);
  socket.emit('lap-ping', car);
}

function flash(el) {
  el.classList.remove('flash'); el.offsetHeight; el.classList.add('flash');
}

function setButtonsEnabled(enabled) {
  carsContainer.querySelectorAll('.car-button').forEach(b => b.disabled = !enabled);
}

function setTimer(secs) { timerEl.textContent = mmss(secs); }
function setPill(kind)   {
  const label = kind === 'running' ? 'Running' : kind === 'finished' ? 'Finished' : 'Standby';
  statePill.className = `pill ${kind}`; statePill.textContent = label;
}

function mmss(total) {
  total = Math.max(0, Number(total) || 0);
  const m = Math.floor(total / 60); const s = total % 60;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function fmt(ms) { if (!ms && ms !== 0) return '—'; return (ms/1000).toFixed(3)+'s'; }
