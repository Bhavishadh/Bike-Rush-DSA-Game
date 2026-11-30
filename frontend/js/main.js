import { DEFAULT_BIKES, DEFAULT_SETTINGS, DIFFICULTIES } from "./config/gameConfig.js";
import { DsaBridge } from "./dsa/DsaBridge.js";
import { AudioEngine } from "./audio/AudioEngine.js";
import { RaceEngine } from "./three/RaceEngine.js";

const SETTINGS_STORAGE_KEY = "bikerush_settings_v1";

class BikeRushApp {
  constructor() {
    this.settings = this.loadSettings();
    this.dsa = new DsaBridge(this.settings.javaApiUrl);
    this.dsa.configure({ apiBase: this.settings.javaApiUrl, useJavaBackend: this.settings.useJavaBackend });

    this.audio = new AudioEngine();
    this.audio.setSettings(this.settings);

    this.bikes = DEFAULT_BIKES;
    this.selectedBikeId = this.bikes[0].id;
    this.selectedDifficulty = "Pro";
    this.selectedPathMode = "fastest";
    this.activeRoute = { name: "Sunset Viaduct -> Neon Finish", distanceKm: 4.5 };

    this.canvas = document.getElementById("game-canvas");
    this.engine = new RaceEngine(this.canvas, this.audio, this.dsa, {
      onHudUpdate: (data) => this.updateHud(data),
      onCountdown: (val) => this.showCountdown(val),
      onPopup: (text, type) => this.showPopup(text, type),
      onDamageFlash: () => this.flashDamage(),
      onRaceEnd: (summary) => this.handleRaceEnd(summary),
      onTogglePause: () => this.togglePause(),
      onCameraChange: (mode) => this.showPopup(`CAM: ${mode.toUpperCase()}`, "nearmiss"),
      onToggleMute: () => this.toggleMute()
    });
    this.engine.applySettings(this.settings);
    this.engine.setShowcaseBike(this.getSelectedBike());

    this.bindUi();
    this.initData();
  }

  loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || "null");
      return { ...DEFAULT_SETTINGS, ...(saved || {}) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  saveSettings() {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
  }

  getSelectedBike() {
    return this.bikes.find((b) => b.id === this.selectedBikeId) || this.bikes[0];
  }

  async initData() {
    await this.refreshDsaHealth();
    this.bikes = await this.dsa.getBikes();
    this.renderHomePreview();
    this.renderSetupBikes();
    this.renderDifficulties();
    await this.renderTrackGraph();
    this.refreshCareerSummary();
  }

  async refreshDsaHealth() {
    const pill = document.getElementById("dsa-status-pill");
    const text = document.getElementById("dsa-status-text");
    const status = await this.dsa.checkHealth();
    pill.classList.toggle("online", status.connected);
    text.textContent = status.connected ? "Java DSA Engine: Connected" : `Mode: ${status.mode}`;
  }

  async refreshCareerSummary() {
    const hist = await this.dsa.getHistory();
    const myRaces = hist.records.filter((r) => r.playerId === "player-1" || r.playerName === this.settings.playerName);
    const best = myRaces.reduce((m, r) => Math.max(m, r.score || 0), 0);
    document.getElementById("home-rider-name").textContent = this.settings.playerName;
    document.getElementById("home-best-score").textContent = best.toLocaleString();
    document.getElementById("home-races-count").textContent = String(myRaces.length);
  }

  bindUi() {
    // Home navigation
    document.getElementById("btn-play").addEventListener("click", () => {
      this.audio.playUiClick();
      this.showScreen("screen-setup");
      this.renderTrackGraph();
    });
    document.getElementById("btn-setup-back").addEventListener("click", () => {
      this.audio.playUiClick();
      this.showScreen("screen-home");
    });
    document.getElementById("btn-launch-race").addEventListener("click", () => {
      this.audio.playUiClick();
      this.launchRace();
    });

    // Modals
    document.getElementById("btn-leaderboard").addEventListener("click", () => {
      this.audio.playUiClick();
      this.openModal("modal-leaderboard");
      this.loadLeaderboardModal();
    });
    document.getElementById("btn-instructions").addEventListener("click", () => {
      this.audio.playUiClick();
      this.openModal("modal-instructions");
    });
    document.getElementById("btn-settings").addEventListener("click", () => {
      this.audio.playUiClick();
      this.populateSettingsForm();
      this.openModal("modal-settings");
    });
    document.getElementById("btn-exit").addEventListener("click", () => {
      this.audio.playUiClick();
      document.getElementById("exit-confirm-btns").classList.remove("hidden");
      document.getElementById("exit-done-btns").classList.add("hidden");
      document.getElementById("exit-msg").textContent = "Your race history and settings are preserved in memory/localStorage.";
      this.openModal("modal-exit");
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playUiClick();
        this.closeModal(btn.getAttribute("data-close-modal"));
      });
    });

    // Path mode chips
    document.querySelectorAll("[data-path-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playUiClick();
        document.querySelectorAll("[data-path-mode]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.selectedPathMode = btn.getAttribute("data-path-mode");
        this.renderTrackGraph();
      });
    });

    // Leaderboard tabs & filters
    document.querySelectorAll("[data-lb-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.audio.playUiClick();
        const target = btn.getAttribute("data-lb-tab");
        document.querySelectorAll("[data-lb-tab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        ["leaderboard", "history", "telemetry"].forEach((t) => {
          document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== target);
        });
        this.loadLeaderboardModal();
      });
    });
    document.getElementById("lb-sort-by").addEventListener("change", () => this.loadLeaderboardModal());
    document.getElementById("lb-sort-algo").addEventListener("change", () => this.loadLeaderboardModal());

    // Settings form
    const volInput = document.getElementById("set-volume");
    const sensInput = document.getElementById("set-sens");
    volInput.addEventListener("input", () => {
      document.getElementById("set-vol-val").textContent = `${volInput.value}%`;
    });
    sensInput.addEventListener("input", () => {
      document.getElementById("set-sens-val").textContent = `${sensInput.value}x`;
    });

    document.getElementById("settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      this.settings.playerName = document.getElementById("set-player-name").value.trim() || "Rider One";
      this.settings.masterVolume = Number(volInput.value) / 100;
      this.settings.engineAudio = document.getElementById("set-engine-audio").checked;
      this.settings.graphicsQuality = document.getElementById("set-quality").value;
      this.settings.cameraMode = document.getElementById("set-camera").value;
      this.settings.speedUnit = document.getElementById("set-unit").value;
      this.settings.steerSensitivity = Number(sensInput.value);
      this.settings.useJavaBackend = document.getElementById("set-java-sync").checked;

      this.saveSettings();
      this.audio.setSettings(this.settings);
      this.engine.applySettings(this.settings);
      this.dsa.configure({ apiBase: this.settings.javaApiUrl, useJavaBackend: this.settings.useJavaBackend });
      await this.refreshDsaHealth();
      this.renderHomePreview();
      this.refreshCareerSummary();
      this.closeModal("modal-settings");
    });

    // HUD Quick buttons
    document.getElementById("btn-hud-pause").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-hud-mute").addEventListener("click", () => this.toggleMute());
    document.getElementById("btn-hud-camera").addEventListener("click", () => {
      const mode = this.engine.cycleCamera();
      this.showPopup(`CAM: ${mode.toUpperCase()}`, "nearmiss");
    });

    // Pause Modal buttons
    document.getElementById("btn-pause-resume").addEventListener("click", () => this.togglePause());
    document.getElementById("btn-pause-restart").addEventListener("click", () => {
      this.closeModal("modal-pause");
      this.launchRace();
    });
    document.getElementById("btn-pause-settings").addEventListener("click", () => {
      this.populateSettingsForm();
      this.openModal("modal-settings");
    });
    document.getElementById("btn-pause-home").addEventListener("click", () => {
      this.closeModal("modal-pause");
      this.engine.returnToMenu();
      this.showScreen("screen-home");
    });

    // Results Modal buttons
    document.getElementById("btn-res-restart").addEventListener("click", () => {
      this.closeModal("modal-results");
      this.launchRace();
    });
    document.getElementById("btn-res-leaderboard").addEventListener("click", () => {
      this.closeModal("modal-results");
      this.engine.returnToMenu();
      this.showScreen("screen-home");
      this.openModal("modal-leaderboard");
      this.loadLeaderboardModal();
    });
    document.getElementById("btn-res-home").addEventListener("click", () => {
      this.closeModal("modal-results");
      this.engine.returnToMenu();
      this.showScreen("screen-home");
    });

    // Exit Modal buttons
    document.getElementById("btn-exit-cancel").addEventListener("click", () => this.closeModal("modal-exit"));
    document.getElementById("btn-exit-confirm").addEventListener("click", () => {
      this.engine.returnToMenu();
      document.getElementById("exit-confirm-btns").classList.add("hidden");
      document.getElementById("exit-done-btns").classList.remove("hidden");
      document.getElementById("exit-msg").textContent = "BIKE RUSH session safely paused. You may close this browser tab or relaunch below.";
    });
    document.getElementById("btn-exit-relaunch").addEventListener("click", () => {
      this.closeModal("modal-exit");
      this.showScreen("screen-home");
    });

    // Touch controls
    document.querySelectorAll("[data-touch]").forEach((btn) => {
      const action = btn.getAttribute("data-touch");
      const start = (e) => { e.preventDefault(); this.engine.setTouchControl(action, true); };
      const end = (e) => { e.preventDefault(); this.engine.setTouchControl(action, false); };
      btn.addEventListener("pointerdown", start);
      btn.addEventListener("pointerup", end);
      btn.addEventListener("pointerleave", end);
    });
  }

  showScreen(id) {
    ["screen-home", "screen-setup", "screen-hud"].forEach((s) => {
      document.getElementById(s).classList.toggle("hidden", s !== id);
    });
    document.getElementById("dsa-status-pill").classList.toggle("hidden", id === "screen-hud");
  }

  openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  renderHomePreview() {
    const bike = this.getSelectedBike();
    document.getElementById("home-bike-name").textContent = bike.name;
    document.getElementById("home-bike-cat").textContent = `${bike.category} • Top ${bike.topSpeedKmh} km/h`;
    document.getElementById("home-bike-stats").innerHTML = [
      ["TOP SPEED", Math.round((bike.topSpeedKmh / 350) * 100), `${bike.topSpeedKmh}`],
      ["ACCEL", Math.round(bike.acceleration * 100), `${Math.round(bike.acceleration * 100)}`],
      ["HANDLING", Math.round(bike.handling * 100), `${Math.round(bike.handling * 100)}`],
      ["NITRO", Math.round((bike.nitroCapacity / 140) * 100), `${bike.nitroCapacity}`]
    ].map(([label, pct, val]) => `
      <div class="stat-row">
        <span>${label}</span>
        <div class="stat-track"><div class="stat-fill" style="width:${pct}%"></div></div>
        <strong>${val}</strong>
      </div>
    `).join("");
  }

  renderSetupBikes() {
    const container = document.getElementById("bike-list");
    container.innerHTML = this.bikes.map((b) => `
      <div class="bike-card ${b.id === this.selectedBikeId ? "selected" : ""}" data-bike-id="${b.id}">
        <div class="bike-card-head">
          <strong>${b.name}</strong>
          <span class="bike-swatch" style="background:${b.primaryColor}"></span>
        </div>
        <div class="muted">${b.category} • ${b.topSpeedKmh} km/h • Nitro ${b.nitroCapacity}</div>
      </div>
    `).join("");

    container.querySelectorAll("[data-bike-id]").forEach((el) => {
      el.addEventListener("click", () => {
        this.audio.playUiClick();
        this.selectedBikeId = el.getAttribute("data-bike-id");
        this.renderSetupBikes();
        this.renderHomePreview();
        this.engine.setShowcaseBike(this.getSelectedBike());
      });
    });
  }

  renderDifficulties() {
    const container = document.getElementById("difficulty-list");
    container.innerHTML = Object.values(DIFFICULTIES).map((d) => `
      <div class="diff-card ${d.id === this.selectedDifficulty ? "selected" : ""}" data-diff-id="${d.id}">
        <strong>${d.label}</strong>
        <span>${d.raceDistanceKm} km • ${d.scoreMultiplier}x</span>
      </div>
    `).join("");

    container.querySelectorAll("[data-diff-id]").forEach((el) => {
      el.addEventListener("click", () => {
        this.audio.playUiClick();
        this.selectedDifficulty = el.getAttribute("data-diff-id");
        this.renderDifficulties();
        this.renderTrackGraph();
      });
    });
  }

  async renderTrackGraph() {
    const graph = await this.dsa.getTrackGraph();
    const path = await this.dsa.findTrackPath("start-gate", "neon-finish", this.selectedPathMode);
    const activeNodes = new Set(path.nodeIds || []);
    const activeEdgePairs = new Set((path.segments || []).map((s) => `${s.fromId}->${s.toId}`));
    const nodeMap = new Map((graph.nodes || []).map((n) => [n.id, n]));

    const svg = document.getElementById("track-graph-svg");
    const lines = (graph.edges || []).map((e) => {
      const a = nodeMap.get(e.fromId);
      const b = nodeMap.get(e.toId);
      if (!a || !b) return "";
      const active = activeEdgePairs.has(`${e.fromId}->${e.toId}`);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        stroke="${active ? "#00e5ff" : "rgba(255,255,255,0.2)"}"
        stroke-width="${active ? 2.1 : 1.0}" />`;
    }).join("");

    const circles = (graph.nodes || []).map((n) => {
      const active = activeNodes.has(n.id);
      return `
        <g>
          <circle cx="${n.x}" cy="${n.y}" r="${active ? 4.2 : 3.0}"
            fill="${active ? "#ff2e4c" : "#3a4559"}" stroke="#fff" stroke-width="0.9" />
          <text x="${n.x}" y="${n.y - 6}" text-anchor="middle" fill="#dce6f5" font-size="3.9" font-weight="700">${n.name.split(" ")[0]}</text>
        </g>
      `;
    }).join("");

    svg.innerHTML = lines + circles;

    const diffDist = DIFFICULTIES[this.selectedDifficulty]?.raceDistanceKm || 4.5;
    const routeName = (path.nodeNames || []).join(" → ");
    this.activeRoute = {
      name: routeName || "Coastal Tollgate → Apex Finish Plaza",
      distanceKm: Math.max(diffDist, path.totalDistanceKm || diffDist)
    };
    document.getElementById("route-summary").innerHTML = `
      <strong>${path.algorithm}:</strong> ${routeName}<br/>
      <span class="muted">Graph Distance: ${path.totalDistanceKm} km • Est. Time: ${path.totalMinutes} min • Race Length: ${this.activeRoute.distanceKm.toFixed(1)} km</span>
    `;
  }

  launchRace() {
    this.closeModal("modal-pause");
    this.closeModal("modal-results");
    this.showScreen("screen-hud");
    document.getElementById("fx-nitro").classList.add("hidden");
    document.getElementById("fx-damage").classList.add("hidden");
    document.getElementById("hud-route-label").textContent = this.activeRoute.name;
    document.getElementById("hud-difficulty-badge").textContent = this.selectedDifficulty.toUpperCase();

    this.engine.startRace({
      bike: this.getSelectedBike(),
      difficultyKey: this.selectedDifficulty,
      routeInfo: this.activeRoute
    });
  }

  togglePause() {
    if (this.engine.state === "PAUSED") {
      this.closeModal("modal-pause");
      this.engine.resumeRace();
    } else if (this.engine.pauseRace()) {
      this.openModal("modal-pause");
    }
  }

  toggleMute() {
    this.settings.engineAudio = !this.settings.engineAudio;
    this.saveSettings();
    this.audio.setSettings(this.settings);
    document.getElementById("btn-hud-mute").textContent = this.settings.engineAudio ? "SFX" : "MUTED";
  }

  showCountdown(val) {
    const el = document.getElementById("hud-countdown");
    el.textContent = String(val);
    el.classList.remove("hidden");
    if (val === "GO!") {
      setTimeout(() => el.classList.add("hidden"), 700);
    }
  }

  showPopup(text, type = "nearmiss") {
    const el = document.getElementById("hud-popup");
    el.textContent = text;
    el.className = `hud-popup ${type}`;
    el.classList.remove("hidden");
    clearTimeout(this.popupTimer);
    this.popupTimer = setTimeout(() => el.classList.add("hidden"), 1150);
  }

  flashDamage() {
    const el = document.getElementById("fx-damage");
    el.classList.remove("hidden");
    clearTimeout(this.dmgTimer);
    this.dmgTimer = setTimeout(() => el.classList.add("hidden"), 240);
  }

  updateHud(d) {
    const useMph = this.settings.speedUnit === "mph";
    const dispSpeed = Math.round(useMph ? d.speedKmh * 0.621371 : d.speedKmh);
    const dispTop = Math.round(useMph ? d.topSpeedReached * 0.621371 : d.topSpeedReached);

    document.getElementById("hud-speed").textContent = String(dispSpeed);
    document.getElementById("hud-speed-unit").textContent = useMph ? "MPH" : "KM/H";
    document.getElementById("hud-topspeed").textContent = String(dispTop);

    const speedRatio = Math.min(1, d.speedKmh / 350);
    document.getElementById("hud-speed-arc").style.strokeDasharray = `${Math.round(speedRatio * 264)} 360`;

    const gear = Math.min(6, Math.max(1, Math.ceil((d.speedKmh / 320) * 6)));
    document.getElementById("hud-gear").textContent = String(gear);

    const nitroPct = Math.round((d.nitro / d.maxNitro) * 100);
    document.getElementById("hud-nitro-pct").textContent = `${nitroPct}%`;
    document.getElementById("hud-nitro-fill").style.width = `${nitroPct}%`;
    document.getElementById("fx-nitro").classList.toggle("hidden", !d.nitroActive);

    const suffixes = ["st", "nd", "rd", "th"];
    document.getElementById("hud-pos").textContent = String(d.position);
    document.getElementById("hud-pos-suffix").textContent = suffixes[d.position - 1] || "th";
    document.getElementById("hud-score").textContent = d.score.toLocaleString();
    document.getElementById("hud-nearmiss").textContent = String(d.nearMisses);

    const distKm = (d.distanceMeters / 1000).toFixed(2);
    const targetKm = (d.targetMeters / 1000).toFixed(2);
    document.getElementById("hud-distance").textContent = `${distKm} / ${targetKm} km`;
    document.getElementById("hud-progress-fill").style.width = `${Math.min(100, (d.distanceMeters / d.targetMeters) * 100)}%`;

    const mins = Math.floor(d.elapsedSeconds / 60);
    const secs = (d.elapsedSeconds % 60).toFixed(1).padStart(4, "0");
    document.getElementById("hud-time").textContent = `${String(mins).padStart(2, "0")}:${secs}`;

    document.getElementById("hud-integrity-text").textContent = `${d.integrity}%`;
    document.getElementById("hud-integrity-fill").style.width = `${d.integrity}%`;

    if (d.standings && d.standings.length) {
      document.getElementById("hud-standings").innerHTML = d.standings.map((r) => `
        <div class="standing-row ${r.isPlayer ? "is-player" : ""}">
          <span>#${r.rank} ${r.name.split(" ")[0]}</span>
          <span>${r.rank === 1 ? "LEAD" : `-${Math.round(r.gapMeters)}m`}</span>
        </div>
      `).join("");
    }

    const recent = this.dsa.localActionStack.slice(-3).reverse();
    document.getElementById("hud-action-feed").innerHTML = recent.length
      ? `<strong>Action Stack (LIFO)</strong>` + recent.map((a) => `<div>${a.actionType} • ${a.speedKmh} km/h</div>`).join("")
      : `<strong>Action Stack (LIFO)</strong><div class="muted">Steer / Nitro to log</div>`;
  }

  async handleRaceEnd(summary) {
    document.getElementById("fx-nitro").classList.add("hidden");
    await this.dsa.recordRace(summary);
    this.refreshCareerSummary();

    const crashed = summary.status === "CRASHED";
    document.getElementById("res-eyebrow").textContent = crashed ? "BIKE WRECKED" : "CHECKERED FLAG";
    document.getElementById("res-title").textContent = crashed
      ? "CRASHED OUT!"
      : `${summary.position}${["st", "nd", "rd", "th"][summary.position - 1] || "th"} PLACE FINISH!`;
    document.getElementById("res-subtitle").textContent = this.dsa.javaConnected
      ? "Race saved to Java ArrayList & HashMap Player Profile."
      : "Race saved to LocalStorage mirror (Java DSA Offline Fallback).";

    document.getElementById("res-pos").textContent = `${summary.position} / ${summary.totalRacers}`;
    document.getElementById("res-score").textContent = summary.score.toLocaleString();
    document.getElementById("res-speed").textContent = `${summary.topSpeedKmh} km/h`;
    document.getElementById("res-dist").textContent = `${summary.distanceKm.toFixed(2)} km`;
    document.getElementById("res-time").textContent = `${summary.durationSeconds.toFixed(1)} s`;
    document.getElementById("res-nearmiss").textContent = String(summary.nearMisses);
    this.openModal("modal-results");
  }

  async loadLeaderboardModal() {
    const sortBy = document.getElementById("lb-sort-by").value;
    const algo = document.getElementById("lb-sort-algo").value;
    const lb = await this.dsa.getLeaderboard(sortBy, algo);
    document.getElementById("lb-source-badge").textContent = lb.source;
    document.getElementById("lb-tbody").innerHTML = lb.entries.map((e) => `
      <tr>
        <td><strong>#${e.rank}</strong></td>
        <td>${e.playerName}</td>
        <td>${e.bikeName}</td>
        <td>${e.difficulty}</td>
        <td><strong>${Number(e.score).toLocaleString()}</strong></td>
        <td>${e.topSpeedKmh} km/h</td>
        <td>${Number(e.durationSeconds).toFixed(1)}s</td>
      </tr>
    `).join("");

    const hist = await this.dsa.getHistory();
    document.getElementById("history-source-badge").textContent = hist.source;
    document.getElementById("history-meta").textContent = `${hist.records.length} races • ${hist.totalDistanceKm} km total`;
    document.getElementById("history-tbody").innerHTML = hist.records.map((r) => `
      <tr>
        <td>${r.playerName}</td>
        <td>${r.bikeName}</td>
        <td>${r.routeName}</td>
        <td>${r.status}</td>
        <td>${r.position}/${r.totalRacers}</td>
        <td>${Number(r.score).toLocaleString()}</td>
        <td>${Number(r.distanceKm).toFixed(2)} km</td>
      </tr>
    `).join("");

    const actionsRes = await this.dsa.getRecentActions(8);
    document.getElementById("telemetry-stack-list").innerHTML = actionsRes.actions.length
      ? actionsRes.actions.map((a) => `<li><strong>${a.actionType}</strong> — ${a.detail} (${a.speedKmh} km/h)</li>`).join("")
      : `<li class="muted">No maneuvers recorded yet. Ride a race!</li>`;

    let queueItems = this.dsa.localEventQueue.slice(-8).reverse();
    if (this.dsa.javaConnected) {
      try {
        const qData = await this.dsa.fetchJson("/events");
        queueItems = [...(qData.pending || []), ...(qData.processedLog || [])].slice(-8).reverse();
      } catch {
        // Use local queue snapshot
      }
    }
    document.getElementById("telemetry-queue-list").innerHTML = queueItems.length
      ? queueItems.map((ev) => `<li><strong>${ev.type}</strong> — ${ev.message} (${ev.pointsDelta >= 0 ? "+" : ""}${ev.pointsDelta})</li>`).join("")
      : `<li class="muted">No race events queued yet.</li>`;
  }

  populateSettingsForm() {
    document.getElementById("set-player-name").value = this.settings.playerName;
    const volPct = Math.round(this.settings.masterVolume * 100);
    document.getElementById("set-volume").value = volPct;
    document.getElementById("set-vol-val").textContent = `${volPct}%`;
    document.getElementById("set-engine-audio").checked = this.settings.engineAudio;
    document.getElementById("set-quality").value = this.settings.graphicsQuality;
    document.getElementById("set-camera").value = this.settings.cameraMode;
    document.getElementById("set-unit").value = this.settings.speedUnit;
    document.getElementById("set-sens").value = this.settings.steerSensitivity;
    document.getElementById("set-sens-val").textContent = `${this.settings.steerSensitivity}x`;
    document.getElementById("set-java-sync").checked = this.settings.useJavaBackend;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new BikeRushApp();
});
