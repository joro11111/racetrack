// helpers.js — Shared UI utilities
import { modePill } from './state.js';

/**
 * Convert seconds to a mm:ss clock string.
 * Example: 75 → "1:15"
 */
export const toClock = (totalSeconds) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

/**
 * Update the race mode pill text + styling.
 */
export const setModePill = (mode) => {
  const m = String(mode || '—').toLowerCase();
  modePill.textContent = `Mode: ${m.toUpperCase()}`;

  // Reset then apply class if valid
  modePill.classList.remove('safe', 'hazard', 'danger', 'finish');
  if (['safe', 'hazard', 'danger', 'finish'].includes(m)) {
    modePill.classList.add(m);
  }
};

// ---------------------------------------------------------------------------
// Display-only formatters (UI helpers)
// Keep ms/meters numeric in state/physics; format only for DOM rendering.
// ---------------------------------------------------------------------------

/**
 * Format a millisecond duration into seconds with 2 decimals.
 * Example: 1234 → "1.23s"
 */
export const fmtMs = (ms) => {
  if (ms == null || !isFinite(ms)) return '—';
  return (ms / 1000).toFixed(2) + 's';
};

/**
 * Format meters with one decimal place and unit.
 * Example: 42.42 → "42.4 m"
 */
export const fmtMeters = (m) => {
  if (m == null || !isFinite(m)) return '—';
  return m.toFixed(1) + ' m';
};
