// Visual UI: build car nodes, cards, legend; start everyone at the finish line
import { BOOST_MULTIPLIER, COLORS } from './config.js';
import {
  carsPanel, legend, cars, carsLayer, globalBoostActive, trackPath
} from './state.js';
import { renderBoard } from './board.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const nowTs = () => performance.now();
const svgEl = (tag) => document.createElementNS(SVG_NS, tag);

export function buildCarsUI(drivers) {
  // reset UI + state
  carsPanel.innerHTML = '';
  legend.innerHTML = '';
  carsLayer.innerHTML = '';
  cars.clear();

  const t0 = nowTs();

  drivers.forEach((d) => {
    const carNo = d.car;
    const color = COLORS[(carNo - 1) % COLORS.length];

    // --- SVG node (car) ---
    const g = svgEl('g');
    const circle = svgEl('circle');
    circle.setAttribute('r', 12);
    circle.setAttribute('cx', 0);
    circle.setAttribute('cy', 0);
    circle.setAttribute('fill', color);
    circle.setAttribute('class', 'car');
    g.appendChild(circle);
    carsLayer.appendChild(g);

    // --- State: start exactly at finish line (progress = 0) ---
    cars.set(carNo, {
      driver: d.name,
      color,
      node: g,
      progress: 0,
      speedMul: globalBoostActive ? BOOST_MULTIPLIER : 1,
      laps: 0,
      lapStartTs: t0,   // start timing now
      bestLapMs: null,  // fastest lap (ms)
      distanceM: 0,     // total distance (m)
    });

    // Place immediately at progress=0 so it shows in the right spot before first tick
    const pt = trackPath.getPointAtLength(0);
    const ahead = trackPath.getPointAtLength(2); // small lookahead to orient the car
    const angle = Math.atan2(ahead.y - pt.y, ahead.x - pt.x) * 180 / Math.PI;
    g.setAttribute('transform', `translate(${pt.x}, ${pt.y}) rotate(${angle})`);

    // --- Control card ---
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="row">
        <div class="pill"><span class="dot" style="background:${color}"></span>Car ${carNo}</div>
        <div class="meta" id="lap-${carNo}">Lap 0</div>
      </div>
      <button class="boost" id="boost-${carNo}" title="Press & hold to boost">⚡ Boost</button>
    `;
    carsPanel.appendChild(card);

    // --- Legend item ---
    const li = document.createElement('div');
    li.className = 'legend-item';
    li.innerHTML = `<span class="dot" style="background:${color}"></span><span>${d.name} — Car ${carNo}</span>`;
    legend.appendChild(li);

    // --- Per-car boost handlers ---
    const boostBtn = card.querySelector(`#boost-${carNo}`);
    const startBoost = () => { const c = cars.get(carNo); if (c) c.speedMul = BOOST_MULTIPLIER; };
    const stopBoost  = () => { const c = cars.get(carNo); if (c) c.speedMul = globalBoostActive ? BOOST_MULTIPLIER : 1; };

    boostBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      boostBtn.setPointerCapture(e.pointerId);
      startBoost();
    });
    boostBtn.addEventListener('pointerup',     stopBoost);
    boostBtn.addEventListener('pointercancel', stopBoost);
    boostBtn.addEventListener('pointerleave',  stopBoost);
    boostBtn.addEventListener('contextmenu',  (e) => e.preventDefault());
  });

  // Initial board render
  renderBoard();
}
