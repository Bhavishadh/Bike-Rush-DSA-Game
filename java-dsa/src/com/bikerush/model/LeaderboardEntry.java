package com.bikerush.model;

/**
 * Leaderboard entry sorted by custom MergeSort / QuickSort algorithms.
 */
public class LeaderboardEntry {
    private final String raceId;
    private final String playerName;
    private final String bikeName;
    private final String difficulty;
    private final int score;
    private final int topSpeedKmh;
    private final double distanceKm;
    private final double durationSeconds;
    private final int position;
    private final long timestampMs;

    public LeaderboardEntry(
            String raceId,
            String playerName,
            String bikeName,
            String difficulty,
            int score,
            int topSpeedKmh,
            double distanceKm,
            double durationSeconds,
            int position,
            long timestampMs) {
        this.raceId = raceId;
        this.playerName = playerName;
        this.bikeName = bikeName;
        this.difficulty = difficulty;
        this.score = score;
        this.topSpeedKmh = topSpeedKmh;
        this.distanceKm = distanceKm;
        this.durationSeconds = durationSeconds;
        this.position = position;
        this.timestampMs = timestampMs;
    }

    public static LeaderboardEntry fromRaceRecord(RaceRecord r) {
        return new LeaderboardEntry(
                r.getRaceId(),
                r.getPlayerName(),
                r.getBikeName(),
                r.getDifficulty(),
                r.getScore(),
                r.getTopSpeedKmh(),
                r.getDistanceKm(),
                r.getDurationSeconds(),
                r.getPosition(),
                r.getTimestampMs()
        );
    }

    public String getRaceId() { return raceId; }
    public String getPlayerName() { return playerName; }
    public String getBikeName() { return bikeName; }
    public String getDifficulty() { return difficulty; }
    public int getScore() { return score; }
    public int getTopSpeedKmh() { return topSpeedKmh; }
    public double getDistanceKm() { return distanceKm; }
    public double getDurationSeconds() { return durationSeconds; }
    public int getPosition() { return position; }
    public long getTimestampMs() { return timestampMs; }
}
