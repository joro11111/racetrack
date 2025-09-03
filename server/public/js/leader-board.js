const socket = io();
const timerEl = document.getElementById('timer');
let board = {};
let driverMap = {};

function updateTable() {
  const tbody = document.getElementById('leaderboardBody');
  tbody.innerHTML = '';

  if (Object.keys(board).length === 0) {
    tbody.innerHTML = '<tr><td colspan="4">Waiting for race to start...</td></tr>';
    return;
  }

  const sorted = Object.entries(board).sort(([, a], [, b]) => {
    if (!a.fastestLapTime) return 1;
    if (!b.fastestLapTime) return -1;
    return a.fastestLapTime - b.fastestLapTime;
  });

  sorted.forEach(([car, data]) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${driverMap[car] || '--'}</td>
      <td>${car}</td>
      <td>${data.lap}</td>
      <td>${(data.fastestLapTime / 1000).toFixed(3) + 's'}</td>
    `;
    tbody.appendChild(tr);
  });
}

socket.on('race-started', ({ session }) => {
  board = {};
  driverMap = {};
  session.drivers.forEach(d => {
    driverMap[d.car] = d.name;
    board[d.car] = { lap: 0, fastestLapTime: null };
  });
  updateTable();
});

socket.on('lap-update', ({ car, lap, fastestLapTime }) => {
  if (!board[car]) board[car] = {};
  board[car].lap = lap;
  board[car].fastestLapTime = fastestLapTime;
  updateTable();
});

socket.on('timer-update', (timeRemaining) => {
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = String(timeRemaining % 60).padStart(2, '0');
  if (timerEl) {
    timerEl.textContent = `Time Remaining: ${minutes}:${seconds}`;
  }
});

socket.on('race-ended', () => {
  const flag = document.getElementById('flag');
  flag.innerText = '🏁 Finished';
  flag.className = 'white';
});

socket.on('race-mode-changed', (mode) => {
  const flag = document.getElementById('flag');
  flag.innerText = `Flag: ${mode.toUpperCase()}`;
  flag.className = { safe: 'green', hazard: 'yellow', danger: 'red', finish: 'white' }[mode] || 'white';
});

socket.emit('get-sessions');
