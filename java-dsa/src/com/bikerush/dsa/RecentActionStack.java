package com.bikerush.dsa;

import com.bikerush.model.PlayerAction;
import java.util.ArrayList;
import java.util.List;
import java.util.Stack;

/**
 * LIFO Stack tracking recent player maneuvers and driving actions.
 */
public class RecentActionStack {
    private final Stack<PlayerAction> stack = new Stack<>();
    private final int maxCapacity;

    public RecentActionStack() {
        this(64);
    }

    public RecentActionStack(int maxCapacity) {
        this.maxCapacity = maxCapacity;
    }

    public synchronized void push(PlayerAction action) {
        if (action == null) {
            throw new IllegalArgumentException("PlayerAction must not be null");
        }
        if (stack.size() >= maxCapacity) {
            stack.remove(0);
        }
        stack.push(action);
    }

    public synchronized PlayerAction pop() {
        if (stack.isEmpty()) {
            return null;
        }
        return stack.pop();
    }

    public synchronized PlayerAction peek() {
        if (stack.isEmpty()) {
            return null;
        }
        return stack.peek();
    }

    /**
     * Returns up to 'limit' most recent actions ordered top-of-stack first (LIFO order).
     */
    public synchronized List<PlayerAction> getRecentTopFirst(int limit) {
        List<PlayerAction> recent = new ArrayList<>();
        int count = Math.min(limit, stack.size());
        for (int i = stack.size() - 1; i >= stack.size() - count; i--) {
            recent.add(stack.get(i));
        }
        return recent;
    }

    public synchronized int size() {
        return stack.size();
    }

    public synchronized void clear() {
        stack.clear();
    }
}
