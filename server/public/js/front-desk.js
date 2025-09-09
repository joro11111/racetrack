// /public/js/front-desk.js
const socket = io();

const mainUI            = document.getElementById('mainUI');
const addSessionBtn     = document.getElementById('addSessionBtn');
const sessionsContainer = document.getElementById('sessionsContainer');

mainUI?.classList.remove('hidden');

// ——— Local state ———
let currentSession = null;
let raceInProgress = false;

function setEditingLocked(locked) {
  if (addSessionBtn) {
    addSessionBtn.disabled = locked;
    addSessionBtn.classList.toggle('disabled', locked);
    addSessionBtn.title = locked ? 'Editing disabled during a race' : '';
  }
}

addSessionBtn?.addEventListener('click', () => {
  if (raceInProgress) return;
  socket.emit('add-session');
});


// Button actions
sessionsContainer?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (raceInProgress) return;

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

// Enter adds a driver
sessionsContainer?.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const input = e.target.closest('input[name="driverName"]');
  if (!input) return;
  if (raceInProgress) return;

  e.preventDefault();
  const sessionEl = input.closest('[data-session]');
  const sessionId = sessionEl?.dataset.session;
  const name = input.value.trim();
  if (!sessionId || !name) return;

  socket.emit('add-driver', { sessionId, driverName: name });
  input.value = '';
  input.focus();
});

/* ---------------------------
   Drag & Drop swap (with confirm)
   - Drag a driver row onto another driver row in the SAME session.
   - On drop: confirm, then emit set-driver-car for the source to target car.
   - Server already swaps if that car is occupied, so one emit is enough.
--------------------------- */
let dragSrc = null; // { sessionId, name, car }

sessionsContainer?.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.driver-row[draggable="true"]');
  if (!row) return;
  if (raceInProgress) { e.preventDefault(); return; }

  const sessionEl = row.closest('[data-session]');
  dragSrc = {
    sessionId: sessionEl?.dataset.session,
    name: row.dataset.name,
    car: Number(row.dataset.car),
  };
  row.classList.add('dragging');

  // Firefox requires some data; also show a nice drag image
  e.dataTransfer.setData('text/plain', JSON.stringify(dragSrc));
  e.dataTransfer.effectAllowed = 'move';

  const badge = createDragBadge(dragSrc.car);
  const rect = badge.getBoundingClientRect();
  // Offset so the cursor is near the left edge
  e.dataTransfer.setDragImage(badge, rect.width * 0.3, rect.height * 0.6);

  // Clean up the badge after the drag ends (handled in dragend)
  row._dragBadge = badge;
});


sessionsContainer?.addEventListener('dragend', (e) => {
  sessionsContainer.querySelectorAll('.driver-row.dragging, .driver-row.drag-over')
    .forEach(el => el.classList.remove('dragging', 'drag-over'));

  // remove the temporary drag badge if we created one
  const row = e.target.closest('.driver-row');
  if (row && row._dragBadge) {
    row._dragBadge.remove();
    row._dragBadge = null;
  }
  dragSrc = null;
});


sessionsContainer?.addEventListener('dragover', (e) => {
  const row = e.target.closest('.driver-row[draggable="true"]');
  if (!row) return;
  if (raceInProgress) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
});

sessionsContainer?.addEventListener('dragenter', (e) => {
  const row = e.target.closest('.driver-row[draggable="true"]');
  if (!row) return;
  if (raceInProgress) return;
  row.classList.add('drag-over');
});

sessionsContainer?.addEventListener('dragleave', (e) => {
  const row = e.target.closest('.driver-row[draggable="true"]');
  if (!row) return;
  row.classList.remove('drag-over');
});

sessionsContainer?.addEventListener('drop', async (e) => {
  const targetRow = e.target.closest('.driver-row[draggable="true"]');
  if (!targetRow) return;
  if (raceInProgress) return;
  e.preventDefault();

  targetRow.classList.remove('drag-over');

  let src = dragSrc;
  try { if (!src) src = JSON.parse(e.dataTransfer.getData('text/plain') || '{}'); } catch {}

  if (!src?.sessionId || !src?.name) return;

  const targetSession = targetRow.closest('[data-session]')?.dataset.session;
  const targetName    = targetRow.dataset.name;
  const targetCar     = Number(targetRow.dataset.car);

  if (!targetSession || targetSession !== src.sessionId) return;
  if (targetName === src.name || targetCar === src.car) return;

  const ok = await confirmSwapModal({
    srcName: src.name, srcCar: src.car,
    dstName: targetName, dstCar: targetCar
  });
  if (!ok) return;

  socket.emit('set-driver-car', {
    sessionId: src.sessionId,
    driverName: src.name,
    car: targetCar,
  });
});


