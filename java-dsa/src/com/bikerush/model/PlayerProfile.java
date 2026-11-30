package com.bikerush.model;

/**
 * Player career profile stored in the HashMap player registry.
 */
public class PlayerProfile {
    private final String playerId;
    private String displayName;
    private String preferredBikeId;
    private int racesPlayed;
    private int wins;
    private int bestScore;
    private double totalDistanceKm;
    private int maxSpeedKmh;
    private int totalNearMisses;

    public PlayerProfile(String playerId, String displayName, String preferredBikeId) {
        this.playerId = playerId;
        this.displayName = displayName;
        this.preferredBikeId = preferredBikeId;
    }

    public void recordRace(int score, double distanceKm, int topSpeedKmh, int position, int nearMisses, String bikeId) {
        this.racesPlayed++;
        if (position == 1) {
            this.wins++;
        }
        if (score > this.bestScore) {
            this.bestScore = score;
        }
        if (topSpeedKmh > this.maxSpeedKmh) {
            this.maxSpeedKmh = topSpeedKmh;
        }
        this.totalDistanceKm += distanceKm;
        this.totalNearMisses += nearMisses;
        if (bikeId != null && !bikeId.isEmpty()) {
            this.preferredBikeId = bikeId;
        }
    }

    public String getPlayerId() { return playerId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getPreferredBikeId() { return preferredBikeId; }
    public void setPreferredBikeId(String preferredBikeId) { this.preferredBikeId = preferredBikeId; }
    public int getRacesPlayed() { return racesPlayed; }
    public int getWins() { return wins; }
    public int getBestScore() { return bestScore; }
    public double getTotalDistanceKm() { return totalDistanceKm; }
    public int getMaxSpeedKmh() { return maxSpeedKmh; }
    public int getTotalNearMisses() { return totalNearMisses; }
}
