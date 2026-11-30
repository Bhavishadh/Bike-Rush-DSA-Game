# BIKE RUSH — 3D Motorcycle Racing Game

**BIKE RUSH** is a complete, browser-based 3D highway motorcycle racing game built from scratch with **Three.js, JavaScript (ES Modules), HTML5, CSS3, and Web Audio API** on the frontend, paired with a **pure Java Data Structures & Algorithms (DSA)** engine on the backend — with **zero database** (no MySQL, SQLite, Spring Boot, or PHP).

## Project Structure

```text
bike-rush/
├── frontend/                     # Browser 3D Game (Three.js + HTML + CSS + JS)
│   ├── package.json              # Three.js dependency & start script
│   ├── server.js                 # Zero-dependency Node.js static file server (port 3000)
│   ├── index.html                # Home screen, setup, HUD, modals, results
│   ├── css/styles.css            # Motorsport glassmorphic UI & gauges
│   └── js/
│       ├── main.js               # App controller & UI wiring
│       ├── config/gameConfig.js  # Bikes, difficulty tiers, CPU roster, defaults
│       ├── dsa/DsaBridge.js      # HTTP client to Java DSA API + localStorage fallback
│       ├── audio/AudioEngine.js  # Procedural Web Audio motorcycle & SFX synth
│       └── three/
│           ├── MeshFactory.js        # Detailed 3D bikes, riders, traffic, trees, gantries
│           ├── EnvironmentManager.js # Scrolling 4-lane highway, lamps, mountains, finish gate
│           └── RaceEngine.js         # Physics, steering/lean, nitro, AI, collisions, particles
├── java-dsa/                     # Pure Java 17+ / 27 DSA Engine (No frameworks, no DB)
│   ├── src/com/bikerush/
│   │   ├── model/                # BikeSpec, PlayerProfile, RaceRecord, RaceEvent, etc.
│   │   ├── dsa/                  # ArrayList, Queue, Stack, PriorityQueue, HashMap, Sort, Graph
│   │   ├── util/SimpleJson.java  # Zero-dependency JSON parser/serializer
│   │   └── server/BikeRushServer.java # JDK HttpServer REST bridge (port 8080)
│   ├── test/com/bikerush/
│   │   └── DsaVerificationTest.java   # Standalone unit & HTTP integration tests
│   └── scripts/
│       ├── build-and-test.ps1    # Compiles all Java sources & runs tests
│       └── run-server.ps1        # Starts BikeRushServer on port 8080
├── docs/
│   ├── DSA_ARCHITECTURE.md       # Detailed Java DSA design & JS integration guide
│   └── SETUP_AND_TESTING.md      # Step-by-step installation, run & test guide
├── start-bike-rush.ps1           # Convenience script to launch Java API + Frontend together
└── README.md
```

## Quick Start

1. **Install frontend dependency (`three`):**
   ```powershell
   cd frontend
   npm install
   ```
2. **Compile & verify Java DSA modules:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File java-dsa\scripts\build-and-test.ps1
   ```
3. **Start Java DSA Server (Terminal 1):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File java-dsa\scripts\run-server.ps1
   ```
4. **Start Frontend Server (Terminal 2):**
   ```powershell
   cd frontend
   node server.js
   ```
5. **Play:** Open `http://localhost:3000` in your browser!

For full architectural details and testing procedures, see [DSA_ARCHITECTURE.md](docs/DSA_ARCHITECTURE.md) and [SETUP_AND_TESTING.md](docs/SETUP_AND_TESTING.md).


## Important launch note
Do not open `frontend/index.html` with VS Code Live Server. Install dependencies with `cd frontend; npm.cmd install`, then start both services with `powershell -ExecutionPolicy Bypass -File start-bike-rush.ps1`. Open `http://localhost:3000`. The Java DSA API runs on port 8080.
