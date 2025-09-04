import { BOOST_MULTIPLIER } from './config.js';
import { socket, boostAllBtn, cars, setGlobalBoost } from './state.js';

function applyGlobalBoost(on) {
  setGlobalBoost(on);
  cars.forEach(c => c.speedMul = on ? BOOST_MULTIPLIER : 1);
  socket.emit(on ? 'time-boost-start' : 'time-boost-stop');
}

export function initGlobalBoost() {
  boostAllBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); boostAllBtn.setPointerCapture(e.pointerId);
    applyGlobalBoost(true);
  });
  boostAllBtn.addEventListener('pointerup',    () => applyGlobalBoost(false));
  boostAllBtn.addEventListener('pointercancel',() => applyGlobalBoost(false));
  boostAllBtn.addEventListener('pointerleave', () => applyGlobalBoost(false));

  socket.on('time-boost', (on) => {
    setGlobalBoost(!!on);
    cars.forEach(c => c.speedMul = on ? BOOST_MULTIPLIER : 1);
  });
}
