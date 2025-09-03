const socket = io();
const carsContainer = document.getElementById('carsContainer');
const timerEl = document.getElementById('timer');
const lapInfoSection = document.getElementById('lapInfoSection');

// --- AUTH ---
document.getElementById('enterBtn').addEventListener('click', () => {
  const key = document.getElementById('accessKey').value;
  socket.emit('authenticate', { role: 'observer', key });
});

socket.on('authenticated', () => {
  document.getElementById('auth').classList.add('hidden');
  document.getElementById('mainUI').classList.remove('hidden');
});

socket.on('auth-failed', () => {
  document.getElementById('status').innerText = '❌ Incorrect Key';
});

// --- ALWAYS SHOW 8 CARS ---
function renderCars() {
  carsContainer.innerHTML = '';
  lapInfoSection.innerHTML = '';
  for (let car = 1; car <= 8; car++) {
    // Car button
    const btn = document.createElement('button');
    btn.className = 'car-button';
    btn.id = `car-${car}`;
    btn.disabled = true;
    btn.innerHTML = `${car}`;
    btn.addEventListener('click', () => {
      socket.emit('lap-ping', car);
    });
    carsContainer.appendChild(btn);

    // Lap info box
    const infoBox = document.createElement('div');
    infoBox.className = 'lap-info-box';
    infoBox.id = `info-${car}`;
    infoBox.innerHTML = `
      <div class="lap-info-title">Car ${car}</div>
      <div>Lap: <span class="lap-count">0</span></div>
      <div>Fastest: <span class="fastest-time">--</span></div>
    `;
    lapInfoSection.appendChild(infoBox);
  }
}
renderCars();

// --- TIMER HANDLING ---
let raceTimer = null;

socket.on('race-started', ({ session, timeRemaining }) => {
  // enable all car buttons
  document.querySelectorAll('.car-button').forEach(btn => btn.disabled = false);

  // set timer immediately
  updateTimer(timeRemaining);
});

// Listen for timer updates from server
socket.on('timer-update', (timeRemaining) => {
  updateTimer(timeRemaining);
});

function updateTimer(timeRemaining) {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = String(timeRemaining % 60).padStart(2, '0');
  timerEl.textContent = `Time Remaining: ${minutes}:${seconds}`;
}

// --- LAP UPDATES ---
socket.on('lap-update', ({ car, lap, fastestLapTime }) => {
  const info = document.getElementById(`info-${car}`);
  if (info) {
    info.querySelector('.lap-count').textContent = lap;
    info.querySelector('.fastest-time').textContent = fastestLapTime ? Math.round(fastestLapTime / 1000) + 's' : '--';
  }
});

// --- RACE ENDED ---
socket.on('race-ended', () => {
  document.querySelectorAll('.car-button').forEach(btn => btn.disabled = true);
  if (raceTimer) clearInterval(raceTimer);
  timerEl.textContent = 'Race Finished';
});

// --- SESSION ENDED ---
socket.on('session-ended', () => {
  if (raceTimer) clearInterval(raceTimer);
  timerEl.textContent = 'Waiting for next session…';
  document.querySelectorAll('.car-button').forEach(btn => btn.disabled = true);
});
