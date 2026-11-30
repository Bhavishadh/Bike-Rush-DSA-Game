package com.bikerush.model;

/**
 * Player maneuver/input action tracked in LIFO order by RecentActionStack.
 */
public class PlayerAction {
    private final String actionType;
    private final String detail;
    private final double speedKmh;
    private final double lanePosition;
    private final long timestampMs;

    public PlayerAction(String actionType, String detail, double speedKmh, double lanePosition, long timestampMs) {
        this.actionType = actionType;
        this.detail = detail;
        this.speedKmh = speedKmh;
        this.lanePosition = lanePosition;
        this.timestampMs = timestampMs;
    }

    public String getActionType() { return actionType; }
    public String getDetail() { return detail; }
    public double getSpeedKmh() { return speedKmh; }
    public double getLanePosition() { return lanePosition; }
    public long getTimestampMs() { return timestampMs; }
}
