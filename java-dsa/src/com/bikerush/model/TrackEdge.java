package com.bikerush.model;

/**
 * Weighted directed edge representing a highway stretch between two checkpoints.
 */
public class TrackEdge {
    private final String fromId;
    private final String toId;
    private final double distanceKm;
    private final int speedLimitKmh;
    private final double trafficDensity;
    private final String segmentLabel;

    public TrackEdge(
            String fromId,
            String toId,
            double distanceKm,
            int speedLimitKmh,
            double trafficDensity,
            String segmentLabel) {
        this.fromId = fromId;
        this.toId = toId;
        this.distanceKm = distanceKm;
        this.speedLimitKmh = speedLimitKmh;
        this.trafficDensity = trafficDensity;
        this.segmentLabel = segmentLabel;
    }

    /**
     * Estimated traversal time in minutes considering traffic hazard slowdown.
     */
    public double getEstimatedMinutes() {
        double effectiveSpeed = Math.max(60.0, speedLimitKmh * (1.0 - trafficDensity * 0.25));
        return (distanceKm / effectiveSpeed) * 60.0;
    }

    public String getFromId() { return fromId; }
    public String getToId() { return toId; }
    public double getDistanceKm() { return distanceKm; }
    public int getSpeedLimitKmh() { return speedLimitKmh; }
    public double getTrafficDensity() { return trafficDensity; }
    public String getSegmentLabel() { return segmentLabel; }
}
