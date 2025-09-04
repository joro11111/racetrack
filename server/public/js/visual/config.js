export const BASE_LAP_SECONDS = 60;   // 1 lap = 60s
export const BOOST_MULTIPLIER  = 10;  // 10× while held

// Global speed factor by race mode
export const MODE_SPEED = {
  safe:   1,
  hazard: 0.5,  // 2× slower
  danger: 0.2,  // 5× slower
  finish: 0,    // stop
  default: 1
};

export const COLORS = [
  '#ff5252', '#448aff', '#00e676', '#ffd740',
  '#00e5ff', '#ff9800', '#b388ff', '#ff6e40',
];
