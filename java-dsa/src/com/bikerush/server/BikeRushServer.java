package com.bikerush.server;

import com.bikerush.dsa.LeaderboardSorter;
import com.bikerush.dsa.LeaderboardSorter.Algorithm;
import com.bikerush.dsa.LeaderboardSorter.SortBy;
import com.bikerush.dsa.RaceEventQueue;
import com.bikerush.dsa.RaceHistoryManager;
import com.bikerush.dsa.RaceRankingQueue;
import com.bikerush.dsa.RaceRankingQueue.RankedRacer;
import com.bikerush.dsa.RecentActionStack;
import com.bikerush.dsa.RegistryStore;
import com.bikerush.dsa.TrackGraph;
import com.bikerush.dsa.TrackGraph.PathResult;
import com.bikerush.model.BikeSpec;
import com.bikerush.model.LeaderboardEntry;
import com.bikerush.model.PlayerAction;
import com.bikerush.model.PlayerProfile;
import com.bikerush.model.RaceEvent;
import com.bikerush.model.RaceRecord;
import com.bikerush.model.RacerState;
import com.bikerush.model.TrackEdge;
import com.bikerush.model.TrackNode;
import com.bikerush.util.SimpleJson;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;

/**
 * Pure Java HTTP API server (JDK HttpServer) exposing BIKE RUSH in-memory DSA modules.
 * No database, no Spring Boot, no external frameworks.
 */
public class BikeRushServer {

    private final int port;
    private final RegistryStore registry = new RegistryStore();
    private final RaceHistoryManager historyManager = new RaceHistoryManager();
    private final RaceEventQueue eventQueue = new RaceEventQueue();
    private final RecentActionStack actionStack = new RecentActionStack();
    private final RaceRankingQueue rankingQueue = new RaceRankingQueue();
    private final TrackGraph trackGraph = new TrackGraph();
    private HttpServer server;

    public BikeRushServer(int port) {
        this.port = port;
        seedDemoHistory();
    }

    private void seedDemoHistory() {
        long now = System.currentTimeMillis();
        historyManager.addRecord(new RaceRecord(
                "seed-1", "cpu-kairo", "Kairo Vance", "vortex-zxr", "Vortex ZX-R",
                "Pro", "Sunset Viaduct -> Neon Finish", 14850, 5.20, 329, 76.4, 1, 4, 9, "FINISHED", now - 7200_000L));
        historyManager.addRecord(new RaceRecord(
                "seed-2", "cpu-elena", "Elena Frost", "apex-r1000", "Apex R1000",
                "Pro", "Coastal -> Pine Ridge -> Canyon", 13200, 4.70, 308, 81.2, 2, 4, 7, "FINISHED", now - 5400_000L));
        historyManager.addRecord(new RaceRecord(
                "seed-3", "cpu-blaze", "Blaze Tanaka", "inferno-v4", "Inferno V4",
                "Apex", "Alpine Overpass Sprint", 16400, 5.60, 336, 74.1, 1, 4, 12, "FINISHED", now - 3600_000L));
        historyManager.addRecord(new RaceRecord(
                "seed-4", "player-1", "Rider One", "phantom-675", "Phantom 675",
                "Rookie", "Coastal Tollgate -> Apex Plaza", 9850, 4.10, 284, 88.5, 2, 4, 5, "FINISHED", now - 1800_000L));
    }

