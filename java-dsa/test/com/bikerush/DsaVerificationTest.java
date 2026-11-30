package com.bikerush;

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
import com.bikerush.server.BikeRushServer;
import com.bikerush.util.SimpleJson;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Comprehensive verification suite for all 7 Java DSA modules and live HTTP API endpoints.
 */
public class DsaVerificationTest {

    private static int passed = 0;

    private static void assertTrue(boolean cond, String message) {
        if (!cond) {
            throw new AssertionError("ASSERTION FAILED: " + message);
        }
        passed++;
    }

    private static void assertEquals(Object expected, Object actual, String message) {
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError("ASSERTION FAILED: " + message + " (expected=" + expected + ", actual=" + actual + ")");
        }
        passed++;
    }

    public static void main(String[] args) throws Exception {
        testRaceHistoryArrayList();
        testRaceEventQueueFifo();
        testRecentActionStackLifo();
        testPriorityQueueRankings();
        testHashMapRegistry();
        testLeaderboardSortingAlgorithms();
        testTrackGraphAlgorithms();
        testHttpServerIntegration();
        System.out.println("ALL JAVA DSA & API TESTS PASSED (" + passed + " assertions verified).");
        System.exit(0);
    }

    private static void testRaceHistoryArrayList() {
        RaceHistoryManager mgr = new RaceHistoryManager();
        mgr.addRecord(new RaceRecord("r1", "p1", "Alex", "apex-r1000", "Apex R1000", "Pro", "Coast", 5000, 3.2, 280, 62.0, 2, 4, 4, "FINISHED", 1000L));
        mgr.addRecord(new RaceRecord("r2", "p1", "Alex", "vortex-zxr", "Vortex ZX-R", "Apex", "Alpine", 9500, 4.8, 325, 58.0, 1, 4, 8, "FINISHED", 2000L));
        assertEquals(2, mgr.size(), "ArrayList size");
        assertEquals("r2", mgr.getAllNewestFirst().get(0).getRaceId(), "Newest record first");
        assertEquals(8.0, mgr.getTotalDistanceKm(), "Total distance sum");
        assertEquals(1, mgr.findByDifficulty("Apex").size(), "Filter by difficulty");
    }

    private static void testRaceEventQueueFifo() {
        RaceEventQueue queue = new RaceEventQueue();
        queue.enqueue(new RaceEvent("e1", "COUNTDOWN", "GO!", 0, 0.0, 100));
        queue.enqueue(new RaceEvent("e2", "NEAR_MISS", "Dodge SUV", 250, 12.4, 200));
        queue.enqueue(new RaceEvent("e3", "OVERTAKE", "Passed CPU", 500, 20.1, 300));
        assertEquals(3, queue.pendingCount(), "Queue pending count");
        assertEquals("e1", queue.peek().getEventId(), "FIFO peek head");
        List<RaceEvent> batch = queue.processBatch(2);
        assertEquals(2, batch.size(), "Processed batch size");
        assertEquals("e1", batch.get(0).getEventId(), "FIFO order #1");
        assertEquals("e2", batch.get(1).getEventId(), "FIFO order #2");
        assertEquals(1, queue.pendingCount(), "Remaining pending count");
    }

    private static void testRecentActionStackLifo() {
        RecentActionStack stack = new RecentActionStack(4);
        stack.push(new PlayerAction("STEER_LEFT", "Lane 2", 180, -2.0, 10));
        stack.push(new PlayerAction("NITRO_ON", "Boost engaged", 260, -2.0, 20));
        stack.push(new PlayerAction("STEER_RIGHT", "Lane 3", 290, 2.0, 30));
        assertEquals("STEER_RIGHT", stack.peek().getActionType(), "LIFO peek top");
        List<PlayerAction> recent = stack.getRecentTopFirst(2);
        assertEquals("STEER_RIGHT", recent.get(0).getActionType(), "Recent[0] is top");
        assertEquals("NITRO_ON", recent.get(1).getActionType(), "Recent[1] is second");
        assertEquals("STEER_RIGHT", stack.pop().getActionType(), "Pop returns top");
        assertEquals(2, stack.size(), "Stack size after pop");
    }

    private static void testPriorityQueueRankings() {
        RaceRankingQueue rq = new RaceRankingQueue();
        List<RacerState> racers = Arrays.asList(
                new RacerState("cpu-1", "Kairo", false, 1450.0, 240, false, 0),
                new RacerState("player", "Rider", true, 1620.0, 275, false, 0),
                new RacerState("cpu-2", "Elena", false, 2000.0, 0, true, 32.5),
                new RacerState("cpu-3", "Blaze", false, 2000.0, 0, true, 31.1)
        );
        List<RankedRacer> standings = rq.computeRankings(racers);
        assertEquals("cpu-3", standings.get(0).getState().getRacerId(), "Finished fastest is 1st");
        assertEquals("cpu-2", standings.get(1).getState().getRacerId(), "Finished second is 2nd");
        assertEquals("player", standings.get(2).getState().getRacerId(), "Active furthest is 3rd");
        assertEquals("cpu-1", standings.get(3).getState().getRacerId(), "Trailing active is 4th");
    }

    private static void testHashMapRegistry() {
        RegistryStore store = new RegistryStore();
        BikeSpec apex = store.getBike("apex-r1000");
        assertTrue(apex != null && apex.getTopSpeedKmh() == 312, "HashMap lookup for apex-r1000");
        PlayerProfile profile = store.getOrCreatePlayer("rider-99", "Nova");
        profile.recordRace(11200, 5.0, 310, 1, 6, "vortex-zxr");
        assertEquals(1, store.getPlayer("rider-99").getWins(), "Player wins updated in HashMap");
        assertEquals(11200, store.getPlayer("rider-99").getBestScore(), "Player best score updated");
    }

    private static void testLeaderboardSortingAlgorithms() {
        List<LeaderboardEntry> entries = new ArrayList<>();
        entries.add(new LeaderboardEntry("1", "A", "Apex", "Pro", 4000, 280, 3.0, 75.0, 3, 1));
        entries.add(new LeaderboardEntry("2", "B", "Vortex", "Apex", 12000, 330, 5.0, 61.0, 1, 2));
        entries.add(new LeaderboardEntry("3", "C", "Phantom", "Rookie", 8500, 295, 4.0, 68.0, 2, 3));

        List<LeaderboardEntry> mergeSorted = LeaderboardSorter.sort(entries, SortBy.SCORE_DESC, Algorithm.MERGE_SORT);
        assertEquals("2", mergeSorted.get(0).getRaceId(), "MergeSort top score first");
        assertEquals("1", mergeSorted.get(2).getRaceId(), "MergeSort lowest score last");

        List<LeaderboardEntry> quickSorted = LeaderboardSorter.sort(entries, SortBy.DURATION_ASC, Algorithm.QUICK_SORT);
        assertEquals("2", quickSorted.get(0).getRaceId(), "QuickSort fastest time first");
        assertEquals("1", quickSorted.get(2).getRaceId(), "QuickSort slowest time last");
    }

    private static void testTrackGraphAlgorithms() {
        TrackGraph graph = new TrackGraph();
        PathResult fastest = graph.dijkstra("start-gate", "neon-finish", true);
        assertTrue(fastest != null && fastest.getNodeIds().get(0).equals("start-gate"), "Dijkstra starts at start-gate");
        assertEquals("neon-finish", fastest.getNodeIds().get(fastest.getNodeIds().size() - 1), "Dijkstra ends at neon-finish");

        PathResult shortest = graph.dijkstra("start-gate", "neon-finish", false);
        assertTrue(shortest != null && shortest.getTotalDistanceKm() <= fastest.getTotalDistanceKm() + 0.001, "Shortest distance path <= fastest");

        PathResult bfs = graph.bfsFewestSectors("start-gate", "neon-finish");
        assertTrue(bfs != null && bfs.getNodeIds().size() <= 4, "BFS finds minimum-hop path");

        List<PathResult> all = graph.dfsAllRoutes("start-gate", "neon-finish");
        assertTrue(all.size() >= 4, "DFS enumerates multiple highway routes");
    }

    private static void testHttpServerIntegration() throws Exception {
        BikeRushServer server = new BikeRushServer(0);
        server.start();
        int port = server.getPort();
        try {
            HttpClient client = HttpClient.newHttpClient();
            HttpResponse<String> health = client.send(
                    HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/health")).GET().build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            assertEquals(200, health.statusCode(), "GET /api/health returns 200");
            Map<String, Object> healthObj = SimpleJson.parseObject(health.body());
            assertEquals("UP", healthObj.get("status"), "Health status is UP");

            String racePayload = "{\"playerId\":\"test-rider\",\"playerName\":\"Test Rider\",\"bikeId\":\"inferno-v4\",\"difficulty\":\"Pro\",\"routeName\":\"Canyon Sprint\",\"score\":17500,\"distanceKm\":5.4,\"topSpeedKmh\":328,\"durationSeconds\":69.5,\"position\":1,\"totalRacers\":4,\"nearMisses\":11,\"status\":\"FINISHED\"}";
            HttpResponse<String> postHistory = client.send(
                    HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/history"))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofString(racePayload))
                            .build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            assertEquals(201, postHistory.statusCode(), "POST /api/history returns 201");

            HttpResponse<String> leaderboard = client.send(
                    HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/leaderboard?sort=score&algo=quicksort")).GET().build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            assertEquals(200, leaderboard.statusCode(), "GET /api/leaderboard returns 200");
            assertTrue(leaderboard.body().contains("Test Rider"), "Leaderboard contains newly posted rider");

            HttpResponse<String> path = client.send(
                    HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/track/path?from=start-gate&to=neon-finish&mode=fastest")).GET().build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            assertEquals(200, path.statusCode(), "GET /api/track/path returns 200");
            assertTrue(path.body().contains("Dijkstra"), "Track path response reports Dijkstra");
        } finally {
            server.stop();
        }
    }
}
