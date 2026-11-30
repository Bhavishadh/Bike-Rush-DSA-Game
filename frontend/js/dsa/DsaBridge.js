import { DEFAULT_BIKES, JAVA_API_BASE, LOCAL_GRAPH_FALLBACK } from "../config/gameConfig.js";

const STORAGE_KEYS = {
  HISTORY: "bikerush_history_v1",
  PLAYERS: "bikerush_players_v1",
  SETTINGS: "bikerush_settings_v1"
};

/**
 * Bridges the browser game to the pure Java DSA HTTP Server (BikeRushServer),
 * with automatic localStorage/in-memory fallback when offline.
 */
export class DsaBridge {
  constructor(apiBase = JAVA_API_BASE) {
    this.apiBase = apiBase;
    this.javaConnected = false;
    this.useJavaBackend = true;
    this.localEventQueue = [];
    this.localActionStack = [];
    this.seedLocalIfEmpty();
  }

  configure({ apiBase, useJavaBackend }) {
    if (apiBase) this.apiBase = apiBase.replace(/\/+$/, "");
    if (typeof useJavaBackend === "boolean") this.useJavaBackend = useJavaBackend;
  }

  seedLocalIfEmpty() {
    if (!localStorage.getItem(STORAGE_KEYS.HISTORY)) {
      const now = Date.now();
      const seed = [
        {
          raceId: "seed-1", playerId: "cpu-kairo", playerName: "Kairo Vance",
          bikeId: "vortex-zxr", bikeName: "Vortex ZX-R", difficulty: "Pro",
          routeName: "Sunset Viaduct -> Neon Finish", score: 14850, distanceKm: 5.2,
          topSpeedKmh: 329, durationSeconds: 76.4, position: 1, totalRacers: 4,
          nearMisses: 9, status: "FINISHED", timestampMs: now - 7200000
        },
        {
          raceId: "seed-2", playerId: "cpu-elena", playerName: "Elena Frost",
          bikeId: "apex-r1000", bikeName: "Apex R1000", difficulty: "Pro",
          routeName: "Coastal -> Pine Ridge -> Canyon", score: 13200, distanceKm: 4.7,
          topSpeedKmh: 308, durationSeconds: 81.2, position: 2, totalRacers: 4,
          nearMisses: 7, status: "FINISHED", timestampMs: now - 5400000
        },
        {
          raceId: "seed-3", playerId: "cpu-blaze", playerName: "Blaze Tanaka",
          bikeId: "inferno-v4", bikeName: "Inferno V4", difficulty: "Apex",
          routeName: "Alpine Overpass Sprint", score: 16400, distanceKm: 5.6,
          topSpeedKmh: 336, durationSeconds: 74.1, position: 1, totalRacers: 4,
          nearMisses: 12, status: "FINISHED", timestampMs: now - 3600000
        }
      ];
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(seed));
    }
  }

  async checkHealth() {
    if (!this.useJavaBackend) {
      this.javaConnected = false;
      return { connected: false, mode: "Local Fallback (Disabled)" };
    }
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1400);
      const res = await fetch(`${this.apiBase}/health`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      this.javaConnected = data.status === "UP";
      return { connected: this.javaConnected, mode: "Java DSA Server", data };
    } catch {
      this.javaConnected = false;
      return { connected: false, mode: "Local Storage Fallback" };
    }
  }

  async fetchJson(path, options = {}) {
    if (!this.useJavaBackend) throw new Error("Java backend disabled");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${this.apiBase}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    clearTimeout(timeout);
    if (!res.ok) throw new Error("API error " + res.status);
    this.javaConnected = true;
    return res.json();
  }

  async getBikes() {
    try {
      const data = await this.fetchJson("/bikes");
      return data.bikes || DEFAULT_BIKES;
    } catch {
      return DEFAULT_BIKES;
    }
  }

  async recordRace(record) {
    // Always mirror into localStorage so offline mode stays in sync
    const local = this.getLocalHistory();
    local.unshift(record);
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(local.slice(0, 100)));

    try {
      return await this.fetchJson("/history", {
        method: "POST",
        body: JSON.stringify(record)
      });
    } catch {
      this.javaConnected = false;
      return { saved: true, fallback: true, record };
    }
  }

  async getHistory() {
    try {
      const data = await this.fetchJson("/history");
      return { source: "Java ArrayList", records: data.records || [], totalDistanceKm: data.totalDistanceKm || 0 };
    } catch {
      const records = this.getLocalHistory();
      const totalDistanceKm = records.reduce((acc, r) => acc + Number(r.distanceKm || 0), 0);
      return { source: "LocalStorage Mirror", records, totalDistanceKm: Number(totalDistanceKm.toFixed(2)) };
    }
  }

  async getLeaderboard(sort = "score", algo = "mergesort") {
    try {
      const data = await this.fetchJson(`/leaderboard?sort=${encodeURIComponent(sort)}&algo=${encodeURIComponent(algo)}`);
      return { source: `Java ${data.algorithm}`, entries: data.entries || [] };
    } catch {
      const records = this.getLocalHistory();
      const sorted = this.localSort(records, sort, algo);
      return {
        source: `JS Mirror (${algo === "quicksort" ? "QuickSort" : "MergeSort"})`,
        entries: sorted.map((r, i) => ({ ...r, rank: i + 1 }))
      };
    }
  }

  async enqueueEvent(event) {
    this.localEventQueue.push(event);
    if (this.localEventQueue.length > 60) this.localEventQueue.shift();
    if (!this.javaConnected) return;
    try {
      await this.fetchJson("/events", { method: "POST", body: JSON.stringify(event) });
    } catch {
      this.javaConnected = false;
    }
  }

  async pushAction(action) {
    this.localActionStack.push(action);
    if (this.localActionStack.length > 32) this.localActionStack.shift();
    if (!this.javaConnected) return;
    try {
      await this.fetchJson("/actions", { method: "POST", body: JSON.stringify(action) });
    } catch {
      this.javaConnected = false;
    }
  }

  async getRecentActions(limit = 8) {
    try {
      const data = await this.fetchJson(`/actions?limit=${limit}`);
      return { source: "Java Stack (LIFO)", actions: data.recentActions || [] };
    } catch {
      const slice = this.localActionStack.slice(-limit).reverse();
      return { source: "Local Stack (LIFO)", actions: slice };
    }
  }

  async computeRankings(racers) {
    if (this.javaConnected) {
      try {
        const data = await this.fetchJson("/rankings", {
          method: "POST",
          body: JSON.stringify({ racers })
        });
        return data.standings || [];
      } catch {
        this.javaConnected = false;
      }
    }
    const sorted = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeSeconds - b.finishTimeSeconds;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.distanceMeters - a.distanceMeters;
    });
    const leaderDist = sorted.length ? sorted[0].distanceMeters : 0;
    return sorted.map((r, idx) => ({
      rank: idx + 1,
      racerId: r.racerId,
      name: r.name,
      isPlayer: r.isPlayer,
      distanceMeters: r.distanceMeters,
      speedKmh: r.speedKmh,
      finished: r.finished,
      gapMeters: Math.max(0, leaderDist - r.distanceMeters)
    }));
  }

  async getTrackGraph() {
    try {
      return await this.fetchJson("/track/graph");
    } catch {
      return LOCAL_GRAPH_FALLBACK;
    }
  }

  async findTrackPath(from = "start-gate", to = "neon-finish", mode = "fastest") {
    try {
      return await this.fetchJson(`/track/path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&mode=${encodeURIComponent(mode)}`);
    } catch {
      return this.localDijkstra(from, to, mode);
    }
  }

  localDijkstra(from, to, mode) {
    const { nodes, edges } = LOCAL_GRAPH_FALLBACK;
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const adj = new Map(nodes.map((n) => [n.id, []]));
    edges.forEach((e) => adj.get(e.fromId)?.push(e));

    if (mode === "bfs") {
      const queue = [from];
      const seen = new Set([from]);
      const prev = new Map();
      while (queue.length) {
        const u = queue.shift();
        if (u === to) break;
        for (const e of adj.get(u) || []) {
          if (!seen.has(e.toId)) {
            seen.add(e.toId);
            prev.set(e.toId, e);
            queue.push(e.toId);
          }
        }
      }
      return this.reconstructPath("BFS (Local Fallback)", from, to, prev, nodeMap);
    }

    const dist = new Map(nodes.map((n) => [n.id, Infinity]));
    const prev = new Map();
    const visited = new Set();
    dist.set(from, 0);

    while (visited.size < nodes.length) {
      let u = null;
      let best = Infinity;
      for (const [id, d] of dist.entries()) {
        if (!visited.has(id) && d < best) {
          best = d;
          u = id;
        }
      }
      if (!u || u === to) break;
      visited.add(u);
      for (const e of adj.get(u) || []) {
        const w = mode === "shortest" ? e.distanceKm : e.estimatedMinutes;
        const alt = dist.get(u) + w;
        if (alt < dist.get(e.toId)) {
          dist.set(e.toId, alt);
          prev.set(e.toId, e);
        }
      }
    }
    return this.reconstructPath(
      mode === "shortest" ? "Dijkstra Shortest (Local)" : "Dijkstra Fastest (Local)",
      from,
      to,
      prev,
      nodeMap
    );
  }

  reconstructPath(algorithm, from, to, prev, nodeMap) {
    const ids = [];
    const segments = [];
    let curr = to;
    while (curr !== from) {
      ids.push(curr);
      const edge = prev.get(curr);
      if (!edge) break;
      segments.push(edge);
      curr = edge.fromId;
    }
    ids.push(from);
    ids.reverse();
    segments.reverse();
    return {
      algorithm,
      nodeIds: ids,
      nodeNames: ids.map((id) => nodeMap.get(id)?.name || id),
      totalDistanceKm: Number(segments.reduce((s, e) => s + e.distanceKm, 0).toFixed(2)),
      totalMinutes: Number(segments.reduce((s, e) => s + e.estimatedMinutes, 0).toFixed(2)),
      segments
    };
  }

  getLocalHistory() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || "[]");
    } catch {
      return [];
    }
  }

  localSort(arr, sortBy, algo) {
    const list = [...arr];
    const cmp = (a, b) => {
      if (sortBy === "speed") return (b.topSpeedKmh - a.topSpeedKmh) || (b.score - a.score);
      if (sortBy === "time") return (a.durationSeconds - b.durationSeconds) || (b.score - a.score);
      return (b.score - a.score) || (b.topSpeedKmh - a.topSpeedKmh);
    };
    const mergeSort = (items) => {
      if (items.length <= 1) return items;
      const mid = Math.floor(items.length / 2);
      const left = mergeSort(items.slice(0, mid));
      const right = mergeSort(items.slice(mid));
      const out = [];
      let i = 0, j = 0;
      while (i < left.length && j < right.length) {
        out.push(cmp(left[i], right[j]) <= 0 ? left[i++] : right[j++]);
      }
      return out.concat(left.slice(i)).concat(right.slice(j));
    };
    if (algo === "quicksort") {
      const qs = (a, lo, hi) => {
        if (lo >= hi) return;
        const pivot = a[Math.floor((lo + hi) / 2)];
        let i = lo, j = hi;
        while (i <= j) {
          while (cmp(a[i], pivot) < 0) i++;
          while (cmp(a[j], pivot) > 0) j--;
          if (i <= j) {
            [a[i], a[j]] = [a[j], a[i]];
            i++;
            j--;
          }
        }
        if (lo < j) qs(a, lo, j);
        if (i < hi) qs(a, i, hi);
      };
      qs(list, 0, list.length - 1);
      return list;
    }
    return mergeSort(list);
  }
}
