# BIKE RUSH — Java DSA Architecture & Game Integration

## 1. Overview (Zero-Database In-Memory Design)

BIKE RUSH separates 3D rendering/physics (Three.js in the browser) from algorithmic state management (pure Java on the JVM). All game data is held **in memory** inside Java DSA structures and mirrored to `localStorage` on the browser so the game remains playable even if the Java server is offline.

No SQL databases, SQLite, Spring Boot, or PHP are used anywhere.

## 2. Java Data Structures & Algorithms

| Feature | Data Structure / Algorithm | Java Class | Complexity |
| :--- | :--- | :--- | :--- |
| **Race History** | `ArrayList<RaceRecord>` | `RaceHistoryManager` | Append $O(1)$, Filter $O(n)$ |
| **Race Events** | `Queue<RaceEvent>` (`LinkedList` FIFO) | `RaceEventQueue` | Enqueue/Poll $O(1)$ |
| **Recent Actions** | `Stack<PlayerAction>` (LIFO) | `RecentActionStack` | Push/Pop/Peek $O(1)$ |
| **Live Standings** | `PriorityQueue<RacerState>` (Heap) | `RaceRankingQueue` | Offer/Poll $O(\log k)$ |
| **Bikes & Players** | `HashMap<String, BikeSpec>` & `HashMap<String, PlayerProfile>` | `RegistryStore` | Lookup/Update $O(1)$ avg |
| **Leaderboard Ranking** | Custom **Merge Sort** & **Quick Sort** | `LeaderboardSorter` | $O(n \log n)$ |
| **Track Navigation** | Weighted Directed **Graph** (**Dijkstra**, **BFS**, **DFS**) | `TrackGraph` | Dijkstra $O((V+E)\log V)$, BFS $O(V+E)$ |

## 3. How Java Communicates With the Three.js Browser Game

1. **Pure JDK HTTP + JSON Bridge (`BikeRushServer.java`)**:
   - Uses `com.sun.net.httpserver.HttpServer` (built into standard JDK) on `http://localhost:8080/api`.
   - Uses `SimpleJson.java` for zero-dependency JSON parsing and serialization.
   - Enables CORS headers (`Access-Control-Allow-Origin: *`) so the frontend (`http://localhost:3000`) can communicate directly via `fetch()`.

2. **REST Endpoint Mapping**:
   - `GET /api/health` — Live status & DSA structure sizes.
   - `GET /api/bikes` — Fetches bikes from `RegistryStore` (`HashMap`).
   - `GET /api/track/graph` & `GET /api/track/path?from=start-gate&to=neon-finish&mode=fastest|shortest|bfs|all` — Computes optimal highway routes using Dijkstra, BFS, or DFS on `TrackGraph`.
   - `POST /api/rankings` — Sends player + CPU telemetry to `RaceRankingQueue` (`PriorityQueue`) and receives ordered standings & meter gaps.
   - `POST /api/events` & `GET /api/events` — Enqueues & inspects FIFO telemetry events (`NEAR_MISS`, `OVERTAKE`, `COLLISION`).
   - `POST /api/actions` & `GET /api/actions` — Pushes & retrieves recent maneuvers from LIFO `RecentActionStack`.
   - `POST /api/history` & `GET /api/history` — Stores finished/crashed race records in `RaceHistoryManager` (`ArrayList`) and updates `PlayerProfile` (`HashMap`).
   - `GET /api/leaderboard?sort=score|speed|time&algo=mergesort|quicksort` — Runs custom `MergeSort` or `QuickSort` in `LeaderboardSorter`.

3. **Frontend Bridge (`DsaBridge.js`)**:
   - On startup, `DsaBridge.checkHealth()` probes `/api/health`.
   - When connected, the top-right pill shows **`Java DSA Engine: Connected`**, and all DSA operations route directly to `BikeRushServer`.
   - If the Java server is stopped or unreachable, `DsaBridge` seamlessly mirrors operations in memory + `localStorage` so the game never crashes.
