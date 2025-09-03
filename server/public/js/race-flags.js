const socket = io();
const flagText = document.getElementById('flagText');
document.getElementById('fullscreen-btn').addEventListener('click', () => {
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
});

function setFlagDisplay(mode) {
  document.body.style.backgroundColor = {
    safe: 'green', hazard: 'yellow', danger: 'red', finish: 'white'
  }[mode] || 'black';

  flagText.innerText = {
    safe: 'Safe', hazard: 'Hazard', danger: 'Danger', finish: 'Finish'
  }[mode] || 'Unknown';

  flagText.style.color = (mode === 'finish') ? 'black' : 'white';
}

socket.on('race-mode-changed', setFlagDisplay);
