const socket = io();
let sessions = [];

const enterBtn = document.getElementById('enterBtn');
const addSessionBtn = document.getElementById('addSessionBtn');
const sessionsContainer = document.getElementById('sessionsContainer');

enterBtn.addEventListener('click', () => {
  const key = document.getElementById('accessKey').value;
  socket.emit('authenticate', { role: 'receptionist', key });
});

socket.on('authenticated', () => {
  document.getElementById('auth').classList.add('hidden');
  document.getElementById('mainUI').classList.remove('hidden');
  socket.emit('get-sessions');
});

socket.on('auth-failed', () => {
  document.getElementById('status').innerText = '❌ Incorrect Key';
});

addSessionBtn.addEventListener('click', () => socket.emit('add-session'));

socket.on('sessions-data', data => {
  sessions = data;
  renderSessions();
});

function removeSession(id) {
  socket.emit('remove-session', id);
}

function addDriver(sessionId, inputId) {
  const name = document.getElementById(inputId).value.trim();
  if (name) {
    socket.emit('add-driver', { sessionId, driverName: name });
    document.getElementById(inputId).value = '';
  }
}

function removeDriver(sessionId, name) {
  socket.emit('remove-driver', { sessionId, driverName: name });
}

function renderSessions() {
  sessionsContainer.innerHTML = '';
  sessions.forEach(session => {
    const div = document.createElement('div');
    div.className = 'session';
    div.innerHTML = `
      <h3>${session.id}</h3>
      <button data-delete="${session.id}">🗑️ Delete Session</button>
      <ul>
        ${session.drivers.map(d => `
          <li>
            ${d.name} (Car ${d.car})
            <button data-rm="${session.id}" data-name="${d.name}">❌</button>
          </li>
        `).join('')}
      </ul>
      <input type="text" id="input-${session.id}" placeholder="Driver name">
      <button data-add="${session.id}" data-input="input-${session.id}">➕ Add Driver</button>
    `;
    sessionsContainer.appendChild(div);
  });

  sessionsContainer.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', () => removeSession(btn.dataset.delete));
  });
  sessionsContainer.querySelectorAll('[data-add]').forEach(btn => {
    btn.addEventListener('click', () => addDriver(btn.dataset.add, btn.dataset.input));
  });
  sessionsContainer.querySelectorAll('[data-rm]').forEach(btn => {
    btn.addEventListener('click', () => removeDriver(btn.dataset.rm, btn.dataset.name));
  });
}
