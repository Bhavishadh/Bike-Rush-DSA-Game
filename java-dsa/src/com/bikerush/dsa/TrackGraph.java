package com.bikerush.dsa;

import com.bikerush.model.TrackEdge;
import com.bikerush.model.TrackNode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Queue;
import java.util.Set;

/**
 * Weighted directed Graph for highway sector navigation using Dijkstra, BFS, and DFS.
 */
public class TrackGraph {

    public static class PathResult {
        private final String algorithm;
        private final List<String> nodeIds;
        private final List<String> nodeNames;
        private final double totalDistanceKm;
        private final double totalMinutes;
        private final List<TrackEdge> segments;

        public PathResult(
                String algorithm,
                List<String> nodeIds,
                List<String> nodeNames,
                double totalDistanceKm,
                double totalMinutes,
                List<TrackEdge> segments) {
            this.algorithm = algorithm;
            this.nodeIds = nodeIds;
            this.nodeNames = nodeNames;
            this.totalDistanceKm = totalDistanceKm;
            this.totalMinutes = totalMinutes;
            this.segments = segments;
        }

        public String getAlgorithm() { return algorithm; }
        public List<String> getNodeIds() { return nodeIds; }
        public List<String> getNodeNames() { return nodeNames; }
        public double getTotalDistanceKm() { return totalDistanceKm; }
        public double getTotalMinutes() { return totalMinutes; }
        public List<TrackEdge> getSegments() { return segments; }
    }

    private final Map<String, TrackNode> nodes = new HashMap<>();
    private final Map<String, List<TrackEdge>> adjacency = new HashMap<>();

    public TrackGraph() {
        seedDefaultHighwayNetwork();
    }

    private void seedDefaultHighwayNetwork() {
        addNode(new TrackNode("start-gate", "Coastal Tollgate", "coastal", 10, 50));
        addNode(new TrackNode("sunset-viaduct", "Sunset Viaduct", "sunset", 32, 22));
        addNode(new TrackNode("pine-ridge", "Pine Ridge Pass", "forest", 34, 78));
        addNode(new TrackNode("canyon-tunnel", "Redrock Canyon", "canyon", 58, 42));
        addNode(new TrackNode("alpine-overpass", "Alpine Overpass", "mountain", 62, 82));
        addNode(new TrackNode("metro-express", "Metro Expressway", "city", 80, 26));
        addNode(new TrackNode("neon-finish", "Apex Finish Plaza", "circuit", 94, 52));

        addEdge(new TrackEdge("start-gate", "sunset-viaduct", 1.2, 270, 0.25, "Coastal Bridge"));
        addEdge(new TrackEdge("start-gate", "pine-ridge", 1.5, 240, 0.15, "Forest Bypass"));
        addEdge(new TrackEdge("sunset-viaduct", "canyon-tunnel", 1.4, 290, 0.35, "Viaduct Descent"));
        addEdge(new TrackEdge("sunset-viaduct", "metro-express", 2.3, 310, 0.55, "Bayfront Straight"));
        addEdge(new TrackEdge("pine-ridge", "canyon-tunnel", 1.1, 250, 0.20, "Timber Cut"));
        addEdge(new TrackEdge("pine-ridge", "alpine-overpass", 1.6, 260, 0.18, "Summit Climb"));
        addEdge(new TrackEdge("canyon-tunnel", "metro-express", 1.3, 285, 0.40, "Tunnel Exit"));
        addEdge(new TrackEdge("canyon-tunnel", "neon-finish", 2.1, 300, 0.45, "Canyon Sprint"));
        addEdge(new TrackEdge("alpine-overpass", "neon-finish", 1.7, 295, 0.22, "Downhill Sweep"));
        addEdge(new TrackEdge("metro-express", "neon-finish", 1.0, 320, 0.50, "Neon Final Mile"));
    }

    public void addNode(TrackNode node) {
        nodes.put(node.getId(), node);
        adjacency.computeIfAbsent(node.getId(), k -> new ArrayList<>());
    }

    public void addEdge(TrackEdge edge) {
        adjacency.computeIfAbsent(edge.getFromId(), k -> new ArrayList<>()).add(edge);
    }

    public List<TrackNode> getNodes() {
        return new ArrayList<>(nodes.values());
    }

    public List<TrackEdge> getAllEdges() {
        List<TrackEdge> all = new ArrayList<>();
        for (List<TrackEdge> list : adjacency.values()) {
            all.addAll(list);
        }
        return all;
    }

