// /public/js/leader-board.js
const socket = io();

const timerEl = document.getElementById('timer');
const flagEl  = document.getElementById('flag');
const tbody   = document.querySelector('tbody');

// car -> { lap, bestMs }
const cars = {};
// car -> driver name
const carNames = {};

setTimer(0);
setFlag('neutral');

// ask for current state on load (server should reply with {currentSession,...})
socket.emit('get-state');

socket.on('state', ({ raceMode, timeRemaining, carLapData, currentSession }) => {
  setFlag(raceMode || 'neutral');
  setTimer(timeRemaining || 0);

  // map names from snapshot (if present)
  if (currentSession?.drivers?.length) {
    currentSession.drivers.forEach(({ car, name }) => {
      carNames[car] = name || `Car ${car}`;
      if (!cars[car]) cars[car] = { lap: 0, bestMs: null };
    });
  }

  // hydrate lap data
  Object.keys(carLapData || {}).forEach((car) => {
    const d = carLapData[car];
    if (!cars[car]) cars[car] = { lap: 0, bestMs: null };
    cars[car].lap    = d.lapCount || 0;
    cars[car].bestMs = d.fastestLapTime ?? cars[car].bestMs ?? null;
  });

  render();
});

// when a race starts, we also get the session with driver names
socket.on('race-started', ({ session, timeRemaining }) => {
  setTimer(timeRemaining);
  setFlag('safe');

  if (session?.drivers?.length) {
    session.drivers.forEach(({ car, name }) => {
      carNames[car] = name || `Car ${car}`;
      if (!cars[car]) cars[car] = { lap: 0, bestMs: null };
    });
  }
  render();
});

socket.on('timer-update', (secs) => setTimer(secs));
socket.on('race-mode-changed', (mode) => setFlag(mode));
socket.on('race-ended',   () => setFlag('finish'));
socket.on('race-finished',() => setFlag('finish'));

socket.on('lap-update', ({ car, lap, fastestLapTime }) => {
  if (!cars[car]) cars[car] = { lap: 0, bestMs: null };
  cars[car].lap    = lap;
  cars[car].bestMs = fastestLapTime ?? cars[car].bestMs;
  render();
});

function render() {
  // build sorted rows
  const rows = Object.entries(cars)
    .sort((a, b) => {
      const A = a[1], B = b[1];
      if (B.lap !== A.lap) return B.lap - A.lap;
      if (A.bestMs && B.bestMs) return A.bestMs - B.bestMs;
      if (A.bestMs) return -1;
      if (B.bestMs) return  1;
      return 0;
    })
    .map(([car, d], idx) => {
      const name = carNames[car] || `Car ${car}`;
      return `
        <tr>
          <td>${name}</td>
          <td>Car ${car}</td>
          <td>${d.lap}</td>
          <td>${fmt(d.bestMs)}</td>
        </tr>
      `;
    }).join('');

  tbody.innerHTML = rows || `
    <tr><td colspan="4" style="text-align:center;opacity:.7;">No laps yet.</td></tr>
  `;
}

function setTimer(secs) { if (timerEl) timerEl.textContent = mmss(secs); }
function mmss(total = 0) {
  total = Math.max(0, Number(total) || 0);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function setFlag(mode = 'neutral') {
  if (!flagEl) return;
  const label = { safe:'SAFE', hazard:'HAZARD', danger:'DANGER', finish:'FINISH', neutral:'STANDBY' }[mode] || 'STANDBY';
  flagEl.textContent = label;
  flagEl.className = label.toLowerCase();
}
function fmt(ms) {
  if (ms == null) return '—';
  return (ms / 1000).toFixed(3) + 's';
}
