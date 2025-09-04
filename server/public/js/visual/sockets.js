// sockets.js
import { MODE_SPEED } from './config.js';
import {
  socket, raceTimerEl, meta, pathLen,
  setRunning, setLastTs, setModeSpeedFactor, running, cars
} from './state.js';
import { toClock, setModePill } from './helpers.js';
import { buildCarsUI } from './ui.js';
import { tick } from './anim.js';

function applySnapshot({ raceInProgress, raceMode, timeRemaining, currentSession }) {
  if (raceMode) {
    setModePill(raceMode);
    setModeSpeedFactor(MODE_SPEED[raceMode] ?? MODE_SPEED.default);
  }

  if (typeof timeRemaining === 'number') {
    raceTimerEl.textContent = toClock(timeRemaining);
  }

  // Only build cars if we don't already have them (avoid wiping UI on return)
  if (raceInProgress && currentSession?.drivers?.length) {
    if (cars.size === 0) {
      meta.textContent = `Session ${currentSession.id} — ${currentSession.drivers.length} cars`;
      buildCarsUI(currentSession.drivers, pathLen);
    }
    if (!running) {
      setRunning(true);
      setLastTs(performance.now());
      requestAnimationFrame(tick);
    }
  } else {
    setRunning(false);
    meta.textContent = 'Waiting for race…';
  }
}

export function initSockets() {
  // Snapshot
  socket.on('state', applySnapshot);

  // Live events
  socket.on('race-started', ({ session }) => {
    meta.textContent = `Session ${session.id} — ${session.drivers.length} cars`;
    buildCarsUI(session.drivers, pathLen);
    setRunning(true);
    setLastTs(performance.now());
    requestAnimationFrame(tick);
  });

  socket.on('race-ended',    () => { setRunning(false); meta.textContent = 'Race ended.'; });
  socket.on('race-finished', () => { setRunning(false); meta.textContent = 'Race finished.'; });

  socket.on('race-mode-changed', (mode) => {
    setModePill(mode);
    setModeSpeedFactor(MODE_SPEED[mode] ?? MODE_SPEED.default);
  });

  socket.on('timer-update', (t) => { raceTimerEl.textContent = toClock(t); });

  // Request snapshot when connected/reconnected
  socket.on('connect', () => {
    socket.emit('get-state');
    setTimeout(() => socket.emit('get-state'), 300); // tiny retry
  });

  // Extra: if the tab comes back to foreground, re-sync
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      socket.emit('get-state');
    }
  });

  // (Optional) also re-sync after an automatic Socket.IO reconnection
  socket.io.on('reconnect', () => {
    socket.emit('get-state');
  });

  // (Keep if used elsewhere)
  socket.emit('get-sessions');
}