    /**
     * Dijkstra's shortest or fastest path algorithm using a PriorityQueue.
     */
    public PathResult dijkstra(String startId, String targetId, boolean optimizeTime) {
        if (!nodes.containsKey(startId) || !nodes.containsKey(targetId)) {
            return null;
        }
        Map<String, Double> dist = new HashMap<>();
        Map<String, TrackEdge> prevEdge = new HashMap<>();
        for (String id : nodes.keySet()) {
            dist.put(id, Double.POSITIVE_INFINITY);
        }
        dist.put(startId, 0.0);

        PriorityQueue<String> pq = new PriorityQueue<>(Comparator.comparingDouble(dist::get));
        pq.offer(startId);
        Set<String> visited = new HashSet<>();

        while (!pq.isEmpty()) {
            String u = pq.poll();
            if (!visited.add(u)) {
                continue;
            }
            if (u.equals(targetId)) {
                break;
            }
            for (TrackEdge edge : adjacency.getOrDefault(u, Collections.emptyList())) {
                double weight = optimizeTime ? edge.getEstimatedMinutes() : edge.getDistanceKm();
                double candidate = dist.get(u) + weight;
                if (candidate < dist.getOrDefault(edge.getToId(), Double.POSITIVE_INFINITY)) {
                    dist.put(edge.getToId(), candidate);
                    prevEdge.put(edge.getToId(), edge);
                    pq.offer(edge.getToId());
                }
            }
        }

        if (!prevEdge.containsKey(targetId) && !startId.equals(targetId)) {
            return null;
        }
        return buildPathResult(optimizeTime ? "Dijkstra (Fastest Time)" : "Dijkstra (Shortest Distance)", startId, targetId, prevEdge);
    }

    /**
     * Breadth-First Search (BFS) for fewest-sector path.
     */
    public PathResult bfsFewestSectors(String startId, String targetId) {
        if (!nodes.containsKey(startId) || !nodes.containsKey(targetId)) {
            return null;
        }
        Queue<String> queue = new LinkedList<>();
        Set<String> visited = new HashSet<>();
        Map<String, TrackEdge> prevEdge = new HashMap<>();

        queue.offer(startId);
        visited.add(startId);

        boolean found = false;
        while (!queue.isEmpty()) {
            String u = queue.poll();
            if (u.equals(targetId)) {
                found = true;
                break;
            }
            for (TrackEdge edge : adjacency.getOrDefault(u, Collections.emptyList())) {
                if (visited.add(edge.getToId())) {
                    prevEdge.put(edge.getToId(), edge);
                    queue.offer(edge.getToId());
                }
            }
        }
        if (!found) {
            return null;
        }
        return buildPathResult("BFS (Fewest Sectors)", startId, targetId, prevEdge);
    }

    /**
     * Depth-First Search (DFS) enumerating all simple routes between start and target.
     */
    public List<PathResult> dfsAllRoutes(String startId, String targetId) {
        List<PathResult> results = new ArrayList<>();
        if (!nodes.containsKey(startId) || !nodes.containsKey(targetId)) {
            return results;
        }
        Set<String> onPath = new HashSet<>();
        List<String> currentIds = new ArrayList<>();
        List<TrackEdge> currentEdges = new ArrayList<>();
        dfsHelper(startId, targetId, onPath, currentIds, currentEdges, results);
        return results;
    }

    private void dfsHelper(
            String current,
            String target,
            Set<String> onPath,
            List<String> currentIds,
            List<TrackEdge> currentEdges,
            List<PathResult> results) {
        onPath.add(current);
        currentIds.add(current);

        if (current.equals(target)) {
            List<String> names = new ArrayList<>();
            for (String id : currentIds) {
                names.add(nodes.get(id).getName());
            }
            double totalDist = 0.0;
            double totalMin = 0.0;
            for (TrackEdge e : currentEdges) {
                totalDist += e.getDistanceKm();
                totalMin += e.getEstimatedMinutes();
            }
            results.add(new PathResult(
                    "DFS Route",
                    new ArrayList<>(currentIds),
                    names,
                    totalDist,
                    totalMin,
                    new ArrayList<>(currentEdges)
            ));
        } else {
            for (TrackEdge edge : adjacency.getOrDefault(current, Collections.emptyList())) {
                if (!onPath.contains(edge.getToId())) {
                    currentEdges.add(edge);
                    dfsHelper(edge.getToId(), target, onPath, currentIds, currentEdges, results);
                    currentEdges.remove(currentEdges.size() - 1);
                }
            }
        }

        currentIds.remove(currentIds.size() - 1);
        onPath.remove(current);
    }

    private PathResult buildPathResult(String algorithm, String startId, String targetId, Map<String, TrackEdge> prevEdge) {
        List<String> ids = new ArrayList<>();
        List<TrackEdge> segments = new ArrayList<>();
        String curr = targetId;
        while (!curr.equals(startId)) {
            ids.add(curr);
            TrackEdge edge = prevEdge.get(curr);
            if (edge == null) {
                break;
            }
            segments.add(edge);
            curr = edge.getFromId();
        }
        ids.add(startId);
        Collections.reverse(ids);
        Collections.reverse(segments);

        List<String> names = new ArrayList<>();
        for (String id : ids) {
            names.add(nodes.get(id).getName());
        }
        double totalDist = 0.0;
        double totalMin = 0.0;
        for (TrackEdge e : segments) {
            totalDist += e.getDistanceKm();
            totalMin += e.getEstimatedMinutes();
        }
        return new PathResult(algorithm, ids, names, totalDist, totalMin, segments);
    }
}
