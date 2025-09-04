// Leaderboard renderer: Best Lap + Total Distance
import { cars } from './state.js';
import { fmtMs, fmtMeters } from './helpers.js';

const lbBody = document.getElementById('lbBody');

export function renderBoard() {
  if (!cars.size) {
    lbBody.innerHTML = `<tr><td colspan="3" style="padding:8px 4px;opacity:.7;">Waiting for race…</td></tr>`;
    return;
  }

  const rows = [];
  cars.forEach((c, carNo) => {
    rows.push({
      carNo,
      bestLapMs: c.bestLapMs ?? null,  // keep raw ms
      distanceM: c.distanceM ?? 0,     // keep raw meters
    });
  });

  // Sort: fastest best lap first; if none yet, fall back to distance
  rows.sort((a, b) => {
    if (a.bestLapMs == null && b.bestLapMs == null) return b.distanceM - a.distanceM;
    if (a.bestLapMs == null) return 1;
    if (b.bestLapMs == null) return -1;
    return a.bestLapMs - b.bestLapMs;
  });

  lbBody.innerHTML = rows.map(r => `
    <tr>
      <td>Car ${r.carNo}</td>
      <td>${fmtMs(r.bestLapMs)}</td>
      <td>${fmtMeters(r.distanceM)}</td>
    </tr>
  `).join('');
}
