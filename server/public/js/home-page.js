// /public/js/home-page.js
const socket    = io();

// ---- Persistent client ID (used for lockouts) ----
function ensureClientId() {
  try {
    let id = localStorage.getItem('racetrack_client_id');
    if (!id) {
      id = (crypto.randomUUID && crypto.randomUUID()) ||
           ('xxxxxxxyxxxx'.replace(/[xy]/g, c => ((Math.random()*16)|0).toString(16)));
      localStorage.setItem('racetrack_client_id', id);
    }
    return id;
  } catch { return String(Math.random()).slice(2); }
}
const CLIENT_ID = ensureClientId();

// ---- DOM ----
const loginBtn  = document.querySelector('.login-btn');
const logoutBtn = document.querySelector('.logout-btn');
const modal     = document.getElementById('loginModal');
const form      = document.getElementById('loginForm');
const keyInput  = document.getElementById('loginKey');
const statusEl  = document.getElementById('loginStatus');
const previews  = document.querySelector('.previews');

const adminPanel     = document.getElementById('adminPanel');      // small admin panel container
const lockedListWrap = document.getElementById('lockedList');      // list element inside admin panel

// ---- Default tiles and per-role tiles ----
const DEFAULT_TILE_IDS = new Set(['leader-board', 'next-race', 'race-flags']);

const ROLE_TILES = {
  receptionist: [{ id: 'front-desk', href: '/front-desk', title: 'Front Desk', desc: 'Check in & sessions' }],
  safety:       [{ id: 'race-control', href: '/race-control', title: 'Race Control', desc: 'Control panel' }],
  observer:     [{ id: 'lap-line-tracker', href: '/lap-line-tracker', title: 'Lap Line Tracker', desc: 'Lap pings' }],
  admin: [
    { id: 'front-desk',       href: '/front-desk',       title: 'Front Desk',       desc: 'Check in & sessions' },
    { id: 'lap-line-tracker', href: '/lap-line-tracker', title: 'Lap Line Tracker', desc: 'Lap pings' },
    { id: 'race-control',     href: '/race-control',     title: 'Race Control',     desc: 'Control panel' },
    { id: 'leader-board',     href: '/leader-board',     title: 'Leader Board',     desc: 'Live standings' },
    { id: 'next-race',        href: '/next-race',        title: 'Next Race',        desc: 'Upcoming session' },
    { id: 'race-flags',       href: '/race-flags',       title: 'Race Flags',       desc: 'Track signals' },
    { id: 'visual-lap',       href: '/visual-lap',       title: 'Visual Lap',       desc: 'Visual Map' },
  ],
};

// ---- UI helpers ----
const openModal  = () => {
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');

  // clear previous messages/values, then ask server for current status
  statusEl.textContent = '';
  keyInput.value = '';

  // Ask server if this client is locked and how many attempts remain
  socket.emit('auth-check', CLIENT_ID);

  // focus after paint
  setTimeout(() => keyInput.focus(), 0);
};

const closeModal = () => {
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
};

function addTile({ id, href, title, desc }) {
  if (previews.querySelector(`[data-id="${id}"]`)) return;
  const a = document.createElement('a');
  a.className = 'preview-card';
  a.dataset.id = id;
  a.href = href;
  a.innerHTML = `
    <iframe src="${href}" title="${title}"></iframe>
    <h2>${title}</h2>
    <p>${desc || ''}</p>
  `;
  previews.appendChild(a);
}
function addTilesForRole(role){ (ROLE_TILES[role]||[]).forEach(addTile); }
function clearNonDefaultTiles() {
  previews.querySelectorAll('.preview-card').forEach(card => {
    const id = card.getAttribute('data-id');
    if (id && !DEFAULT_TILE_IDS.has(id)) card.remove();
  });
}
function setHeaderRole(role) {
  if (loginBtn) { loginBtn.textContent = role ? role.toUpperCase() : 'LOGIN'; }
  if (logoutBtn) {
    if (role) logoutBtn.classList.remove('hidden'); else logoutBtn.classList.add('hidden');
  }
}
function persistRole(role){ try { localStorage.setItem('racetrack_role', role || ''); } catch {} }
function readRole()      { try { return localStorage.getItem('racetrack_role') || ''; } catch { return ''; } }

