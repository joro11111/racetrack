// Animation loop: integrates speed, updates position, laps, best lap, distance, and board
import {
  cars, trackPath, pathLen, baseSpeed, running, lastTs, modeSpeedFactor,
  setLastTs
} from './state.js';
import { socket } from './state.js';
import { renderBoard } from './board.js';

const LAP_METERS = 400;
let lastBoardRedraw = 0;

export function tick(now) {
  if (!running) return;

  const dt = Math.min((now - lastTs) / 1000, 0.05); // clamp for tab switches
  setLastTs(now);

  cars.forEach((car, carNo) => {
    // Combine multipliers: baseSpeed * modeSpeed * perCarBoost
    let next = car.progress + baseSpeed * modeSpeedFactor * car.speedMul * dt;

    // Lap cross (wrap at path end)
    if (next >= pathLen) {
      next -= pathLen;
      car.laps += 1;

      // Lap timing
      const thisLapMs = now - (car.lapStartTs ?? now);
      car.lapStartTs = now;
      if (car.bestLapMs == null || thisLapMs < car.bestLapMs) {
        car.bestLapMs = thisLapMs;
      }

      // UI + server
      const lapEl = document.getElementById(`lap-${carNo}`);
      if (lapEl) lapEl.textContent = `Lap ${car.laps}`;
      socket.emit('lap-ping', carNo);
    }
    car.progress = next;

    // Distance (laps plus partial)
    const frac = car.progress / pathLen; // 0..1
    car.distanceM = car.laps * LAP_METERS + frac * LAP_METERS;

    // Position the node along the path and orient forward
    const pt = trackPath.getPointAtLength(car.progress);
    const ahead = trackPath.getPointAtLength((car.progress + 2) % pathLen);
    const angle = Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180 / Math.PI;
    car.node.setAttribute('transform', `translate(${pt.x}, ${pt.y}) rotate(${angle})`);
  });

  // Throttle leaderboard DOM updates
  if (now - lastBoardRedraw > 150) {
    lastBoardRedraw = now;
    renderBoard();
  }

  requestAnimationFrame(tick);
}

