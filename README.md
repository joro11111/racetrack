# 🏁 Beachside Racetrack System

A real-time system to manage and display race sessions at Beachside Racetrack.  
It handles race sessions, drivers, flags, timing, and live displays via Socket.IO.

---

## ✅ Getting Started

1. **Install dependencies** (first time only):
   ```bash
   npm install
   ```

2. **Start the server:**
   - Production mode (10-minute races):
     ```bash
     npm start
     ```
   - Development mode (1-minute races):
     ```bash
     npm run dev
     ```

3. Open in your browser:  
   **http://localhost:3333**

---

## 🧩 Interfaces

| Role / Screen       | Route               | Purpose                                       |
|---------------------|---------------------|-----------------------------------------------|
| **Front Desk**      | `/front-desk`       | Add/remove sessions, add drivers, assign/swap cars (drag & drop). Locked during races. |
| **Race Control**    | `/race-control`     | Safety officer panel: start races, change modes (Safe / Hazard / Danger / Finish), end sessions. |
| **Lap Line Tracker**| `/lap-line-tracker` | Observer panel: tap car numbers as cars cross the line. |
| **Leaderboard**     | `/leader-board`     | Displays live standings, laps, and fastest lap times. |
| **Next Race**       | `/next-race`        | Shows upcoming race and car assignments. |
| **Race Flags**      | `/race-flags`       | Big flag display (Safe, Hazard, Danger, Finish). |
| **Visual Lap**      | `/visual-lap`       | Animated live race visualization with cars, laps, boosts, and leaderboard. |

---

## 🔑 Access Keys (from `.env` file)

| Interface         | Route               | Key (default) |
|-------------------|---------------------|---------------|
| Front Desk        | `/front-desk`       | `1` |
| Race Control      | `/race-control`     | `1` |
| Lap Tracker       | `/lap-line-tracker` | `1` |
| Leaderboard       | `/leader-board`     | – |
| Next Race         | `/next-race`        | – |
| Flag Display      | `/race-flags`       | – |
| Visual Lap        | `/visual-lap`       | – |

---

## ⏱ Race Flow

1. **Front Desk** adds sessions and drivers. Drivers can be swapped between cars with drag & drop.  
2. **Race Control** (safety) starts the race, manages race modes, and ends sessions.  
3. **Lap Line Tracker** logs laps by tapping car numbers.  
4. **Leaderboard**, **Next Race**, **Race Flags**, and **Visual Lap** update live for spectators.  
5. At race end, the session auto-queues the next one (never auto-starts).

---

## ⚙️ Config

- `DEV=1` → races are **60s** (development)  
- Without `DEV=1` → races are **600s** (production)  
- You can override with `.env`:  
  ```env
  RACE_DURATION_SEC=120
  FINISH_DELAY_MS=3000
  ```
