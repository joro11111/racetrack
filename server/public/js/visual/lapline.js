import { trackPath, lapLine, lapLineShadow, lapLabel } from './state.js';

export function positionLapLine() {
  const p0 = trackPath.getPointAtLength(0);
  const p1 = trackPath.getPointAtLength(6);

  const dx = p1.x - p0.x, dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;

  const half = 24;
  const x1 = p0.x - nx * half, y1 = p0.y - ny * half;
  const x2 = p0.x + nx * half, y2 = p0.y + ny * half;

  lapLine.setAttribute('x1', x1); lapLine.setAttribute('y1', y1);
  lapLine.setAttribute('x2', x2); lapLine.setAttribute('y2', y2);

  lapLineShadow.setAttribute('x1', x1); lapLineShadow.setAttribute('y1', y1);
  lapLineShadow.setAttribute('x2', x2); lapLineShadow.setAttribute('y2', y2);

  const labelOffset = 60;
  lapLabel.setAttribute('x', p0.x + nx * (half + labelOffset));
  lapLabel.setAttribute('y', p0.y + ny * (half + labelOffset));
}

export function initLapLine() {
  positionLapLine();
  window.addEventListener('resize', positionLapLine);
}
