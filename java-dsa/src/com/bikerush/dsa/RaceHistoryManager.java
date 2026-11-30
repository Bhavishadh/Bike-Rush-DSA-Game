package com.bikerush.dsa;

import com.bikerush.model.RaceRecord;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Manages completed and crashed race records using an ArrayList.
 */
public class RaceHistoryManager {
    private final ArrayList<RaceRecord> history = new ArrayList<>();

    public synchronized void addRecord(RaceRecord record) {
        if (record == null) {
            throw new IllegalArgumentException("RaceRecord must not be null");
        }
        history.add(record);
    }

    /**
     * Returns all records ordered newest-first without mutating internal ArrayList order.
     */
    public synchronized List<RaceRecord> getAllNewestFirst() {
        List<RaceRecord> copy = new ArrayList<>(history);
        Collections.reverse(copy);
        return copy;
    }

    public synchronized List<RaceRecord> getAllChronological() {
        return new ArrayList<>(history);
    }

    public synchronized List<RaceRecord> findByPlayerId(String playerId) {
        List<RaceRecord> result = new ArrayList<>();
        for (RaceRecord record : history) {
            if (record.getPlayerId().equals(playerId)) {
                result.add(record);
            }
        }
        return result;
    }

    public synchronized List<RaceRecord> findByDifficulty(String difficulty) {
        List<RaceRecord> result = new ArrayList<>();
        for (RaceRecord record : history) {
            if (record.getDifficulty().equalsIgnoreCase(difficulty)) {
                result.add(record);
            }
        }
        return result;
    }

    public synchronized double getTotalDistanceKm() {
        double sum = 0.0;
        for (RaceRecord record : history) {
            sum += record.getDistanceKm();
        }
        return sum;
    }

    public synchronized int size() {
        return history.size();
    }

    public synchronized void clear() {
        history.clear();
    }
}
