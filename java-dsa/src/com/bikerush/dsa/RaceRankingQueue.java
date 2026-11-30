package com.bikerush.dsa;

import com.bikerush.model.RacerState;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.PriorityQueue;

/**
 * Computes real-time race standings using a PriorityQueue (heap).
 * Finished racers rank ahead by lowest finish time; active racers rank by greatest distance.
 */
public class RaceRankingQueue {

    public static class RankedRacer {
        private final int rank;
        private final RacerState state;
        private final double gapMeters;

        public RankedRacer(int rank, RacerState state, double gapMeters) {
            this.rank = rank;
            this.state = state;
            this.gapMeters = gapMeters;
        }

        public int getRank() { return rank; }
        public RacerState getState() { return state; }
        public double getGapMeters() { return gapMeters; }
    }

    private static final Comparator<RacerState> RACER_COMPARATOR = (a, b) -> {
        if (a.isFinished() && b.isFinished()) {
            return Double.compare(a.getFinishTimeSeconds(), b.getFinishTimeSeconds());
        }
        if (a.isFinished() != b.isFinished()) {
            return a.isFinished() ? -1 : 1;
        }
        int distCmp = Double.compare(b.getDistanceMeters(), a.getDistanceMeters());
        if (distCmp != 0) {
            return distCmp;
        }
        return Double.compare(b.getSpeedKmh(), a.getSpeedKmh());
    };

    private final PriorityQueue<RacerState> heap = new PriorityQueue<>(RACER_COMPARATOR);
    private List<RankedRacer> latestStandings = new ArrayList<>();

    public synchronized List<RankedRacer> computeRankings(List<RacerState> racers) {
        heap.clear();
        if (racers != null) {
            for (RacerState r : racers) {
                if (r != null) {
                    heap.offer(r);
                }
            }
        }

        List<RankedRacer> ranked = new ArrayList<>();
        double leaderDistance = 0.0;
        int position = 1;
        while (!heap.isEmpty()) {
            RacerState current = heap.poll();
            if (position == 1) {
                leaderDistance = current.getDistanceMeters();
            }
            double gap = Math.max(0.0, leaderDistance - current.getDistanceMeters());
            ranked.add(new RankedRacer(position++, current, gap));
        }
        latestStandings = ranked;
        return ranked;
    }

    public synchronized List<RankedRacer> getLatestStandings() {
        return new ArrayList<>(latestStandings);
    }
}
