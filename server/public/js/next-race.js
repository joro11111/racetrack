const socket = io();
const display = document.getElementById('raceDisplay');
const fsBtn = document.getElementById('fullscreen-btn');

fsBtn?.addEventListener('click', () => {
  document.documentElement.requestFullscreen?.();
});

// --- Local state ---
let sessions = [];
let currentSession = null;   // object
let raceMode = null;         // 'safe' | 'hazard' | 'danger' | 'finish' | null
let raceInProgress = false;  // boolean

function renderNextRace() {
  display.innerHTML = '';

  if (!sessions || sessions.length === 0) {
    display.textContent = 'No race sessions scheduled.';
    return;
  }

  // Find current session index by id (fallback to 0 if not found or null)
  const currentId = currentSession?.id || null;
  const currentIndex = currentId
    ? sessions.findIndex(s => s.id === currentId)
    : 0;

  // Decide which session to show as "next"
  // If race is safe/hazard/in progress -> next after current
  // If race is finish/danger/null -> current is the next to start
  const isLiveOrReady = raceInProgress || raceMode === 'safe' || raceMode === 'hazard' || raceMode === 'danger' || raceMode === 'finish';
  const baseIndex = currentIndex >= 0 ? currentIndex : 0;
  const nextIndex = isLiveOrReady ? baseIndex + 1 : baseIndex;

  if (nextIndex >= sessions.length) {
    display.textContent = 'No upcoming race session.';
    return;
  }

  const next = sessions[nextIndex];

  const title = document.createElement('h2');
  title.textContent = next.id;

  const list = document.createElement('ul');
  (next.drivers || []).forEach(driver => {
    const item = document.createElement('li');
    item.textContent = `${driver.name} — Car ${driver.car}`;
    list.appendChild(item);
  });

  const frag = document.createDocumentFragment();
  frag.appendChild(title);
  frag.appendChild(list);
  display.appendChild(frag);
}

// --- Socket listeners ---

socket.on('sessions-data', payload => {
  // Always store, then re-render using the latest race state
  sessions = Array.isArray(payload) ? payload : [];
  renderNextRace();
});

socket.on('state', (state) => {
  // Sent on connect and when pushStateTo is used
  raceInProgress = !!state.raceInProgress;
  raceMode = state.raceMode || null;
  currentSession = state.currentSession || null;
  renderNextRace();
});

socket.on('race-started', ({ session }) => {
  raceInProgress = true;
  raceMode = 'safe';
  currentSession = session || null;
  renderNextRace();
});

socket.on('race-mode-changed', (mode) => {
  raceMode = mode;
  renderNextRace();
});

socket.on('race-ended', () => {
  raceInProgress = false;
  raceMode = 'finish';
  renderNextRace();
});

socket.on('race-finished', () => {
  raceInProgress = false;
  raceMode = 'finish';
  renderNextRace();
});

socket.on('session-ended', ({ currentSession: nextCurrent }) => {
  // Server advanced to the next current session
  currentSession = nextCurrent || null;
  raceInProgress = false;
  // Your server sets 'danger' after end-session; reflect it.
  raceMode = 'danger';
  renderNextRace();
});

// Ask for initial data
socket.emit('get-sessions');
socket.emit('get-state');
