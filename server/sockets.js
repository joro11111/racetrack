// server/sockets.js
require('dotenv').config();

const DEV = process.env.DEV === '1';

// ===== In-memory storage =====
const raceSessions = [];
let sessionCounter = 1;

function assignNextCar(existingCars) {
  for (let i = 1; i <= 8; i++) if (!existingCars.includes(i)) return i;
  return null;
}

let currentRaceIndex = 0;
let raceMode = null;
let raceTimer = null;
let raceTimeRemaining = 0;
let raceInProgress = false;
let carLapData = {}; // car -> { lapCount, fastestLapTime, lastTimestamp }

// (Optional) simple auth state — keep if you use keys; harmless if not
const authState = new Map();
const MAX_FAILS = 3;

module.exports = function (io) {
  io.on('connection', (socket) => {
    // Send a snapshot so late-joining displays have context (optional)
    pushStateTo(socket);

    socket.on('get-state', () => pushStateTo(socket));

    // ========= AUTH (optional) =========
    socket.on('authenticate', ({ role, key, clientId }) => {
      const ROLE_KEYS = {
        receptionist: process.env.RECEPTIONIST_KEY,
        safety:       process.env.SAFETY_KEY,
        observer:     process.env.OBSERVER_KEY,
        admin:        process.env.ADMIN_KEY,
      };

      if (!clientId) {
        return setTimeout(() => socket.emit('auth-failed', { remaining: MAX_FAILS }), 500);
      }

      const state = authState.get(clientId) || { failed: 0, locked: false };
      if (state.locked) return setTimeout(() => socket.emit('auth-locked'), 500);

      const ok = ROLE_KEYS[role] && key === ROLE_KEYS[role];
      if (ok) {
        socket.join(role);
        authState.set(clientId, { failed: 0, locked: false });
        socket.emit('authenticated', { role });
        return;
      }

      const failed = (state.failed || 0) + 1;
      const locked = failed >= MAX_FAILS;
      authState.set(clientId, { failed, locked, lastRole: role });

      setTimeout(() => {
        if (locked) socket.emit('auth-locked');
        else socket.emit('auth-failed', { remaining: MAX_FAILS - failed });
      }, 500);
    });

    socket.on('auth-check', (clientId) => {
      const state = authState.get(clientId) || { failed: 0, locked: false };
      const remaining = Math.max(0, MAX_FAILS - (state.failed || 0));
      socket.emit('auth-status', { locked: !!state.locked, remaining });
    });

    socket.on('admin-get-locked', () => {
      if (!socket.rooms.has('admin')) return;
      const list = [];
      for (const [id, st] of authState.entries()) {
        if (st.locked) list.push({ clientId: id, failed: st.failed, lastRole: st.lastRole || null });
      }
      socket.emit('auth-locked-list', list);
    });

    socket.on('admin-unlock', (clientId) => {
      if (!socket.rooms.has('admin')) return;
      const st = authState.get(clientId);
      if (st) authState.set(clientId, { failed: 0, locked: false });
      socket.emit('admin-unlocked', { clientId });
      io.emit('auth-unlocked', { clientId });
    });

    // ========= SESSIONS (matches client emit: 'get-sessions') =========
    socket.on('get-sessions', () => socket.emit('sessions-data', raceSessions));

    socket.on('add-session', () => {
      const newSession = { id: `session-${sessionCounter++}`, drivers: [] };
      raceSessions.push(newSession);
      io.emit('sessions-data', raceSessions);
    });

    socket.on('remove-session', (sessionId) => {
      const index = raceSessions.findIndex(s => s.id === sessionId);
      if (index !== -1) {
        raceSessions.splice(index, 1);
        io.emit('sessions-data', raceSessions);
      }
    });

    socket.on('add-driver', ({ sessionId, driverName }) => {
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session || session.drivers.some(d => d.name === driverName)) return;

      const existingCars = session.drivers.map(d => d.car);
      const assignedCar = assignNextCar(existingCars);
      if (assignedCar == null) return;

      session.drivers.push({ name: driverName, car: assignedCar });
      io.emit('sessions-data', raceSessions);
    });

    socket.on('remove-driver', ({ sessionId, driverName }) => {
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session) return;
      session.drivers = session.drivers.filter(d => d.name !== driverName);
      io.emit('sessions-data', raceSessions);
    });

    // ========= RACE CONTROL (matches client listeners) =========
    socket.on('start-race', () => {
      const active = raceSessions[currentRaceIndex];
      if (raceInProgress || !active) return;

      raceInProgress = true;
      raceTimeRemaining = DEV ? 60 : 600; // 1 min dev, 10 min prod
      raceMode = 'safe';

      // init lap store
      carLapData = {};
      const now = Date.now();
      (active.drivers || []).forEach(({ car }) => {
        carLapData[car] = { lapCount: 0, fastestLapTime: null, lastTimestamp: now };
      });

      io.emit('race-mode-changed', raceMode);
      io.emit('race-started', { session: active, timeRemaining: raceTimeRemaining });

      raceTimer = setInterval(() => {
        if (raceMode === 'finish') { clearInterval(raceTimer); raceTimer = null; return; }
        raceTimeRemaining--;
        io.emit('timer-update', raceTimeRemaining);

        if (raceTimeRemaining <= 0) {
          clearInterval(raceTimer); raceTimer = null;
          raceMode = 'finish'; raceInProgress = false;
          io.emit('race-mode-changed', raceMode);
          io.emit('race-ended');
        }
      }, 1000);
    });

    socket.on('finish-race', () => {
      if (!raceInProgress) return;
      raceMode = 'finish';
      raceInProgress = false;
      io.emit('race-mode-changed', raceMode);
      io.emit('race-finished');
      if (raceTimer) { clearInterval(raceTimer); raceTimer = null; }
    });

  socket.on('end-session', () => {
  // Must be in finish mode and not running
  if (raceMode !== 'finish' || raceInProgress) return;

  // Stop any timer just in case
  if (raceTimer) { clearInterval(raceTimer); raceTimer = null; }

  // Remove the finished session
  if (raceSessions.length === 0 || currentRaceIndex < 0 || currentRaceIndex >= raceSessions.length) {
    // Nothing to remove; reset state
    currentRaceIndex = 0;
  } else {
    raceSessions.splice(currentRaceIndex, 1);
    // currentRaceIndex now points at the next session naturally,
    // but clamp it in case we removed the last one
    if (currentRaceIndex >= raceSessions.length) {
      currentRaceIndex = Math.max(0, raceSessions.length - 1);
    }
  }

  // Transition state to "not running, waiting"
  raceMode = 'danger'; // or 'safe' if you prefer “ready to start”
  raceInProgress = false;

  const nextCurrent = raceSessions[currentRaceIndex] || null;

  // Broadcast updates
  io.emit('race-mode-changed', raceMode);
  io.emit('sessions-data', raceSessions);
  io.emit('session-ended', { currentSession: nextCurrent });

  // Optional: push a full state snapshot so late listeners stay synced
  pushStateTo(io);
});



    socket.on('change-mode', (mode) => {
      const allowed = ['safe', 'hazard', 'danger', 'finish'];
      if (!allowed.includes(mode)) return;
      raceMode = mode;
      io.emit('race-mode-changed', mode);
    });

    // ========= GLOBAL BOOST (this is what your client expects) =========
    socket.on('time-boost-start', () => {
      io.emit('time-boost', true);  // client listens and applies BOOST_MULTIPLIER
    });
    socket.on('time-boost-stop', () => {
      io.emit('time-boost', false);
    });

    // ========= LAPS (client emits lap-ping; optional echo) =========
    socket.on('lap-ping', (carNumber) => {
      if (!raceInProgress || !carLapData[carNumber]) return;
      const now = Date.now();
      const car = carLapData[carNumber];

      const lapMs = now - car.lastTimestamp;
      car.lastTimestamp = now;
      car.lapCount += 1;

      if (!car.fastestLapTime || lapMs < car.fastestLapTime) {
        car.fastestLapTime = lapMs;
      }

      // Broadcast so any other dashboards can update if they want
      io.emit('lap-update', {
        car: carNumber,
        lap: car.lapCount,
        fastestLapTime: car.fastestLapTime,
      });
    });
  });

  function pushStateTo(socket) {
    socket.emit('state', {
      raceInProgress,
      raceMode,
      timeRemaining: raceTimeRemaining,
      carLapData,
      currentSession: raceSessions[currentRaceIndex] || null,
    });
  }
};
