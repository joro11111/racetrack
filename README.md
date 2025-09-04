# 🏁 How to Use the Beachside Racetrack System

This is a real-time system to manage and display race sessions at Beachside Racetrack.

---

## ✅ How to Start the System

1. **Install everything (only once):**
   ```bash
   npm install
   ```

2. **Start the server:**
   - For full 10-minute races:
     ```bash
     npm start
     ```
   - For fast testing (1-minute races):
     ```bash
     npm run dev
     ```

3. The system runs at:  
   **http://localhost:3000**

---

## 🧪 How to Run a Full Race

1. **Go to** `/front-desk`  
   → Add a session  
   → Add 1–8 drivers (cars are assigned automatically)  
   → Access key: `1`

2. **Open** `/race-control`  
   → Access key: `1`  
   → Click **Start Race**  
   → Change race mode (Safe, Hazard, Danger, Finish)  
   → Press **Finish**  
   → Press **End Session**

3. **Open** `/lap-line-tracker`  
   → Access key: `1`  
   → Tap the car buttons as cars cross the line

4. **Open** `/leader-board`  
   → See live lap times and fastest laps

5. **Open** `/next-race`  
   → Drivers see what car they’re in

6. **Open** `/race-flags`  
   → Big flag display updates in real-time

---

## 🔑 Access Keys (from `.env` file)

| Interface         | Route               | Key |
|------------------|---------------------|-----|
| Front Desk       | `/front-desk`       | `1` |
| Race Control     | `/race-control`     | `1` |
| Lap Tracker      | `/lap-line-tracker` | `1` |
| Leaderboard      | `/leader-board`     | –   |
| Next Race        | `/next-race`        | –   |
| Flag Display     | `/race-flags`       | –   |