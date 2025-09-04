// /public/js/front-desk.js
const socket = io();

const mainUI            = document.getElementById('mainUI');
const addSessionBtn     = document.getElementById('addSessionBtn');
const sessionsContainer = document.getElementById('sessionsContainer');

// We authenticate on the Home page now — just show UI.
mainUI?.classList.remove('hidden');

// ---- Actions ----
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

// ---- Enter key shortcut for adding driver ----
sessionsContainer?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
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
  }
});

// ---- Render ----
socket.on('sessions-data', (sessions) => {
  sessionsContainer.innerHTML = sessions.map(renderSession).join('');
});

function renderSession(session) {
  const rows = (session.drivers || [])
    .map(d => `
      <div class="driver-row">
        <span class="name">${escapeHTML(d.name)}</span>
        <span class="pill">Car ${d.car}</span>
        <button class="btn ghost" data-action="remove-driver" data-name="${escapeAttr(d.name)}">Remove</button>
      </div>
    `).join('');

  return `
    <div class="card session" data-session="${session.id}">
      <div class="session-head">
        <h3>${session.id.replace('session-', 'Session ')}</h3>
        <button class="btn" data-action="remove-session">Delete</button>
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

function escapeHTML(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function escapeAttr(s){ return escapeHTML(s); }

// initial load
socket.emit('get-sessions');
