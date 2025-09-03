const socket = io();

document.getElementById('enterBtn').addEventListener('click', () => {
  const key = document.getElementById('accessKey').value;
  socket.emit('authenticate', { role: 'safety', key });
});

socket.on('authenticated', () => {
  document.getElementById('auth').classList.add('hidden');
  document.getElementById('mainUI').classList.remove('hidden');
});

socket.on('auth-failed', () => {
  document.getElementById('status').innerText = '❌ Incorrect Key';
});

document.getElementById('startRaceBtn').addEventListener('click', () => {
  socket.emit('start-race');
  document.getElementById('controls').classList.remove('hidden');
  document.getElementById('timer').classList.remove('hidden');
});

document.getElementById('endSessionBtn').addEventListener('click', () => {
  socket.emit('end-session');
});

document.getElementById('controls').addEventListener('click', (e) => {
  const mode = e.target.getAttribute('data-mode');
  if (mode) socket.emit('change-mode', mode);
});

socket.on('timer-update', (timeRemaining) => {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  document.getElementById('timer').innerText = `Timer: ${minutes}:${seconds.toString().padStart(2, '0')}`;
});

socket.on('race-ended', () => {
  alert("🏁 Race finished.");
  document.getElementById('controls').classList.add('hidden');
});
