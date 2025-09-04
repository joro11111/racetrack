import { BASE_LAP_SECONDS } from './config.js';
import { setBaseSpeed, pathLen } from './state.js';
import { initLapLine } from './lapline.js';
import { initGlobalBoost } from './boost.js';
import { initSockets } from './sockets.js';

// compute baseSpeed from actual track length
setBaseSpeed(pathLen / BASE_LAP_SECONDS);

// boot subsystems
initLapLine();
initGlobalBoost();
initSockets();