    public void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress(port), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));

        server.createContext("/api/health", wrap(this::handleHealth));
        server.createContext("/api/bikes", wrap(this::handleBikes));
        server.createContext("/api/players", wrap(this::handlePlayers));
        server.createContext("/api/history", wrap(this::handleHistory));
        server.createContext("/api/leaderboard", wrap(this::handleLeaderboard));
        server.createContext("/api/events/process", wrap(this::handleProcessEvents));
        server.createContext("/api/events", wrap(this::handleEvents));
        server.createContext("/api/actions/pop", wrap(this::handlePopAction));
        server.createContext("/api/actions", wrap(this::handleActions));
        server.createContext("/api/rankings", wrap(this::handleRankings));
        server.createContext("/api/track/graph", wrap(this::handleTrackGraph));
        server.createContext("/api/track/path", wrap(this::handleTrackPath));

        server.start();
    }

    public void stop() {
        if (server != null) {
            server.stop(0);
        }
    }

    public int getPort() {
        return server != null ? server.getAddress().getPort() : port;
    }

    private interface ApiHandler {
        void handle(HttpExchange exchange) throws IOException;
    }

    private HttpHandler wrap(ApiHandler handler) {
        return exchange -> {
            addCorsHeaders(exchange);
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
                return;
            }
            try {
                handler.handle(exchange);
            } catch (IllegalArgumentException e) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("error", e.getMessage());
                sendJson(exchange, 400, err);
            } catch (Exception e) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("error", e.getMessage() != null ? e.getMessage() : "Internal server error");
                sendJson(exchange, 500, err);
            }
        };
    }

    private void handleHealth(HttpExchange ex) throws IOException {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", "UP");
        res.put("engine", "BIKE RUSH Pure Java DSA Server");
        res.put("storage", "In-Memory (No Database)");
        Map<String, Object> modules = new LinkedHashMap<>();
        modules.put("historyArrayListSize", historyManager.size());
        modules.put("pendingEventQueueSize", eventQueue.pendingCount());
        modules.put("actionStackSize", actionStack.size());
        modules.put("bikesHashMapSize", registry.getAllBikes().size());
        modules.put("playersHashMapSize", registry.getAllPlayers().size());
        modules.put("trackGraphNodes", trackGraph.getNodes().size());
        modules.put("trackGraphEdges", trackGraph.getAllEdges().size());
        res.put("dsaModules", modules);
        sendJson(ex, 200, res);
    }

    private void handleBikes(HttpExchange ex) throws IOException {
        List<Map<String, Object>> list = new ArrayList<>();
        for (BikeSpec b : registry.getAllBikes()) {
            list.add(bikeToMap(b));
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "HashMap<String, BikeSpec>");
        res.put("bikes", list);
        sendJson(ex, 200, res);
    }

    private void handlePlayers(HttpExchange ex) throws IOException {
        if ("POST".equalsIgnoreCase(ex.getRequestMethod())) {
            Map<String, Object> body = SimpleJson.parseObject(readBody(ex));
            String playerId = SimpleJson.str(body, "playerId", "player-1");
            String name = SimpleJson.str(body, "displayName", "Rider One");
            String bikeId = SimpleJson.str(body, "preferredBikeId", "");
            PlayerProfile profile = registry.getOrCreatePlayer(playerId, name);
            if (!bikeId.isEmpty()) {
                profile.setPreferredBikeId(bikeId);
            }
            sendJson(ex, 200, playerToMap(profile));
            return;
        }
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        String playerId = query.getOrDefault("id", "player-1");
        PlayerProfile profile = registry.getOrCreatePlayer(playerId, "Rider One");
        sendJson(ex, 200, playerToMap(profile));
    }

    private void handleHistory(HttpExchange ex) throws IOException {
        String method = ex.getRequestMethod().toUpperCase();
        if ("POST".equals(method)) {
            Map<String, Object> body = SimpleJson.parseObject(readBody(ex));
            String raceId = SimpleJson.str(body, "raceId", "race-" + System.currentTimeMillis());
            String playerId = SimpleJson.str(body, "playerId", "player-1");
            String playerName = SimpleJson.str(body, "playerName", "Rider One");
            String bikeId = SimpleJson.str(body, "bikeId", "apex-r1000");
            BikeSpec bike = registry.getBike(bikeId);
            String bikeName = SimpleJson.str(body, "bikeName", bike != null ? bike.getName() : "Apex R1000");
            String difficulty = SimpleJson.str(body, "difficulty", "Pro");
            String routeName = SimpleJson.str(body, "routeName", "Sunset Express");
            int score = SimpleJson.numInt(body, "score", 0);
            double distanceKm = SimpleJson.numDouble(body, "distanceKm", 0.0);
            int topSpeedKmh = SimpleJson.numInt(body, "topSpeedKmh", 0);
            double durationSeconds = SimpleJson.numDouble(body, "durationSeconds", 0.0);
            int position = SimpleJson.numInt(body, "position", 1);
            int totalRacers = SimpleJson.numInt(body, "totalRacers", 4);
            int nearMisses = SimpleJson.numInt(body, "nearMisses", 0);
            String status = SimpleJson.str(body, "status", "FINISHED");
            long ts = SimpleJson.numLong(body, "timestampMs", System.currentTimeMillis());

            RaceRecord record = new RaceRecord(
                    raceId, playerId, playerName, bikeId, bikeName, difficulty, routeName,
                    score, distanceKm, topSpeedKmh, durationSeconds, position, totalRacers,
                    nearMisses, status, ts
            );
            historyManager.addRecord(record);
            PlayerProfile profile = registry.getOrCreatePlayer(playerId, playerName);
            profile.recordRace(score, distanceKm, topSpeedKmh, position, nearMisses, bikeId);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("saved", true);
            res.put("record", recordToMap(record));
            res.put("playerProfile", playerToMap(profile));
            sendJson(ex, 201, res);
            return;
        }
        if ("DELETE".equals(method)) {
            historyManager.clear();
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("cleared", true);
            sendJson(ex, 200, res);
            return;
        }
        List<Map<String, Object>> records = new ArrayList<>();
        for (RaceRecord r : historyManager.getAllNewestFirst()) {
            records.add(recordToMap(r));
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "ArrayList<RaceRecord>");
        res.put("count", records.size());
        res.put("totalDistanceKm", round2(historyManager.getTotalDistanceKm()));
        res.put("records", records);
        sendJson(ex, 200, res);
    }

    private void handleLeaderboard(HttpExchange ex) throws IOException {
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        String sortParam = query.getOrDefault("sort", "score").toLowerCase();
        String algoParam = query.getOrDefault("algo", "mergesort").toLowerCase();

        SortBy sortBy = SortBy.SCORE_DESC;
        if ("speed".equals(sortParam)) sortBy = SortBy.TOP_SPEED_DESC;
        else if ("time".equals(sortParam)) sortBy = SortBy.DURATION_ASC;

        Algorithm algo = "quicksort".equals(algoParam) ? Algorithm.QUICK_SORT : Algorithm.MERGE_SORT;

        List<LeaderboardEntry> raw = new ArrayList<>();
        for (RaceRecord r : historyManager.getAllChronological()) {
            raw.add(LeaderboardEntry.fromRaceRecord(r));
        }
        List<LeaderboardEntry> sorted = LeaderboardSorter.sort(raw, sortBy, algo);

        List<Map<String, Object>> items = new ArrayList<>();
        int rank = 1;
        for (LeaderboardEntry e : sorted) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("rank", rank++);
            m.put("raceId", e.getRaceId());
            m.put("playerName", e.getPlayerName());
            m.put("bikeName", e.getBikeName());
            m.put("difficulty", e.getDifficulty());
            m.put("score", e.getScore());
            m.put("topSpeedKmh", e.getTopSpeedKmh());
            m.put("distanceKm", round2(e.getDistanceKm()));
            m.put("durationSeconds", round2(e.getDurationSeconds()));
            m.put("position", e.getPosition());
            m.put("timestampMs", e.getTimestampMs());
            items.add(m);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("algorithm", algo == Algorithm.QUICK_SORT ? "QuickSort" : "MergeSort");
        res.put("sortBy", sortBy.name());
        res.put("entries", items);
        sendJson(ex, 200, res);
    }

    private void handleEvents(HttpExchange ex) throws IOException {
        if ("POST".equalsIgnoreCase(ex.getRequestMethod())) {
            Map<String, Object> body = SimpleJson.parseObject(readBody(ex));
            RaceEvent event = new RaceEvent(
                    SimpleJson.str(body, "eventId", "evt-" + System.nanoTime()),
                    SimpleJson.str(body, "type", "TELEMETRY"),
                    SimpleJson.str(body, "message", ""),
                    SimpleJson.numInt(body, "pointsDelta", 0),
                    SimpleJson.numDouble(body, "raceTimeSeconds", 0.0),
                    SimpleJson.numLong(body, "timestampMs", System.currentTimeMillis())
            );
            eventQueue.enqueue(event);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("enqueued", true);
            res.put("pendingCount", eventQueue.pendingCount());
            sendJson(ex, 201, res);
            return;
        }
        List<Map<String, Object>> pending = new ArrayList<>();
        for (RaceEvent e : eventQueue.getPendingSnapshot()) pending.add(eventToMap(e));
        List<Map<String, Object>> processed = new ArrayList<>();
        for (RaceEvent e : eventQueue.getProcessedLog()) processed.add(eventToMap(e));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "Queue<RaceEvent> (FIFO)");
        res.put("pendingCount", pending.size());
        res.put("pending", pending);
        res.put("processedLog", processed);
        sendJson(ex, 200, res);
    }

    private void handleProcessEvents(HttpExchange ex) throws IOException {
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        int batchSize = 10;
        if (query.containsKey("batch")) {
            try { batchSize = Math.max(1, Integer.parseInt(query.get("batch"))); } catch (NumberFormatException ignored) {}
        }
        List<RaceEvent> batch = eventQueue.processBatch(batchSize);
        List<Map<String, Object>> list = new ArrayList<>();
        for (RaceEvent e : batch) list.add(eventToMap(e));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("processedCount", list.size());
        res.put("remainingPending", eventQueue.pendingCount());
        res.put("batch", list);
        sendJson(ex, 200, res);
    }

    private void handleActions(HttpExchange ex) throws IOException {
        if ("POST".equalsIgnoreCase(ex.getRequestMethod())) {
            Map<String, Object> body = SimpleJson.parseObject(readBody(ex));
            PlayerAction action = new PlayerAction(
                    SimpleJson.str(body, "actionType", "STEER"),
                    SimpleJson.str(body, "detail", ""),
                    SimpleJson.numDouble(body, "speedKmh", 0.0),
                    SimpleJson.numDouble(body, "lanePosition", 0.0),
                    SimpleJson.numLong(body, "timestampMs", System.currentTimeMillis())
            );
            actionStack.push(action);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("pushed", true);
            res.put("stackSize", actionStack.size());
            sendJson(ex, 201, res);
            return;
        }
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        int limit = 12;
        if (query.containsKey("limit")) {
            try { limit = Math.max(1, Integer.parseInt(query.get("limit"))); } catch (NumberFormatException ignored) {}
        }
        List<Map<String, Object>> items = new ArrayList<>();
        for (PlayerAction a : actionStack.getRecentTopFirst(limit)) {
            items.add(actionToMap(a));
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "Stack<PlayerAction> (LIFO)");
        res.put("stackSize", actionStack.size());
        res.put("recentActions", items);
        sendJson(ex, 200, res);
    }

    private void handlePopAction(HttpExchange ex) throws IOException {
        PlayerAction popped = actionStack.pop();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("popped", popped != null ? actionToMap(popped) : null);
        res.put("stackSize", actionStack.size());
        sendJson(ex, 200, res);
    }

    @SuppressWarnings("unchecked")
    private void handleRankings(HttpExchange ex) throws IOException {
        if ("POST".equalsIgnoreCase(ex.getRequestMethod())) {
            Map<String, Object> body = SimpleJson.parseObject(readBody(ex));
            Object rawRacers = body.get("racers");
            List<RacerState> states = new ArrayList<>();
            if (rawRacers instanceof List<?>) {
                for (Object item : (List<?>) rawRacers) {
                    if (item instanceof Map<?, ?>) {
                        Map<String, Object> rm = (Map<String, Object>) item;
                        states.add(new RacerState(
                                SimpleJson.str(rm, "racerId", "racer"),
                                SimpleJson.str(rm, "name", "Racer"),
                                SimpleJson.bool(rm, "isPlayer", false),
                                SimpleJson.numDouble(rm, "distanceMeters", 0.0),
                                SimpleJson.numDouble(rm, "speedKmh", 0.0),
                                SimpleJson.bool(rm, "finished", false),
                                SimpleJson.numDouble(rm, "finishTimeSeconds", 0.0)
                        ));
                    }
                }
            }
            List<RankedRacer> ranked = rankingQueue.computeRankings(states);
            sendJson(ex, 200, rankingsToMap(ranked));
            return;
        }
        sendJson(ex, 200, rankingsToMap(rankingQueue.getLatestStandings()));
    }

    private void handleTrackGraph(HttpExchange ex) throws IOException {
        List<Map<String, Object>> nodes = new ArrayList<>();
        for (TrackNode n : trackGraph.getNodes()) {
            Map<String, Object> nm = new LinkedHashMap<>();
            nm.put("id", n.getId());
            nm.put("name", n.getName());
            nm.put("biome", n.getBiome());
            nm.put("x", n.getX());
            nm.put("y", n.getY());
            nodes.add(nm);
        }
        List<Map<String, Object>> edges = new ArrayList<>();
        for (TrackEdge e : trackGraph.getAllEdges()) {
            edges.add(edgeToMap(e));
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "Weighted Directed Adjacency-List Graph");
        res.put("nodes", nodes);
        res.put("edges", edges);
        sendJson(ex, 200, res);
    }

    private void handleTrackPath(HttpExchange ex) throws IOException {
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        String from = query.getOrDefault("from", "start-gate");
        String to = query.getOrDefault("to", "neon-finish");
        String mode = query.getOrDefault("mode", "fastest").toLowerCase();

        Map<String, Object> res = new LinkedHashMap<>();
        if ("all".equals(mode)) {
            List<PathResult> all = trackGraph.dfsAllRoutes(from, to);
            List<Map<String, Object>> paths = new ArrayList<>();
            for (PathResult p : all) paths.add(pathToMap(p));
            res.put("algorithm", "Depth-First Search (DFS All Routes)");
            res.put("routes", paths);
            sendJson(ex, 200, res);
            return;
        }

        PathResult path;
        if ("bfs".equals(mode)) {
            path = trackGraph.bfsFewestSectors(from, to);
        } else if ("shortest".equals(mode)) {
            path = trackGraph.dijkstra(from, to, false);
        } else {
            path = trackGraph.dijkstra(from, to, true);
        }

        if (path == null) {
            throw new IllegalArgumentException("No route found between '" + from + "' and '" + to + "'");
        }
        sendJson(ex, 200, pathToMap(path));
    }

    private Map<String, Object> rankingsToMap(List<RankedRacer> ranked) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (RankedRacer r : ranked) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("rank", r.getRank());
            m.put("racerId", r.getState().getRacerId());
            m.put("name", r.getState().getName());
            m.put("isPlayer", r.getState().isPlayer());
            m.put("distanceMeters", round2(r.getState().getDistanceMeters()));
            m.put("speedKmh", round2(r.getState().getSpeedKmh()));
            m.put("finished", r.getState().isFinished());
            m.put("gapMeters", round2(r.getGapMeters()));
            list.add(m);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("structure", "PriorityQueue<RacerState>");
        res.put("standings", list);
        return res;
    }

    private Map<String, Object> bikeToMap(BikeSpec b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.getId());
        m.put("name", b.getName());
        m.put("category", b.getCategory());
        m.put("primaryColor", b.getPrimaryColor());
        m.put("accentColor", b.getAccentColor());
        m.put("topSpeedKmh", b.getTopSpeedKmh());
        m.put("acceleration", b.getAcceleration());
        m.put("handling", b.getHandling());
        m.put("braking", b.getBraking());
        m.put("nitroCapacity", b.getNitroCapacity());
        m.put("description", b.getDescription());
        return m;
    }

    private Map<String, Object> playerToMap(PlayerProfile p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("playerId", p.getPlayerId());
        m.put("displayName", p.getDisplayName());
        m.put("preferredBikeId", p.getPreferredBikeId());
        m.put("racesPlayed", p.getRacesPlayed());
        m.put("wins", p.getWins());
        m.put("bestScore", p.getBestScore());
        m.put("totalDistanceKm", round2(p.getTotalDistanceKm()));
        m.put("maxSpeedKmh", p.getMaxSpeedKmh());
        m.put("totalNearMisses", p.getTotalNearMisses());
        return m;
    }

    private Map<String, Object> recordToMap(RaceRecord r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("raceId", r.getRaceId());
        m.put("playerId", r.getPlayerId());
        m.put("playerName", r.getPlayerName());
        m.put("bikeId", r.getBikeId());
        m.put("bikeName", r.getBikeName());
        m.put("difficulty", r.getDifficulty());
        m.put("routeName", r.getRouteName());
        m.put("score", r.getScore());
        m.put("distanceKm", round2(r.getDistanceKm()));
        m.put("topSpeedKmh", r.getTopSpeedKmh());
        m.put("durationSeconds", round2(r.getDurationSeconds()));
        m.put("position", r.getPosition());
        m.put("totalRacers", r.getTotalRacers());
        m.put("nearMisses", r.getNearMisses());
        m.put("status", r.getStatus());
        m.put("timestampMs", r.getTimestampMs());
        return m;
    }

    private Map<String, Object> eventToMap(RaceEvent e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("eventId", e.getEventId());
        m.put("type", e.getType());
        m.put("message", e.getMessage());
        m.put("pointsDelta", e.getPointsDelta());
        m.put("raceTimeSeconds", round2(e.getRaceTimeSeconds()));
        m.put("timestampMs", e.getTimestampMs());
        return m;
    }

    private Map<String, Object> actionToMap(PlayerAction a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("actionType", a.getActionType());
        m.put("detail", a.getDetail());
        m.put("speedKmh", round2(a.getSpeedKmh()));
        m.put("lanePosition", round2(a.getLanePosition()));
        m.put("timestampMs", a.getTimestampMs());
        return m;
    }

    private Map<String, Object> edgeToMap(TrackEdge e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("fromId", e.getFromId());
        m.put("toId", e.getToId());
        m.put("distanceKm", round2(e.getDistanceKm()));
        m.put("speedLimitKmh", e.getSpeedLimitKmh());
        m.put("trafficDensity", round2(e.getTrafficDensity()));
        m.put("estimatedMinutes", round2(e.getEstimatedMinutes()));
        m.put("segmentLabel", e.getSegmentLabel());
        return m;
    }

    private Map<String, Object> pathToMap(PathResult p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("algorithm", p.getAlgorithm());
        m.put("nodeIds", p.getNodeIds());
        m.put("nodeNames", p.getNodeNames());
        m.put("totalDistanceKm", round2(p.getTotalDistanceKm()));
        m.put("totalMinutes", round2(p.getTotalMinutes()));
        List<Map<String, Object>> segs = new ArrayList<>();
        for (TrackEdge e : p.getSegments()) segs.add(edgeToMap(e));
        m.put("segments", segs);
        return m;
    }

    private static void addCorsHeaders(HttpExchange ex) {
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
    }

    private static void sendJson(HttpExchange ex, int status, Object payload) throws IOException {
        byte[] bytes = SimpleJson.stringify(payload).getBytes(StandardCharsets.UTF_8);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String readBody(HttpExchange ex) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> map = new LinkedHashMap<>();
        if (rawQuery == null || rawQuery.isEmpty()) return map;
        for (String pair : rawQuery.split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0) {
                String k = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    public static void main(String[] args) throws IOException {
        int port = 8080;
        if (args.length > 0) {
            port = Integer.parseInt(args[0]);
        } else if (System.getenv("BIKE_RUSH_PORT") != null) {
            port = Integer.parseInt(System.getenv("BIKE_RUSH_PORT"));
        }
        BikeRushServer app = new BikeRushServer(port);
        app.start();
        System.out.println("BIKE RUSH Java DSA Server running at http://localhost:" + app.getPort());
        System.out.println("Storage: Pure In-Memory (ArrayList, Queue, Stack, PriorityQueue, HashMap, MergeSort/QuickSort, Graph)");
    }
}