// ---- Admin Panel helpers ----
function showAdminPanel(show) {
  if (!adminPanel) return;
  adminPanel.classList.toggle('hidden', !show);
  if (show) { socket.emit('admin-get-locked'); }
}
function renderLocked(list) {
  if (!lockedListWrap) return;
  if (!list || list.length === 0) {
    lockedListWrap.innerHTML = `<div class="muted">No locked clients.</div>`;
    return;
  }
  lockedListWrap.innerHTML = list.map(item => `
    <div class="locked-row">
      <code title="Client ID">${item.clientId}</code>
      <span class="fails">Fails: ${item.failed}</span>
      <button class="btn unlock" data-id="${item.clientId}">Unlock</button>
    </div>
  `).join('');
  lockedListWrap.querySelectorAll('.unlock').forEach(btn => {
    btn.addEventListener('click', () => socket.emit('admin-unlock', btn.dataset.id));
  });
}

// ---- Events ----
loginBtn?.addEventListener('click', openModal);
logoutBtn?.addEventListener('click', () => {
  persistRole('');
  setHeaderRole('');
  clearNonDefaultTiles();
  showAdminPanel(false);
});

// Close modal buttons
modal.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', closeModal));

// Submit auth
let pendingRole = null;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd  = new FormData(form);
  pendingRole = fd.get('role');
  const key = (keyInput.value || '').trim();
  if (!pendingRole || !key) return;
  statusEl.textContent = 'Checking access…';
  socket.emit('authenticate', { role: pendingRole, key, clientId: CLIENT_ID });
});

// Success
socket.on('authenticated', ({ role }) => {
  statusEl.textContent = 'Access granted.';
  clearNonDefaultTiles();
  addTilesForRole(role);
  setHeaderRole(role);
  persistRole(role);
  closeModal();
  showAdminPanel(role === 'admin');
});

// Wrong key (server waited 500ms)
socket.on('auth-failed', (payload) => {
  const remaining = payload && typeof payload.remaining === 'number' ? payload.remaining : null;
  statusEl.textContent = remaining != null
    ? `❌ Incorrect access key. ${remaining} attempt${remaining===1?'':'s'} left.`
    : `❌ Incorrect access key. Please try again.`;
  keyInput.value = '';
  keyInput.focus();

  // shake animation
  const card = modal.querySelector('.modal-card');
  if (card) {
    card.classList.remove('shake');
    // force reflow to replay animation
    void card.offsetWidth;
    card.classList.add('shake');
  }
});

// Locked out
socket.on('auth-locked', () => {
  statusEl.textContent = '⛔ Too many incorrect attempts. This device is locked. Please contact an Admin.';
  // disable the form inputs but keep Cancel button
  form.querySelectorAll('input, button[type="submit"]').forEach(el => el.disabled = true);
});

// When admin unlocks a client (could be this one)
socket.on('auth-unlocked', ({ clientId }) => {
  if (clientId === CLIENT_ID) {
    // Re-enable form to allow retry
    form.querySelectorAll('input, button[type="submit"]').forEach(el => el.disabled = false);
    statusEl.textContent = '✅ Unlocked. You can try again.';
    keyInput.value = '';
    keyInput.focus();
  }
});

// Admin panel data
socket.on('auth-locked-list', renderLocked);
socket.on('admin-unlocked', ({ clientId }) => {
  // refresh list after unlock
  socket.emit('admin-get-locked');
});

// Restore role on load
const savedRole = readRole();
if (savedRole) {
  addTilesForRole(savedRole);
  setHeaderRole(savedRole);
  showAdminPanel(savedRole === 'admin');
} else {
  setHeaderRole('');
}
