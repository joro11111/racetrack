const socket = io();
const display = document.getElementById('raceDisplay');
const fsBtn = document.getElementById('fullscreen-btn');

fsBtn.addEventListener('click', () => {
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
});

socket.on('sessions-data', sessions => {
  display.innerHTML = '';
  if (sessions.length === 0) {
    display.innerHTML = '<p>No race sessions scheduled.</p>';
    return;
  }

  const next = sessions[0];
  const title = document.createElement('h2');
  title.textContent = next.id;

  const list = document.createElement('ul');
  next.drivers.forEach(driver => {
    const item = document.createElement('li');
    item.textContent = `${driver.name} — Car ${driver.car}`;
    list.appendChild(item);
  });

  display.appendChild(title);
  display.appendChild(list);
});

socket.emit('get-sessions');
