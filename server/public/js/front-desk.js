// /public/js/front-desk.js
const socket = io();

const mainUI            = document.getElementById('mainUI');
const addSessionBtn     = document.getElementById('addSessionBtn');
const sessionsContainer = document.getElementById('sessionsContainer');

// Show the UI (assuming auth occurred earlier)
mainUI?.classList.remove('hidden');

// ——— Local state ———
let currentSession = null;
let raceInProgress = false;

// ——— UI Actions ———
addSessionBtn?.addEventListener('click', () => {
  socket.emit('add-session');
});

sessionsContainer?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const action    = btn.dataset.action;
  const sessionEl = btn.closest('[data-session]');
  const sessionId = sessionEl?.dataset.session;
  if (!sessionId) return;

  if (action === 'remove-session') {
    socket.emit('remove-session', sessionId);
  }

  if (action === 'add-driver') {
    const input = sessionEl.querySelector('input[name="driverName"]');
    const name  = (input?.value || '').trim();
    if (!name) return;
    socket.emit('add-driver', { sessionId, driverName: name });
    input.value = '';
    input.focus();
  }

  if (action === 'remove-driver') {
    const name = btn.dataset.name;
    socket.emit('remove-driver', { sessionId, driverName: name });
  }
});

sessionsContainer?.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const input = e.target.closest('input[name="driverName"]');
  if (!input) return;

  e.preventDefault();
  const sessionEl = input.closest('[data-session]');
  const sessionId = sessionEl?.dataset.session;
  const name = input.value.trim();
  if (!sessionId || !name) return;

  socket.emit('add-driver', { sessionId, driverName: name });
  input.value = '';
  input.focus();
});

// ——— Socket Listeners ———

// Keep state in sync
socket.on('state', (state) => {
  currentSession  = state.currentSession || null;
  raceInProgress  = !!state.raceInProgress;
});

// When a race starts, flag in-progress and set current session
socket.on('race-started', ({ session }) => {
  currentSession  = session || null;
  raceInProgress  = true;
});

// When a race ends or is finished, clear in-progress flag
socket.on('race-ended', () => {
  raceInProgress = false;
});

socket.on('race-finished', () => {
  raceInProgress = false;
});

// When sessions advance, update current session
socket.on('session-ended', ({ currentSession: nextSession }) => {
  currentSession  = nextSession || null;
  raceInProgress  = false;
});

// Render sessions, filtering out only the active one if running
socket.on('sessions-data', (sessions) => {
  const waiting = raceInProgress && currentSession
    ? sessions.filter(s => s.id !== currentSession.id)
    : sessions;

  sessionsContainer.innerHTML = waiting.map(renderSession).join('');
});

// Request initial data
socket.emit('get-state');
socket.emit('get-sessions');

// ——— Rendering & Helpers ———

function renderSession(session) {
  const rows = (session.drivers || [])
    .map(d => `
      <div class="driver-row">
        <span class="name">${escapeHTML(d.name)}</span>
        <span class="pill">Car ${d.car}</span>
        <button class="btn ghost"
                data-action="remove-driver"
                data-name="${escapeAttr(d.name)}">
          Remove
        </button>
      </div>
    `).join('');

  return `
    <div class="card session" data-session="${session.id}">
      <div class="session-head">
        <h3>${session.id.replace('session-', 'Session ')}</h3>
        <button class="btn" data-action="remove-session">
          Delete
        </button>
      </div>
      <div class="drivers">
        <div class="row">
          <input type="text" name="driverName" placeholder="Driver name…" />
          <button class="btn" data-action="add-driver">Add Driver</button>
        </div>
        <div class="list">
          ${rows || '<div class="muted">No drivers yet.</div>'}
        </div>
      </div>
    </div>
  `;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function escapeAttr(s) {
  return escapeHTML(s);
}
