export const socket = io();

// DOM
export const carsPanel   = document.getElementById('carsPanel');
export const legend      = document.getElementById('legend');
export const meta        = document.getElementById('meta');
export const raceTimerEl = document.getElementById('raceTimer');
export const modePill    = document.getElementById('modePill');
export const boostAllBtn = document.getElementById('boostAllBtn');

// SVG
export const svg       = document.getElementById('track-svg');
export const carsLayer = document.getElementById('carsLayer');
export const trackPath = document.getElementById('trackPath');
export const lapLine   = document.getElementById('lapLine');
export const lapLineShadow = document.getElementById('lapLineShadow');
export const lapLabel  = document.getElementById('lapLabel');

// Runtime
export const cars = new Map(); // carNo -> { driver, color, node, progress, speedMul, laps }
export let pathLen = trackPath.getTotalLength();
export let baseSpeed = 0;           // set in app.js
export let running = false;
export let lastTs  = performance.now();
export let globalBoostActive = false;
export let modeSpeedFactor = 1;

// setters
export const setBaseSpeed       = v => { baseSpeed = v; };
export const setRunning         = v => { running = v; };
export const setLastTs          = v => { lastTs = v; };
export const setGlobalBoost     = v => { globalBoostActive = !!v; };
export const setModeSpeedFactor = v => { modeSpeedFactor = v; };

