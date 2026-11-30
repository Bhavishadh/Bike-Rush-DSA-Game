# Setup, Running & Testing Guide

## Prerequisites
- **Java JDK 17+** (tested with OpenJDK 27)
- **Node.js 18+** (tested with Node.js v24.14.0)
- Modern WebGL-capable browser (Chrome, Edge, Firefox)

## Step 1: Install Frontend Dependencies
```powershell
cd frontend
npm.cmd install
```
This installs `three` inside `frontend/node_modules/three`, served locally by `frontend/server.js` via `<script type="importmap">` in `index.html`.

## Step 2: Compile & Test Java DSA Modules
Run the automated build and verification suite:
```powershell
cd <project-folder>
powershell -ExecutionPolicy Bypass -File java-dsa\scripts\build-and-test.ps1
```
This compiles all `.java` files into `java-dsa/out` and executes `com.bikerush.DsaVerificationTest`, verifying:
- `RaceHistoryManager` (`ArrayList`)
- `RaceEventQueue` (FIFO `Queue`)
- `RecentActionStack` (LIFO `Stack`)
- `RaceRankingQueue` (`PriorityQueue`)
- `RegistryStore` (`HashMap`)
- `LeaderboardSorter` (`MergeSort` & `QuickSort`)
- `TrackGraph` (`Dijkstra`, `BFS`, `DFS`)
- Live HTTP JSON endpoints on `BikeRushServer`

## Step 3: Run the Application
**Important:** Do not open `frontend/index.html` with VS Code Live Server. The game uses a local Three.js package and an ES-module import map; Live Server may serve the module from the wrong path, so the Play button will appear unresponsive. Use the included frontend server instead.

First, install the frontend dependency once from the project folder:
```powershell
cd frontend
npm.cmd install
cd ..
```

You can launch both servers with the helper script:
```powershell
powershell -ExecutionPolicy Bypass -File start-bike-rush.ps1
```
Or run them in two separate terminals:
- **Terminal 1 (Java DSA Backend on port 8080):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File java-dsa\scripts\run-server.ps1
  ```
- **Terminal 2 (Frontend Static Server on port 3000):**
  ```powershell
  cd frontend
  node server.js
  ```

Open **http://localhost:3000** in your browser (not the Live Server URL on port 5500). Confirm the top-right status badge displays **`Java DSA Engine: Connected`**.

## Step 4: Gameplay Verification Checklist
- **Home Screen**: Verify rotating 3D superbike, active bike card, Play, Leaderboard & History, Instructions, Settings, and Exit buttons.
- **Race Setup**: Select each of the 4 bikes (`Apex R1000`, `Vortex ZX-R`, `Phantom 675`, `Inferno V4`), change difficulty (`Rookie`, `Pro`, `Apex`), and toggle Graph Route algorithms (`Dijkstra Fastest`, `Dijkstra Shortest`, `BFS Fewest Sectors`).
- **In-Race Controls**:
  - `W` / `↑`: Accelerate
  - `S` / `↓`: Brake (tail light brightens)
  - `A` / `D` or `←` / `→`: Steer & lean
  - `Shift` / `Space`: Nitro Boost (twin exhaust flames + FOV surge)
  - `C`: Switch camera angle
  - `P` / `Esc`: Pause & Resume
  - `M`: Mute/Unmute procedural engine audio
- **Leaderboard & Telemetry**: After finishing or crashing, open Leaderboard & History to inspect MergeSort vs QuickSort rankings, ArrayList race history, LIFO Action Stack, and FIFO Event Queue.