// Pretty confirm modal (returns Promise<boolean>)
function confirmSwapModal({ srcName, srcCar, dstName, dstCar }) {
  return new Promise((resolve) => {
    // build
    const wrap = document.createElement('div');
    wrap.className = 'fd-modal';
    wrap.innerHTML = `
      <div class="fd-backdrop" data-close></div>
      <div class="fd-card" role="dialog" aria-modal="true" aria-labelledby="fdc-title">
        <div class="fd-head">
          <div class="fd-flag" aria-hidden="true"></div>
          <h3 id="fdc-title">Confirm swap</h3>
        </div>
        <div class="fd-body">
          <p class="fd-text">Swap these drivers’ cars?</p>
          <div class="fd-swap">
            <div class="fd-side">
              <div class="fd-name">${srcName}</div>
              <div class="fd-pill">Car ${srcCar}</div>
            </div>
            <div class="fd-arrow" aria-hidden="true">⇄</div>
            <div class="fd-side">
              <div class="fd-name">${dstName}</div>
              <div class="fd-pill">Car ${dstCar}</div>
            </div>
          </div>
        </div>
        <div class="fd-actions">
          <button class="fd-btn ghost" data-close>Cancel</button>
          <button class="fd-btn danger" data-accept autofocus>Swap</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const accept = wrap.querySelector('[data-accept]');
    const closes = wrap.querySelectorAll('[data-close]');

    const cleanup = (val) => {
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 150);
      resolve(val);
    };

    accept.addEventListener('click', () => cleanup(true));
    closes.forEach(el => el.addEventListener('click', () => cleanup(false)));

    // keyboard support
    const onKey = (e) => {
      if (e.key === 'Escape') cleanup(false);
      if (e.key === 'Enter')  cleanup(true);
    };
    document.addEventListener('keydown', onKey, { once: true });

    // focus first actionable
    setTimeout(() => accept.focus(), 0);
  });
}


// ——— Socket Listeners ———
socket.on('state', (state) => {
  currentSession  = state.currentSession || null;
  raceInProgress  = !!state.raceInProgress;
  setEditingLocked(raceInProgress);
});

socket.on('race-started', ({ session }) => {
  currentSession  = session || null;
  raceInProgress  = true;
  setEditingLocked(true);
});

socket.on('race-ended', () => {
  raceInProgress = false;
  setEditingLocked(false);
});

socket.on('race-finished', () => {
  raceInProgress = false;
  setEditingLocked(false);
});

socket.on('session-ended', ({ currentSession: nextSession }) => {
  currentSession  = nextSession || null;
  raceInProgress  = false;
  setEditingLocked(false);
});

socket.on('sessions-data', (sessions) => {
  sessionsContainer.innerHTML = sessions.map(s => renderSession(s, raceInProgress)).join('');
});

// Request initial data
socket.emit('get-state');
socket.emit('get-sessions');

// ——— Rendering ———
function renderSession(session, locked) {
  const disabled = locked ? 'disabled aria-disabled="true" title="Editing disabled during a race"' : '';
  const hint = locked
    ? `<div class="swap-hint muted">Editing is disabled while a race is running.</div>`
    : `<div class="swap-hint">Drag a driver onto another to <strong>swap cars</strong>.</div>`;

  const rows = (session.drivers || [])
    .map(d => `
      <div class="driver-row"
           data-name="${escapeAttr(d.name)}"
           data-car="${d.car}"
           draggable="${!locked}">
        <div class="driver-main">
          <span class="name">${escapeHTML(d.name)}</span>
        </div>

        <div class="car-chip" title="${locked ? 'Locked during race' : 'Drag this row to swap cars'}" aria-hidden="true">
          <span class="handle" aria-hidden="true">⋮⋮</span>
          <span class="label">Car ${d.car}</span>
        </div>

        <button class="btn ghost"
                data-action="remove-driver"
                ${disabled}
                data-name="${escapeAttr(d.name)}">
          Remove
        </button>
      </div>
    `).join('');

  return `
    <div class="card session" data-session="${session.id}">
      <div class="session-head">
        <h3>${session.id.replace('session-', 'Session ')}</h3>
        <button class="btn" data-action="remove-session" ${disabled}>
          Delete
        </button>
      </div>

      <div class="drivers">
        <div class="row">
          <input type="text" name="driverName" placeholder="Driver name…" ${disabled}/>
          <button class="btn" data-action="add-driver" ${disabled}>Add Driver</button>
        </div>

        ${hint}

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
function escapeAttr(s) { return escapeHTML(s); }
