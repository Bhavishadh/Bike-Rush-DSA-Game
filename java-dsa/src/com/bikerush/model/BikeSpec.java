package com.bikerush.model;

/**
 * Immutable specification for a racing motorcycle stored in the HashMap bike registry.
 */
public class BikeSpec {
    private final String id;
    private final String name;
    private final String category;
    private final String primaryColor;
    private final String accentColor;
    private final int topSpeedKmh;
    private final double acceleration;
    private final double handling;
    private final double braking;
    private final double nitroCapacity;
    private final String description;

    public BikeSpec(
            String id,
            String name,
            String category,
            String primaryColor,
            String accentColor,
            int topSpeedKmh,
            double acceleration,
            double handling,
            double braking,
            double nitroCapacity,
            String description) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.primaryColor = primaryColor;
        this.accentColor = accentColor;
        this.topSpeedKmh = topSpeedKmh;
        this.acceleration = acceleration;
        this.handling = handling;
        this.braking = braking;
        this.nitroCapacity = nitroCapacity;
        this.description = description;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public String getPrimaryColor() { return primaryColor; }
    public String getAccentColor() { return accentColor; }
    public int getTopSpeedKmh() { return topSpeedKmh; }
    public double getAcceleration() { return acceleration; }
    public double getHandling() { return handling; }
    public double getBraking() { return braking; }
    public double getNitroCapacity() { return nitroCapacity; }
    public String getDescription() { return description; }
}
