package com.bikerush.dsa;

import com.bikerush.model.LeaderboardEntry;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Custom sorting algorithms (Merge Sort and Quick Sort) for leaderboard ranking.
 */
public class LeaderboardSorter {

    public enum SortBy {
        SCORE_DESC,
        TOP_SPEED_DESC,
        DURATION_ASC
    }

    public enum Algorithm {
        MERGE_SORT,
        QUICK_SORT
    }

    public static Comparator<LeaderboardEntry> comparatorFor(SortBy sortBy) {
        switch (sortBy) {
            case TOP_SPEED_DESC:
                return (a, b) -> {
                    int cmp = Integer.compare(b.getTopSpeedKmh(), a.getTopSpeedKmh());
                    return cmp != 0 ? cmp : Integer.compare(b.getScore(), a.getScore());
                };
            case DURATION_ASC:
                return (a, b) -> {
                    int cmp = Double.compare(a.getDurationSeconds(), b.getDurationSeconds());
                    return cmp != 0 ? cmp : Integer.compare(b.getScore(), a.getScore());
                };
            case SCORE_DESC:
            default:
                return (a, b) -> {
                    int cmp = Integer.compare(b.getScore(), a.getScore());
                    return cmp != 0 ? cmp : Integer.compare(b.getTopSpeedKmh(), a.getTopSpeedKmh());
                };
        }
    }

    public static List<LeaderboardEntry> sort(List<LeaderboardEntry> entries, SortBy sortBy, Algorithm algorithm) {
        List<LeaderboardEntry> copy = new ArrayList<>(entries);
        if (copy.size() <= 1) {
            return copy;
        }
        Comparator<LeaderboardEntry> cmp = comparatorFor(sortBy);
        if (algorithm == Algorithm.QUICK_SORT) {
            quickSort(copy, 0, copy.size() - 1, cmp);
        } else {
            mergeSort(copy, 0, copy.size() - 1, cmp);
        }
        return copy;
    }

    /**
     * Stable O(n log n) Merge Sort.
     */
    public static void mergeSort(List<LeaderboardEntry> list, int left, int right, Comparator<LeaderboardEntry> cmp) {
        if (left >= right) {
            return;
        }
        int mid = left + (right - left) / 2;
        mergeSort(list, left, mid, cmp);
        mergeSort(list, mid + 1, right, cmp);
        merge(list, left, mid, right, cmp);
    }

    private static void merge(List<LeaderboardEntry> list, int left, int mid, int right, Comparator<LeaderboardEntry> cmp) {
        List<LeaderboardEntry> leftPart = new ArrayList<>(list.subList(left, mid + 1));
        List<LeaderboardEntry> rightPart = new ArrayList<>(list.subList(mid + 1, right + 1));

        int i = 0;
        int j = 0;
        int k = left;

        while (i < leftPart.size() && j < rightPart.size()) {
            if (cmp.compare(leftPart.get(i), rightPart.get(j)) <= 0) {
                list.set(k++, leftPart.get(i++));
            } else {
                list.set(k++, rightPart.get(j++));
            }
        }
        while (i < leftPart.size()) {
            list.set(k++, leftPart.get(i++));
        }
        while (j < rightPart.size()) {
            list.set(k++, rightPart.get(j++));
        }
    }

    /**
     * In-place O(n log n) average Quick Sort with middle-pivot selection.
     */
    public static void quickSort(List<LeaderboardEntry> list, int low, int high, Comparator<LeaderboardEntry> cmp) {
        if (low >= high) {
            return;
        }
        int pivotIndex = partition(list, low, high, cmp);
        quickSort(list, low, pivotIndex - 1, cmp);
        quickSort(list, pivotIndex + 1, high, cmp);
    }

    private static int partition(List<LeaderboardEntry> list, int low, int high, Comparator<LeaderboardEntry> cmp) {
        int mid = low + (high - low) / 2;
        swap(list, mid, high);
        LeaderboardEntry pivot = list.get(high);
        int i = low - 1;
        for (int j = low; j < high; j++) {
            if (cmp.compare(list.get(j), pivot) <= 0) {
                i++;
                swap(list, i, j);
            }
        }
        swap(list, i + 1, high);
        return i + 1;
    }

    private static void swap(List<LeaderboardEntry> list, int i, int j) {
        if (i != j) {
            LeaderboardEntry tmp = list.get(i);
            list.set(i, list.get(j));
            list.set(j, tmp);
        }
    }
}
