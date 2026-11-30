package com.bikerush.model;

/**
 * Graph vertex representing a highway sector/checkpoint on the racing network.
 */
public class TrackNode {
    private final String id;
    private final String name;
    private final String biome;
    private final double x;
    private final double y;

    public TrackNode(String id, String name, String biome, double x, double y) {
        this.id = id;
        this.name = name;
        this.biome = biome;
        this.x = x;
        this.y = y;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getBiome() { return biome; }
    public double getX() { return x; }
    public double getY() { return y; }
}
