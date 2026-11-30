package com.bikerush.dsa;

import com.bikerush.model.BikeSpec;
import com.bikerush.model.PlayerProfile;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

/**
 * O(1) HashMap-backed registry for motorcycles and player career profiles.
 */
public class RegistryStore {
    private final HashMap<String, BikeSpec> bikes = new HashMap<>();
    private final HashMap<String, PlayerProfile> players = new HashMap<>();

    public RegistryStore() {
        seedDefaultBikes();
        seedDefaultPlayer();
    }

    private void seedDefaultBikes() {
        registerBike(new BikeSpec(
                "apex-r1000",
                "Apex R1000",
                "Superbike",
                "#ff2e4c",
                "#ffd166",
                312,
                0.86,
                0.84,
                0.85,
                100.0,
                "Balanced factory superbike with crisp cornering stability and strong midrange pull."
        ));
        registerBike(new BikeSpec(
                "vortex-zxr",
                "Vortex ZX-R",
                "Hyper Interceptor",
                "#00e5ff",
                "#7c4dff",
                338,
                0.82,
                0.76,
                0.80,
                115.0,
                "Aerodynamic straight-line interceptor engineered for maximum highway top speed."
        ));
        registerBike(new BikeSpec(
                "phantom-675",
                "Phantom 675",
                "Agile Streetfighter",
                "#aaff00",
                "#18ffff",
                292,
                0.92,
                0.96,
                0.93,
                95.0,
                "Featherweight agile chassis tuned for razor-sharp lane weaving and near-miss combos."
        ));
        registerBike(new BikeSpec(
                "inferno-v4",
                "Inferno V4",
                "Nitro Muscle",
                "#ff9100",
                "#ff1744",
                326,
                0.94,
                0.78,
                0.82,
                135.0,
                "High-torque V4 powerhouse featuring oversized twin nitro reservoirs."
        ));
    }

    private void seedDefaultPlayer() {
        PlayerProfile defaultPlayer = new PlayerProfile("player-1", "Rider One", "apex-r1000");
        players.put(defaultPlayer.getPlayerId(), defaultPlayer);
    }

    public synchronized void registerBike(BikeSpec bike) {
        bikes.put(bike.getId(), bike);
    }

    public synchronized BikeSpec getBike(String bikeId) {
        return bikes.get(bikeId);
    }

    public synchronized List<BikeSpec> getAllBikes() {
        return new ArrayList<>(bikes.values());
    }

    public synchronized PlayerProfile getOrCreatePlayer(String playerId, String displayName) {
        PlayerProfile profile = players.get(playerId);
        if (profile == null) {
            profile = new PlayerProfile(playerId, displayName == null || displayName.isEmpty() ? "Rider" : displayName, "apex-r1000");
            players.put(playerId, profile);
        } else if (displayName != null && !displayName.isEmpty()) {
            profile.setDisplayName(displayName);
        }
        return profile;
    }

    public synchronized PlayerProfile getPlayer(String playerId) {
        return players.get(playerId);
    }

    public synchronized List<PlayerProfile> getAllPlayers() {
        return new ArrayList<>(players.values());
    }
}
