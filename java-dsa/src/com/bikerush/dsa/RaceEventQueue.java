package com.bikerush.dsa;

import com.bikerush.model.RaceEvent;
import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;
import java.util.Queue;

/**
 * FIFO Queue for incoming in-race telemetry events (near misses, overtakes, nitro, crashes).
 */
public class RaceEventQueue {
    private final Queue<RaceEvent> pendingQueue = new LinkedList<>();
    private final List<RaceEvent> processedLog = new ArrayList<>();
    private final int maxLogSize;

    public RaceEventQueue() {
        this(200);
    }

    public RaceEventQueue(int maxLogSize) {
        this.maxLogSize = maxLogSize;
    }

    public synchronized void enqueue(RaceEvent event) {
        if (event == null) {
            throw new IllegalArgumentException("RaceEvent must not be null");
        }
        pendingQueue.offer(event);
    }

    public synchronized RaceEvent peek() {
        return pendingQueue.peek();
    }

    public synchronized RaceEvent dequeueAndArchive() {
        RaceEvent next = pendingQueue.poll();
        if (next != null) {
            archive(next);
        }
        return next;
    }

    /**
     * Drains up to maxBatchSize events from the FIFO queue and archives them.
     */
    public synchronized List<RaceEvent> processBatch(int maxBatchSize) {
        List<RaceEvent> batch = new ArrayList<>();
        while (batch.size() < maxBatchSize && !pendingQueue.isEmpty()) {
            RaceEvent event = pendingQueue.poll();
            if (event != null) {
                batch.add(event);
                archive(event);
            }
        }
        return batch;
    }

    private void archive(RaceEvent event) {
        processedLog.add(event);
        if (processedLog.size() > maxLogSize) {
            processedLog.remove(0);
        }
    }

    public synchronized List<RaceEvent> getPendingSnapshot() {
        return new ArrayList<>(pendingQueue);
    }

    public synchronized List<RaceEvent> getProcessedLog() {
        return new ArrayList<>(processedLog);
    }

    public synchronized int pendingCount() {
        return pendingQueue.size();
    }

    public synchronized void clear() {
        pendingQueue.clear();
        processedLog.clear();
    }
}
