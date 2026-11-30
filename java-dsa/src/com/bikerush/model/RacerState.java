package com.bikerush.model;

/**
 * Live racer telemetry snapshot ordered by PriorityQueue in RaceRankingQueue.
 */
public class RacerState {
    private final String racerId;
    private final String name;
    private final boolean isPlayer;
    private final double distanceMeters;
    private final double speedKmh;
    private final boolean finished;
    private final double finishTimeSeconds;

    public RacerState(
            String racerId,
            String name,
            boolean isPlayer,
            double distanceMeters,
            double speedKmh,
            boolean finished,
            double finishTimeSeconds) {
        this.racerId = racerId;
        this.name = name;
        this.isPlayer = isPlayer;
        this.distanceMeters = distanceMeters;
        this.speedKmh = speedKmh;
        this.finished = finished;
        this.finishTimeSeconds = finishTimeSeconds;
    }

    public String getRacerId() { return racerId; }
    public String getName() { return name; }
    public boolean isPlayer() { return isPlayer; }
    public double getDistanceMeters() { return distanceMeters; }
    public double getSpeedKmh() { return speedKmh; }
    public boolean isFinished() { return finished; }
    public double getFinishTimeSeconds() { return finishTimeSeconds; }
}
