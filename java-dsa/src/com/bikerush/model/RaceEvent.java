package com.bikerush.model;

/**
 * Timestamped telemetry event processed in FIFO order by RaceEventQueue.
 */
public class RaceEvent {
    private final String eventId;
    private final String type;
    private final String message;
    private final int pointsDelta;
    private final double raceTimeSeconds;
    private final long timestampMs;

    public RaceEvent(
            String eventId,
            String type,
            String message,
            int pointsDelta,
            double raceTimeSeconds,
            long timestampMs) {
        this.eventId = eventId;
        this.type = type;
        this.message = message;
        this.pointsDelta = pointsDelta;
        this.raceTimeSeconds = raceTimeSeconds;
        this.timestampMs = timestampMs;
    }

    public String getEventId() { return eventId; }
    public String getType() { return type; }
    public String getMessage() { return message; }
    public int getPointsDelta() { return pointsDelta; }
    public double getRaceTimeSeconds() { return raceTimeSeconds; }
    public long getTimestampMs() { return timestampMs; }
}
