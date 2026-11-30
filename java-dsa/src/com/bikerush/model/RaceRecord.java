package com.bikerush.model;

/**
 * Represents a completed or crashed race entry stored in the ArrayList race history.
 */
public class RaceRecord {
    private final String raceId;
    private final String playerId;
    private final String playerName;
    private final String bikeId;
    private final String bikeName;
    private final String difficulty;
    private final String routeName;
    private final int score;
    private final double distanceKm;
    private final int topSpeedKmh;
    private final double durationSeconds;
    private final int position;
    private final int totalRacers;
    private final int nearMisses;
    private final String status;
    private final long timestampMs;

    public RaceRecord(
            String raceId,
            String playerId,
            String playerName,
            String bikeId,
            String bikeName,
            String difficulty,
            String routeName,
            int score,
            double distanceKm,
            int topSpeedKmh,
            double durationSeconds,
            int position,
            int totalRacers,
            int nearMisses,
            String status,
            long timestampMs) {
        this.raceId = raceId;
        this.playerId = playerId;
        this.playerName = playerName;
        this.bikeId = bikeId;
        this.bikeName = bikeName;
        this.difficulty = difficulty;
        this.routeName = routeName;
        this.score = score;
        this.distanceKm = distanceKm;
        this.topSpeedKmh = topSpeedKmh;
        this.durationSeconds = durationSeconds;
        this.position = position;
        this.totalRacers = totalRacers;
        this.nearMisses = nearMisses;
        this.status = status;
        this.timestampMs = timestampMs;
    }

    public String getRaceId() { return raceId; }
    public String getPlayerId() { return playerId; }
    public String getPlayerName() { return playerName; }
    public String getBikeId() { return bikeId; }
    public String getBikeName() { return bikeName; }
    public String getDifficulty() { return difficulty; }
    public String getRouteName() { return routeName; }
    public int getScore() { return score; }
    public double getDistanceKm() { return distanceKm; }
    public int getTopSpeedKmh() { return topSpeedKmh; }
    public double getDurationSeconds() { return durationSeconds; }
    public int getPosition() { return position; }
    public int getTotalRacers() { return totalRacers; }
    public int getNearMisses() { return nearMisses; }
    public String getStatus() { return status; }
    public long getTimestampMs() { return timestampMs; }
}
