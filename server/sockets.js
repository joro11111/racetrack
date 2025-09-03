require('dotenv').config();

// ✅ In-memory storage for race sessions
const raceSessions = [];
let sessionCounter = 1;

function assignNextCar(existingCars) {
  for (let i = 1; i <= 8; i++) {
    if (!existingCars.includes(i)) return i;
  }
  return null; // All 8 cars taken
}

let currentRaceIndex = 0;
let raceMode = null;
let raceTimer = null;
let raceTimeRemaining = 0;
let raceInProgress = false;
let carLapData = {}; // carNumber -> { lapCount, fastestLapTime, lastTimestamp }


module.exports = function(io) {
  io.on('connection', socket => {
    console.log('🔌 New client connected');

    socket.on('session-ended', () => {
    alert("✅ Race session ended. Prepare next race.");
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('timer').classList.add('hidden');
    });

    // End Session
    socket.on('end-session', () => {
    if (raceMode !== 'finish' || raceInProgress) return;

    // ⛔ Stop timer if it's somehow still running
    if (raceTimer) {
        clearInterval(raceTimer);
        raceTimer = null;
    }

    currentRaceIndex++;
    raceMode = 'danger';
    raceInProgress = false;
    io.emit('race-mode-changed', raceMode);
    io.emit('session-ended');

    console.log(`✅ Session ended. Ready for next race session.`);
    });


    //Start race
    socket.on('start-race', () => {
    if (raceInProgress || !raceSessions[currentRaceIndex]) return;

    raceInProgress = true;
    raceTimeRemaining = process.env.DEV ? 60 : 600; // 1 min in dev, 10 in prod
    raceMode = 'safe';

    io.emit('race-mode-changed', raceMode);
    io.emit('race-started', {
        session: raceSessions[currentRaceIndex],
        timeRemaining: raceTimeRemaining
    });

    // ✅ Initialize lap tracking
    carLapData = {};
    const cars = raceSessions[currentRaceIndex]?.drivers || [];
    const now = Date.now();
    cars.forEach(driver => {
        carLapData[driver.car] = {
        lapCount: 0,
        fastestLapTime: null,
        lastTimestamp: now
        };
    });

    // ✅ Start countdown timer
    raceTimer = setInterval(() => {
    if (raceMode === 'finish') {
        clearInterval(raceTimer);
        raceTimer = null;
        return;
    }

    raceTimeRemaining--;
    io.emit('timer-update', raceTimeRemaining);

    if (raceTimeRemaining <= 0) {
        clearInterval(raceTimer);
        raceTimer = null;
        raceMode = 'finish';
        raceInProgress = false;
        io.emit('race-mode-changed', raceMode);
        io.emit('race-ended');
    }
    }, 1000);
    });

    // Finish race
    socket.on('finish-race', () => {
    if (!raceInProgress) return;

    raceMode = 'finish';
    raceInProgress = false;
    io.emit('race-mode-changed', raceMode);
    io.emit('race-finished');

    // Stop timer
    if (raceTimer) {
        clearInterval(raceTimer);
        raceTimer = null;
    }
    });


    socket.on('race-finished', () => {
    // Clear client-side timer or display
    });


    // 🔐 Authentication
    socket.on('authenticate', ({ role, key }) => {
      const valid =
        (role === 'receptionist' && key === process.env.RECEPTIONIST_KEY) ||
        (role === 'safety' && key === process.env.SAFETY_KEY) ||
        (role === 'observer' && key === process.env.OBSERVER_KEY);

      if (valid) {
        socket.join(role);
        socket.emit('authenticated');
        console.log(`✅ Authenticated as ${role}`);
      } else {
        setTimeout(() => {
          socket.emit('auth-failed');
          console.log(`❌ Failed auth attempt for ${role}`);
        }, 500);
      }
    });

    // 💡 Get all race sessions
    socket.on('get-sessions', () => {
      socket.emit('sessions-data', raceSessions);
    });

    // ➕ Add a new session
    socket.on('add-session', () => {
      const newSession = {
        id: `session-${sessionCounter++}`,
        drivers: []
      };
      raceSessions.push(newSession);
      io.emit('sessions-data', raceSessions);
    });

    // ➖ Remove a session
    socket.on('remove-session', (sessionId) => {
      const index = raceSessions.findIndex(s => s.id === sessionId);
      if (index !== -1) {
        raceSessions.splice(index, 1);
        io.emit('sessions-data', raceSessions);
      }
    });

    // ➕ Add a driver to a session
    socket.on('add-driver', ({ sessionId, driverName }) => {
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session || session.drivers.some(d => d.name === driverName)) return;

      const existingCars = session.drivers.map(d => d.car);
      const assignedCar = assignNextCar(existingCars);
      if (assignedCar === null) return;

      session.drivers.push({ name: driverName, car: assignedCar });
      io.emit('sessions-data', raceSessions);
    });

    // ➖ Remove a driver from a session
    socket.on('remove-driver', ({ sessionId, driverName }) => {
      const session = raceSessions.find(s => s.id === sessionId);
      if (!session) return;

      session.drivers = session.drivers.filter(d => d.name !== driverName);
      io.emit('sessions-data', raceSessions);
    });

    // Handle lap-ping from lap-line-tracker
    socket.on('lap-ping', (carNumber) => {
      if (!raceInProgress || !carLapData[carNumber]) return;
      const now = Date.now();
      const carData = carLapData[carNumber];

      // Calculate lap time
      const lapTime = now - carData.lastTimestamp;
      carData.lastTimestamp = now;
      carData.lapCount += 1;

      // Update fastest lap
      if (!carData.fastestLapTime || lapTime < carData.fastestLapTime) {
        carData.fastestLapTime = lapTime;
      }

      // Emit lap update to all clients
      io.emit('lap-update', {
        car: carNumber,
        lap: carData.lapCount,
        fastestLapTime: carData.fastestLapTime
      });
    });

    // Toggle for ready lights
        socket.on('change-mode', (mode) => {
    const allowedModes = ['safe', 'hazard', 'danger', 'finish'];
    if (allowedModes.includes(mode)) {
        io.emit('race-mode-changed', mode);
        console.log(`🚦 Race mode changed to: ${mode}`);
    }
    });


  });
};
