// server/sockets.js
require('dotenv').config();

const DEV = process.env.DEV === '1';
const RACE_DURATION_SEC = Number(
  process.env.RACE_DURATION_SEC || (DEV ? 60 : 600)
); // 60s in dev, 600s in prod by default

const FINISH_DELAY_MS = Number(process.env.FINISH_DELAY_MS || 3000);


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


    // ========= SESSIONS =========
    socket.on('get-sessions', () => socket.emit('sessions-data', raceSessions));

    socket.on('add-session', () => {
      if (raceInProgress) return; // 🔒 no edits during race
      const newSession = { id: `session-${sessionCounter++}`, drivers: [] };
      raceSessions.push(newSession);
      io.emit('sessions-data', raceSessions);
    });

    socket.on('remove-session', (sessionId) => {
      if (raceInProgress) return; // 🔒 no edits during race
      const index = raceSessions.findIndex(s => s.id === sessionId);
      if (index !== -1) {
        raceSessions.splice(index, 1);
        io.emit('sessions-data', raceSessions);
      }
    });

    socket.on('add-driver', ({ sessionId, driverName }) => {
      if (raceInProgress) return; // 🔒 no edits during race
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session || session.drivers.some(d => d.name === driverName)) return;

      const existingCars = session.drivers.map(d => d.car);
      const assignedCar = assignNextCar(existingCars);
      if (assignedCar == null) return;

      session.drivers.push({ name: driverName, car: assignedCar });
      io.emit('sessions-data', raceSessions);
    });

    socket.on('remove-driver', ({ sessionId, driverName }) => {
      if (raceInProgress) return; // 🔒 no edits during race
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session) return;
      session.drivers = session.drivers.filter(d => d.name !== driverName);
      io.emit('sessions-data', raceSessions);
    });

// ✅ handle car change / swap
socket.on('set-driver-car', ({ sessionId, driverName, car }) => {
  if (raceInProgress) return; // lock during race

  const session = raceSessions.find(s => s.id === sessionId);
  if (!session) return;

  const target = session.drivers.find(d => d.name === driverName);
  if (!target) return;

  const newCar = Number(car);
  if (!Number.isInteger(newCar) || newCar < 1 || newCar > 8) return;

  const occupant = session.drivers.find(d => d.car === newCar);

  if (!occupant || occupant.name === driverName) {
    // free slot or same car
    target.car = newCar;
  } else {
    // swap cars
    const oldCar = target.car;
    target.car = newCar;
    occupant.car = oldCar;
  }

  io.emit('sessions-data', raceSessions); // push update to all clients
});


    // ========= RACE CONTROL =========
socket.on('start-race', () => {
  const active = raceSessions[currentRaceIndex];
  if (raceInProgress || !active) return;

  raceInProgress = true;
  raceTimeRemaining = RACE_DURATION_SEC;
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
    if (raceMode === 'finish') { // safety: stop ticking if manually finished
      clearInterval(raceTimer); raceTimer = null;
      return;
    }

    raceTimeRemaining--;
    io.emit('timer-update', raceTimeRemaining);

    // 🔻 ADD THIS ZERO-CHECK BLOCK HERE
if (raceTimeRemaining <= 0) {
  clearInterval(raceTimer); raceTimer = null;
  raceMode = 'finish';
  raceInProgress = false;
  io.emit('race-mode-changed', raceMode);
  io.emit('race-ended');

  // show FINISH for 3s before queuing Session 2
  setTimeout(() => advanceToNextSession(io), FINISH_DELAY_MS);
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

  setTimeout(() => advanceToNextSession(io), FINISH_DELAY_MS);
});



socket.on('end-session', () => {
  // Stop any timer if running
  if (raceTimer) { clearInterval(raceTimer); raceTimer = null; }

  // Force Finish state if we aren't there yet (idempotent)
  raceInProgress = false;
  raceMode = 'finish';
  io.emit('race-mode-changed', raceMode);
  io.emit('race-finished'); // ok to emit even if already finished

  // After showing FINISH briefly, queue next session
  setTimeout(() => advanceToNextSession(io), FINISH_DELAY_MS);
});




function advanceToNextSession(io) {
  if (raceSessions.length && currentRaceIndex >= 0 && currentRaceIndex < raceSessions.length) {
    raceSessions.splice(currentRaceIndex, 1);
  }
  currentRaceIndex = 0;

  raceInProgress = false;
  raceMode = 'danger';          // idle; won't auto-start
  carLapData = {};
  raceTimeRemaining = 0;

  const nextCurrent = raceSessions[currentRaceIndex] || null;

  io.emit('race-mode-changed', raceMode);
  io.emit('sessions-data', raceSessions);
  io.emit('session-ended', { currentSession: nextCurrent });

  // broadcast fresh snapshot (passing io here intentionally broadcasts)
  pushStateTo(io);
}




    socket.on('change-mode', (mode) => {
      const allowed = ['safe', 'hazard', 'danger', 'finish'];
      if (!allowed.includes(mode)) return;
      raceMode = mode;
      io.emit('race-mode-changed', mode);
    });

    // ========= GLOBAL BOOST (visual lap sync only) =========
    socket.on('time-boost-start', () => {
      io.emit('time-boost', true);
    });
    socket.on('time-boost-stop', () => {
      io.emit('time-boost', false);
    });

    // ========= LAPS =========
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

