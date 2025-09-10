const socket   = io();
const flagText = document.getElementById('flagText');

document.getElementById('fullscreen-btn')?.addEventListener('click', () => {
  document.documentElement.requestFullscreen?.();
});

function setFlagDisplay(mode) {
  const colors = {
    safe:   { bg: '#0ea44b', fg: '#ffffff', label: 'SAFE'   },
    hazard: { bg: '#f59e0b', fg: '#111111', label: 'HAZARD' },
    danger: { bg: '#dc2626', fg: '#ffffff', label: 'DANGER' },
    finish: { bg: '#ffffff', fg: '#111111', label: 'FINISH' },
    neutral:{ bg: '#000000', fg: '#ffffff', label: 'WAITING...' },
  };

  const c = colors[mode] || colors.neutral;
  document.body.style.backgroundColor = c.bg;
  flagText.textContent = c.label;
  flagText.style.color = c.fg;
}

// ---- hydrate on connect / refresh ----
socket.on('state', ({ raceMode }) => {
  setFlagDisplay(raceMode || 'neutral');
});

// ---- live updates ----
socket.on('race-started', () => setFlagDisplay('safe'));
socket.on('race-mode-changed', (mode) => setFlagDisplay(mode));
socket.on('race-ended',    () => setFlagDisplay('finish'));
socket.on('race-finished', () => setFlagDisplay('finish'));

// ask for snapshot explicitly
socket.emit('get-state');

// initial paint
setFlagDisplay('neutral');
