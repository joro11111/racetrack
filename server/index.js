const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const path = require('path');
require('dotenv').config();

// ✅ Verify required access keys
const requiredKeys = ['RECEPTIONIST_KEY', 'SAFETY_KEY', 'OBSERVER_KEY'];
for (const key of requiredKeys) {
  if (!process.env[key]) {
    console.error(`❌ ERROR: Missing environment variable: ${key}`);
    process.exit(1);
  }
}

// ✅ Initialize Express and Socket.IO
const app = express();
const server = http.createServer(app);
const io = socketio(server);

// ✅ Serve static files from public
app.use(express.static(path.join(__dirname, 'public')));

// ✅ Setup routes (will add files later)
app.use('/front-desk', (req, res) => res.sendFile(path.join(__dirname, 'public/front-desk.html')));
app.use('/next-race', (req, res) => res.sendFile(path.join(__dirname, 'public/next-race.html')));
app.use('/race-control', (req, res) => res.sendFile(path.join(__dirname, 'public/race-control.html')));
app.use('/lap-line-tracker', (req, res) => res.sendFile(path.join(__dirname, 'public/lap-line-tracker.html')));
app.use('/race-flags', (req, res) => res.sendFile(path.join(__dirname, 'public/race-flags.html')));
app.use('/race-control', (req, res) => res.sendFile(path.join(__dirname, 'public/race-control.html')));
app.use('/lap-line-tracker', (req, res) => res.sendFile(path.join(__dirname, 'public/lap-line-tracker.html')));
app.use('/leader-board', (req, res) => res.sendFile(path.join(__dirname, 'public/leader-board.html')));

app.use('/home-page', (req, res) => res.sendFile(path.join(__dirname, 'public/home-page.html')));


// ✅ 404 fallback
app.use((req, res) => res.status(404).send('Not found'));

// ✅ Initialize socket logic
require('./sockets')(io);

// ✅ Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
