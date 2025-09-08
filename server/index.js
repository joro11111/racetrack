const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const path = require('path');
require('dotenv').config();

// Require the 3 access keys
const requiredKeys = ['RECEPTIONIST_KEY', 'SAFETY_KEY', 'OBSERVER_KEY'];
for (const key of requiredKeys) {
  if (!process.env[key]) {
    console.error(`❌ ERROR: Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
const server = http.createServer(app);
const io = socketio(server);

// Serve everything in /public
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.get('/', (req, res) => res.redirect('/home-page')); // default landing
app.get('/home-page',        (req, res) => res.sendFile(path.join(__dirname, 'public/home-page.html')));
app.get('/front-desk',       (req, res) => res.sendFile(path.join(__dirname, 'public/front-desk.html')));
app.get('/next-race',        (req, res) => res.sendFile(path.join(__dirname, 'public/next-race.html')));
app.get('/race-control',     (req, res) => res.sendFile(path.join(__dirname, 'public/race-control.html')));
app.get('/lap-line-tracker', (req, res) => res.sendFile(path.join(__dirname, 'public/lap-line-tracker.html')));
app.get('/leader-board',     (req, res) => res.sendFile(path.join(__dirname, 'public/leader-board.html')));
app.get('/race-flags',       (req, res) => res.sendFile(path.join(__dirname, 'public/race-flags.html')));
app.get('/visual-lap',       (req, res) => res.sendFile(path.join(__dirname, 'public/visual-lap.html')));

// 404
app.use((req, res) => res.status(404).send('Not found'));

// Sockets
require('./sockets')(io);

const PORT = process.env.PORT || 3333;
const HOST = '0.0.0.0'; // Listen on all network interfaces

server.listen(PORT, HOST, () => {
  console.log(`🚀 Server running on http://${HOST === '0.0.0.0' ? 'your-local-ip' : HOST}:${PORT}`);
});
