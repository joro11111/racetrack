// /public/js/race-control.js
const socket = io();

// UI
const mainUI     = document.getElementById('mainUI');
const startBtn   = document.getElementById('startRaceBtn');
const modePill   = document.getElementById('modePill');
const timerLabel = document.getElementById('timer');
const endBtn     = document.getElementById('endSessionBtn');
const modeBtns   = [...document.querySelectorAll('.btn.mode')];

mainUI?.classList.remove('hidden');

let currentMode = 'neutral';
let raceRunning = false;

// ----- helpers -----
const setTimer = (secs=0) => timerLabel.textContent = mmss(secs);
function mmss(total) {
  total = Math.max(0, Number(total)||0);
  const m = Math.floor(total/60); const s = total%60;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
const toast = (msg, type='') => {
  const wrap = document.getElementById('toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2400);
  setTimeout(() => el.remove(), 2800);
};

function updateModePill(mode) {
  currentMode = mode || 'neutral';
  modePill.className = `pill ${currentMode}`;
  modePill.textContent = ({
    safe:'Safe', hazard:'Hazard', danger:'Danger', finish:'Finish', neutral:'Standby'
  })[currentMode];
  highlightModeButton(currentMode);
}

function highlightModeButton(mode) {
  modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
}

// enable/disable buttons for states
function setState(running) {
  raceRunning = running;
  startBtn.disabled = running;             // can only start when idle
  modeBtns.forEach(b => b.disabled = !running); // modes active during race
  endBtn.disabled = (currentMode !== 'finish');
}

// ----- interactions (touch-friendly) -----
startBtn?.addEventListener('click', () => socket.emit('start-race'));

modeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    socket.emit('change-mode', btn.dataset.mode);
  }, { passive: true });
});

endBtn?.addEventListener('click', () => {
  if (currentMode !== 'finish') {
    toast('Finish the race before ending the session.', 'warn');
    return;
  }
  socket.emit('end-session');
});

// ----- socket events -----
socket.on('race-started', ({ timeRemaining }) => {
  setState(true);
  setTimer(timeRemaining);
  updateModePill('safe');  // race opens in Safe
  toast('Race started', 'good');
});

socket.on('timer-update', (secs) => setTimer(secs));

socket.on('race-mode-changed', (mode) => {
  updateModePill(mode);
  endBtn.disabled = (mode !== 'finish');
});

socket.on('race-ended', () => {
  setState(false);
  updateModePill('finish');
  toast('Race ended (time up)', 'good');
});

socket.on('race-finished', () => {
  setState(false);
  updateModePill('finish');
  toast('Race finished', 'good');
});

socket.on('session-ended', () => {
  setState(false);
  updateModePill('neutral');
  setTimer(0);
  toast('Session ended. Ready for next.', 'good');
});

// init visual state
updateModePill('neutral');
setState(false);
setTimer(0);
