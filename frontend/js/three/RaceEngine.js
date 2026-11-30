import * as THREE from "three";
import { CPU_ROSTER, DIFFICULTIES } from "../config/gameConfig.js";
import { EnvironmentManager, LANE_CENTERS, ROAD_WIDTH } from "./EnvironmentManager.js";
import { MeshFactory } from "./MeshFactory.js";

const TRAFFIC_COLORS = ["#3a86ff", "#e63946", "#f4a261", "#2ec4b6", "#adb5bd", "#ffd166", "#8338ec"];
const TRAFFIC_VARIANTS = ["sedan", "suv", "coupe", "van"];

/**
 * Core Three.js 3D racing engine: handles showcase mode, race countdown,
 * motorcycle physics, steering/lean, nitro, AI opponents, traffic cars,
 * AABB collisions, crash particles, camera modes, and telemetry callbacks.
 */
export class RaceEngine {
  constructor(canvas, audioEngine, dsaBridge, callbacks) {
    this.canvas = canvas;
    this.audio = audioEngine;
    this.dsa = dsaBridge;
    this.callbacks = callbacks;

    this.state = "MENU"; // MENU | COUNTDOWN | RACING | PAUSED | CRASHED | FINISHED
    this.keys = new Set();
    this.touchControls = { throttle: false, brake: false, left: false, right: false, nitro: false };
    this.cameraModes = ["chase", "high", "low"];
    this.cameraModeIndex = 0;

    this.settings = { graphicsQuality: "high", cameraMode: "chase", steerSensitivity: 1.0, speedUnit: "kmh" };
    this.activeBike = null;
    this.difficulty = DIFFICULTIES.Pro;
    this.routeInfo = { name: "Sunset Viaduct -> Neon Finish", distanceKm: 4.5 };

    this.lastTime = performance.now();
    this.showcaseAngle = 0;
    this.rankingSyncTimer = 0;
    this.actionLogCooldown = 0;
    this.shakeIntensity = 0;

    this.traffic = [];
    this.cpuRacers = [];
    this.particles = [];
    this.player = null;

    this.initRendererAndScene();
    this.bindInput();
    this.animate();
  }

  initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131726);
    this.scene.fog = new THREE.FogExp2(0x1b1f33, 0.0058);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 600);
    this.camera.position.set(0, 2.8, 6.2);

    // Three-point + hemisphere sunset lighting
    const hemiLight = new THREE.HemisphereLight(0x88b2ff, 0x2c221e, 1.05);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb57a, 2.2);
    this.sunLight.position.set(22, 36, -45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0x00e5ff, 0.75);
    rimLight.position.set(-18, 12, 24);
    this.scene.add(rimLight);

    this.environment = new EnvironmentManager(this.scene);

    window.addEventListener("resize", () => this.onResize());
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    const idx = this.cameraModes.indexOf(this.settings.cameraMode);
    if (idx >= 0) this.cameraModeIndex = idx;

    const quality = this.settings.graphicsQuality || "high";
    if (quality === "low") {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (quality === "medium") {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
    }
  }

  cycleCamera() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % this.cameraModes.length;
    return this.cameraModes[this.cameraModeIndex];
  }

  setShowcaseBike(bikeSpec) {
    this.activeBike = bikeSpec;
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh);
    }
    this.playerMesh = MeshFactory.createMotorcycle({
      primaryColor: bikeSpec.primaryColor,
      accentColor: bikeSpec.accentColor,
      isPlayer: true
    });
    this.playerMesh.position.set(0, 0, 0);
    this.scene.add(this.playerMesh);
  }

  clearRaceEntities() {
    this.traffic.forEach((t) => this.scene.remove(t.mesh));
    this.traffic = [];
    this.cpuRacers.forEach((c) => this.scene.remove(c.mesh));
    this.cpuRacers = [];
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles = [];
  }

  startRace({ bike, difficultyKey, routeInfo }) {
    this.activeBike = bike;
    this.difficulty = DIFFICULTIES[difficultyKey] || DIFFICULTIES.Pro;
    this.routeInfo = routeInfo || { name: "Sunset Express", distanceKm: this.difficulty.raceDistanceKm };

    this.clearRaceEntities();
    this.environment.reset();
    this.setShowcaseBike(bike);

    const targetMeters = Math.round((this.routeInfo.distanceKm || this.difficulty.raceDistanceKm) * 1000);

    this.player = {
      x: LANE_CENTERS[1],
      speedKmh: 0,
      topSpeedReached: 0,
      distanceMeters: 0,
      targetMeters,
      leanAngle: 0,
      nitro: bike.nitroCapacity,
      maxNitro: bike.nitroCapacity,
      nitroActive: false,
      integrity: this.difficulty.maxIntegrity,
      score: 0,
      nearMisses: 0,
      overtakes: 0,
      elapsedSeconds: 0,
      hitCooldown: 0,
      lastActionType: ""
    };
    this.playerMesh.position.set(this.player.x, 0, 0);
    this.playerMesh.userData.leanGroup.rotation.set(0, 0, 0);

    // Spawn 3 CPU rivals on starting grid
    const gridLanes = [LANE_CENTERS[0], LANE_CENTERS[2], LANE_CENTERS[3]];
    CPU_ROSTER.forEach((cpu, idx) => {
      const mesh = MeshFactory.createMotorcycle({
        primaryColor: cpu.primaryColor,
        accentColor: cpu.accentColor,
        isPlayer: false
      });
      const startZ = -4 - idx * 3.5;
      mesh.position.set(gridLanes[idx], 0, startZ);
      this.scene.add(mesh);

      this.cpuRacers.push({
        id: cpu.id,
        name: cpu.name,
        mesh,
        x: gridLanes[idx],
        targetX: gridLanes[idx],
        distanceMeters: Math.abs(startZ),
        speedKmh: 0,
        maxSpeedKmh: (255 + idx * 14) * this.difficulty.cpuSkill,
        accel: 34 + idx * 4,
        leanAngle: 0,
        finished: false,
        finishTimeSeconds: 0,
        wasAhead: true
      });
    });

    // Spawn initial highway traffic ahead
    for (let i = 0; i < this.difficulty.trafficCount; i++) {
      this.spawnTrafficVehicle(-55 - i * (280 / this.difficulty.trafficCount) - Math.random() * 12);
    }

    this.state = "COUNTDOWN";
    this.countdownTimer = 3.2;
    this.lastBeepSecond = 4;
    this.shakeIntensity = 0;
    this.audio.startEngine();
    this.callbacks.onCountdown?.(3);
  }

  spawnTrafficVehicle(zPos) {
    const variant = TRAFFIC_VARIANTS[Math.floor(Math.random() * TRAFFIC_VARIANTS.length)];
    const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
    const laneIndex = Math.floor(Math.random() * LANE_CENTERS.length);
    const mesh = MeshFactory.createTrafficVehicle(variant, color);
    mesh.position.set(LANE_CENTERS[laneIndex], 0, zPos);
    this.scene.add(mesh);

    const minS = this.difficulty.trafficMinSpeed;
    const maxS = this.difficulty.trafficMaxSpeed;
    this.traffic.push({
      mesh,
      laneIndex,
      x: LANE_CENTERS[laneIndex],
      z: zPos,
      speedKmh: minS + Math.random() * (maxS - minS),
      nearMissed: false,
      halfW: mesh.userData.halfWidth,
      halfL: mesh.userData.halfLength
    });
  }

  pauseRace() {
    if (this.state === "RACING" || this.state === "COUNTDOWN") {
      this.prevActiveState = this.state;
      this.state = "PAUSED";
      this.audio.updateEngine(0, 300, false, true);
      return true;
    }
    return false;
  }

  resumeRace() {
    if (this.state === "PAUSED") {
      this.state = this.prevActiveState || "RACING";
      this.lastTime = performance.now();
      return true;
    }
    return false;
  }

  returnToMenu() {
    this.state = "MENU";
    this.audio.stopEngine();
    this.clearRaceEntities();
    this.environment.reset();
    if (this.activeBike) {
      this.setShowcaseBike(this.activeBike);
    }
  }

  bindInput() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      this.keys.add(code);

      if (code === "KeyP" || code === "Escape") {
        if (this.state === "RACING" || this.state === "COUNTDOWN") {
          this.callbacks.onTogglePause?.();
        } else if (this.state === "PAUSED") {
          this.callbacks.onTogglePause?.();
        }
      } else if (code === "KeyC" && (this.state === "RACING" || this.state === "COUNTDOWN")) {
        const mode = this.cycleCamera();
        this.callbacks.onCameraChange?.(mode);
      } else if (code === "KeyM") {
        this.callbacks.onToggleMute?.();
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
  }

  setTouchControl(control, active) {
    this.touchControls[control] = active;
  }

  isPressed(action) {
    if (action === "up") return this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.touchControls.throttle;
    if (action === "down") return this.keys.has("KeyS") || this.keys.has("ArrowDown") || this.touchControls.brake;
    if (action === "left") return this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.touchControls.left;
    if (action === "right") return this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.touchControls.right;
    if (action === "nitro") return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("Space") || this.touchControls.nitro;
    return false;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.state === "MENU") {
      this.updateShowcase(dt);
    } else if (this.state === "COUNTDOWN") {
      this.updateCountdown(dt);
    } else if (this.state === "RACING") {
      this.updateRace(dt);
    } else if (this.state === "CRASHED" || this.state === "FINISHED") {
      this.updatePostRaceParticles(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateShowcase(dt) {
    this.showcaseAngle += dt * 0.42;
    this.environment.update(14, dt, 0, 99999);
    if (this.playerMesh) {
      this.playerMesh.position.set(0, 0, 0);
      this.playerMesh.userData.frontWheel.rotation.x -= dt * 11;
      this.playerMesh.userData.rearWheel.rotation.x -= dt * 11;
      this.playerMesh.userData.leanGroup.rotation.z = Math.sin(this.showcaseAngle * 0.7) * 0.06;
    }
    const radius = 4.2;
    this.camera.position.set(
      Math.sin(this.showcaseAngle) * radius,
      1.75 + Math.sin(this.showcaseAngle * 0.5) * 0.25,
      Math.cos(this.showcaseAngle) * radius
    );
    this.camera.lookAt(0, 0.85, 0);
  }

  updateCountdown(dt) {
    this.countdownTimer -= dt;
    const sec = Math.ceil(this.countdownTimer);
    if (sec < this.lastBeepSecond && sec >= 1) {
      this.lastBeepSecond = sec;
      this.audio.playCountdownBeep(false);
      this.callbacks.onCountdown?.(sec);
    }
    this.updateCamera(dt, false);
    this.audio.updateEngine(45, this.activeBike.topSpeedKmh, false, false);

    if (this.countdownTimer <= 0) {
      this.state = "RACING";
      this.audio.playCountdownBeep(true);
      this.callbacks.onCountdown?.("GO!");
      this.dsa.enqueueEvent({
        eventId: "evt-start-" + Date.now(),
        type: "RACE_START",
        message: `Race launched on ${this.routeInfo.name}`,
        pointsDelta: 0,
        raceTimeSeconds: 0,
        timestampMs: Date.now()
      });
    }
  }

  updateRace(dt) {
    const p = this.player;
    const bike = this.activeBike;
    p.elapsedSeconds += dt;
    if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
    if (this.actionLogCooldown > 0) this.actionLogCooldown -= dt;

    const throttle = this.isPressed("up");
    const brake = this.isPressed("down");
    const steerLeft = this.isPressed("left");
    const steerRight = this.isPressed("right");
    const wantNitro = this.isPressed("nitro");

    // Nitro handling
    if (wantNitro && p.nitro > 4 && p.speedKmh > 40) {
      if (!p.nitroActive && this.actionLogCooldown <= 0) {
        this.logPlayerAction("NITRO_BOOST", "Nitro surge engaged");
      }
      p.nitroActive = true;
      p.nitro = Math.max(0, p.nitro - 28 * dt);
    } else {
      p.nitroActive = false;
      p.nitro = Math.min(p.maxNitro, p.nitro + 7.5 * dt);
    }

    // Speed physics
    const effectiveTopSpeed = bike.topSpeedKmh * (p.nitroActive ? 1.22 : 1.0);
    const accelRate = (55 + bike.acceleration * 58) * (p.nitroActive ? 1.55 : 1.0);
    const brakeRate = 110 + bike.braking * 90;

    if (throttle || p.nitroActive) {
      const curve = 1 - Math.pow(Math.min(1, p.speedKmh / effectiveTopSpeed), 1.7) * 0.55;
      p.speedKmh = Math.min(effectiveTopSpeed, p.speedKmh + accelRate * curve * dt);
    } else if (brake) {
      p.speedKmh = Math.max(0, p.speedKmh - brakeRate * dt);
    } else {
      // Natural aerodynamic drag / engine braking
      p.speedKmh = Math.max(0, p.speedKmh - (16 + p.speedKmh * 0.08) * dt);
    }

    if (p.speedKmh > p.topSpeedReached) {
      p.topSpeedReached = p.speedKmh;
    }

    const speedMps = p.speedKmh / 3.6;
    p.distanceMeters += speedMps * dt;

    // Score accumulation from speed & distance
    p.score += speedMps * dt * 1.8 * this.difficulty.scoreMultiplier * (p.nitroActive ? 1.4 : 1.0);

    // Steering & lean angle
    const steerInput = (steerLeft ? -1 : 0) + (steerRight ? 1 : 0);
    const steerRate = (6.8 + bike.handling * 5.2) * (this.settings.steerSensitivity || 1.0);
    const speedSteerFactor = Math.min(1, 0.35 + p.speedKmh / 140);
    p.x += steerInput * steerRate * speedSteerFactor * dt;

    if (steerInput !== 0 && this.actionLogCooldown <= 0) {
      this.logPlayerAction(steerInput < 0 ? "STEER_LEFT" : "STEER_RIGHT", `Lane X=${p.x.toFixed(1)}m`);
      this.actionLogCooldown = 0.45;
    } else if (brake && this.actionLogCooldown <= 0 && p.speedKmh > 60) {
      this.logPlayerAction("BRAKE_CHECK", "Hard braking");
      this.actionLogCooldown = 0.55;
    }

    // Highway guardrail boundary check
    const maxLateral = ROAD_WIDTH * 0.5 - 0.85;
    if (p.x < -maxLateral) {
      p.x = -maxLateral;
      this.applyGuardrailScrape();
    } else if (p.x > maxLateral) {
      p.x = maxLateral;
      this.applyGuardrailScrape();
    }

    const targetLean = -steerInput * 0.44 * speedSteerFactor;
    p.leanAngle += (targetLean - p.leanAngle) * Math.min(1, dt * 11);

    // Animate player bike mesh
    this.playerMesh.position.x = p.x;
    this.playerMesh.userData.leanGroup.rotation.z = p.leanAngle;
    this.playerMesh.userData.leanGroup.rotation.x = brake ? 0.05 : (p.nitroActive ? -0.05 : 0);
    const wheelSpin = speedMps * dt * 2.8;
    this.playerMesh.userData.frontWheel.rotation.x -= wheelSpin;
    this.playerMesh.userData.rearWheel.rotation.x -= wheelSpin;
    this.playerMesh.userData.brakeLightMat.color.setHex(brake ? 0xff4d6d : 0xaa0e22);
    this.playerMesh.userData.flames.forEach((f) => {
      f.visible = p.nitroActive;
      if (p.nitroActive) {
        f.scale.set(1, 0.8 + Math.random() * 0.6, 1);
      }
    });

    // Update scrolling highway & scenery
    this.environment.update(speedMps, dt, p.distanceMeters, p.targetMeters);

    // Update CPU opponents
    this.updateCpuRacers(dt, speedMps);

    // Update Traffic & check Near Miss / Collisions
    this.updateTraffic(dt, speedMps);

    // Update particles & camera
    this.updatePostRaceParticles(dt);
    this.updateCamera(dt, p.nitroActive);
    this.audio.updateEngine(p.speedKmh, bike.topSpeedKmh, p.nitroActive, false);

    // Periodically compute rankings via Java PriorityQueue
    this.rankingSyncTimer += dt;
    let standings = null;
    if (this.rankingSyncTimer >= 0.35) {
      this.rankingSyncTimer = 0;
      const racersPayload = [
        {
          racerId: "player-1",
          name: this.settings.playerName || "Rider One",
          isPlayer: true,
          distanceMeters: p.distanceMeters,
          speedKmh: p.speedKmh,
          finished: false,
          finishTimeSeconds: 0
        },
        ...this.cpuRacers.map((c) => ({
          racerId: c.id,
          name: c.name,
          isPlayer: false,
          distanceMeters: c.distanceMeters,
          speedKmh: c.speedKmh,
          finished: c.finished,
          finishTimeSeconds: c.finishTimeSeconds
        }))
      ];
      this.dsa.computeRankings(racersPayload).then((ranked) => {
        this.latestStandings = ranked;
      });
    }

    // Immediate local rank fallback for smooth 60fps HUD
    const allRacers = [
      { isPlayer: true, distance: p.distanceMeters },
      ...this.cpuRacers.map((c) => ({ isPlayer: false, distance: c.distanceMeters, finished: c.finished }))
    ].sort((a, b) => b.distance - a.distance);
    const position = allRacers.findIndex((r) => r.isPlayer) + 1;

    this.callbacks.onHudUpdate?.({
      speedKmh: p.speedKmh,
      topSpeedReached: p.topSpeedReached,
      distanceMeters: p.distanceMeters,
      targetMeters: p.targetMeters,
      nitro: p.nitro,
      maxNitro: p.maxNitro,
      nitroActive: p.nitroActive,
      integrity: p.integrity,
      score: Math.round(p.score),
      position,
      totalRacers: 4,
      nearMisses: p.nearMisses,
      elapsedSeconds: p.elapsedSeconds,
      standings: this.latestStandings || []
    });

    // Check finish line
    if (p.distanceMeters >= p.targetMeters) {
      this.finishRace(position);
    }
  }

  updateCpuRacers(dt, playerSpeedMps) {
    const p = this.player;
    for (const cpu of this.cpuRacers) {
      if (!cpu.finished) {
        // AI speed modulation + occasional slipstream surge
        const rubberBand = cpu.distanceMeters < p.distanceMeters - 45 ? 1.07 : (cpu.distanceMeters > p.distanceMeters + 85 ? 0.93 : 1.0);
        const targetSpeed = cpu.maxSpeedKmh * rubberBand;
        if (cpu.speedKmh < targetSpeed) {
          cpu.speedKmh = Math.min(targetSpeed, cpu.speedKmh + cpu.accel * dt);
        } else {
          cpu.speedKmh = Math.max(targetSpeed, cpu.speedKmh - 25 * dt);
        }

        // AI traffic avoidance: look ahead relative to world distance
        const cpuRelZ = -(cpu.distanceMeters - p.distanceMeters);
        for (const t of this.traffic) {
          const dz = cpuRelZ - t.z; // positive if traffic is ahead of CPU (-Z)
          if (dz > 0 && dz < 26 && Math.abs(cpu.x - t.x) < 1.9) {
            const openLane = LANE_CENTERS.find((lx) => Math.abs(lx - t.x) > 2.4);
            if (openLane !== undefined) cpu.targetX = openLane;
            break;
          }
        }

        const prevX = cpu.x;
        cpu.x += (cpu.targetX - cpu.x) * Math.min(1, dt * 4.5);
        cpu.leanAngle = -(cpu.x - prevX) * 6.0;
        cpu.distanceMeters += (cpu.speedKmh / 3.6) * dt;

        if (cpu.distanceMeters >= p.targetMeters) {
          cpu.finished = true;
          cpu.finishTimeSeconds = p.elapsedSeconds;
        }

        // Overtake detection
        if (cpu.wasAhead && p.distanceMeters > cpu.distanceMeters + 1.5) {
          cpu.wasAhead = false;
          p.overtakes++;
          const bonus = Math.round(500 * this.difficulty.scoreMultiplier);
          p.score += bonus;
          this.callbacks.onPopup?.(`OVERTAKE ${cpu.name.split(" ")[0].toUpperCase()} +${bonus}`, "overtake");
          this.dsa.enqueueEvent({
            eventId: "evt-ov-" + Date.now(),
            type: "OVERTAKE",
            message: `Overtook ${cpu.name}`,
            pointsDelta: bonus,
            raceTimeSeconds: p.elapsedSeconds,
            timestampMs: Date.now()
          });
        } else if (!cpu.wasAhead && cpu.distanceMeters > p.distanceMeters + 4.0) {
          cpu.wasAhead = true;
        }
      }

      const relZ = -(cpu.distanceMeters - p.distanceMeters);
      cpu.mesh.position.set(cpu.x, 0, relZ);
      cpu.mesh.visible = relZ > -360 && relZ < 40;
      cpu.mesh.userData.leanGroup.rotation.z = THREE.MathUtils.clamp(cpu.leanAngle, -0.35, 0.35);
      const spin = (cpu.speedKmh / 3.6) * dt * 2.8;
      cpu.mesh.userData.frontWheel.rotation.x -= spin;
      cpu.mesh.userData.rearWheel.rotation.x -= spin;
    }
  }

  updateTraffic(dt, playerSpeedMps) {
    const p = this.player;
    for (const t of this.traffic) {
      const trafficMps = t.speedKmh / 3.6;
      // Traffic travels forward (-Z) at trafficMps while world shifts +Z by playerSpeedMps
      t.z += (playerSpeedMps - trafficMps) * dt;
      t.mesh.position.set(t.x, 0, t.z);

      for (const w of t.mesh.userData.wheels) {
        w.rotation.x -= trafficMps * dt * 2.5;
      }

      // Near miss & collision checks when near player Z = 0
      const dx = Math.abs(p.x - t.x);
      const dz = Math.abs(t.z);

      // AABB collision (bike halfW ~ 0.42, halfL ~ 1.05)
      if (dx < t.halfW + 0.36 && dz < t.halfL + 0.92 && p.hitCooldown <= 0) {
        this.handleVehicleCollision(t);
      } else if (!t.nearMissed && t.z > 0.8 && t.z < 5.5 && dx < t.halfW + 1.55 && p.speedKmh >= 120) {
        t.nearMissed = true;
        p.nearMisses++;
        p.nitro = Math.min(p.maxNitro, p.nitro + 18);
        const bonus = Math.round(250 * this.difficulty.scoreMultiplier);
        p.score += bonus;
        this.audio.playNearMiss();
        this.callbacks.onPopup?.(`NEAR MISS! +${bonus}`, "nearmiss");
        this.dsa.enqueueEvent({
          eventId: "evt-nm-" + Date.now(),
          type: "NEAR_MISS",
          message: `Close pass at ${Math.round(p.speedKmh)} km/h`,
          pointsDelta: bonus,
          raceTimeSeconds: p.elapsedSeconds,
          timestampMs: Date.now()
        });
      }

      // Recycle passed traffic far ahead
      if (t.z > 32) {
        t.z = -280 - Math.random() * 90;
        t.laneIndex = Math.floor(Math.random() * LANE_CENTERS.length);
        t.x = LANE_CENTERS[t.laneIndex];
        t.nearMissed = false;
        t.speedKmh = this.difficulty.trafficMinSpeed + Math.random() * (this.difficulty.trafficMaxSpeed - this.difficulty.trafficMinSpeed);
      }
    }
  }

  applyGuardrailScrape() {
    if (this.player.hitCooldown > 0) return;
    this.player.hitCooldown = 0.55;
    this.player.speedKmh *= 0.78;
    this.player.integrity = Math.max(0, this.player.integrity - 10);
    this.shakeIntensity = 0.35;
    this.spawnSparks(this.player.x, 0.5, 0, 14);
    this.audio.playCrash(false);
    this.callbacks.onDamageFlash?.();
    if (this.player.integrity <= 0) {
      this.triggerCrash();
    }
  }

  handleVehicleCollision(vehicle) {
    const p = this.player;
    p.hitCooldown = 1.05;
    const relSpeed = Math.max(40, Math.abs(p.speedKmh - vehicle.speedKmh));
    const speedFactor = Math.min(1.5, relSpeed / 140);
    const damage = Math.round(this.difficulty.collisionDamage * speedFactor);

    p.integrity = Math.max(0, p.integrity - damage);
    p.speedKmh = Math.max(35, p.speedKmh * 0.38);
    // Nudge bike away laterally
    p.x += p.x < vehicle.x ? -1.4 : 1.4;
    p.x = THREE.MathUtils.clamp(p.x, -ROAD_WIDTH * 0.5 + 1.0, ROAD_WIDTH * 0.5 - 1.0);

    this.shakeIntensity = 0.85;
    this.spawnSparks(this.player.x, 0.75, -0.4, 28);
    this.callbacks.onDamageFlash?.();
    this.callbacks.onPopup?.(`IMPACT! -${damage}% INTEGRITY`, "crash");

    this.dsa.enqueueEvent({
      eventId: "evt-col-" + Date.now(),
      type: "COLLISION",
      message: `Traffic impact (-${damage}% integrity)`,
      pointsDelta: -150,
      raceTimeSeconds: p.elapsedSeconds,
      timestampMs: Date.now()
    });
    this.logPlayerAction("COLLISION_IMPACT", `Damage -${damage}%`);

    if (p.integrity <= 0) {
      this.triggerCrash();
    } else {
      this.audio.playCrash(false);
    }
  }

  triggerCrash() {
    this.state = "CRASHED";
    this.audio.playCrash(true);
    this.audio.stopEngine();
    this.shakeIntensity = 1.3;
    this.spawnSparks(this.player.x, 0.9, 0, 48);
    if (this.playerMesh) {
      this.playerMesh.userData.leanGroup.rotation.z = 1.15;
    }

    const summary = this.buildRaceSummary("CRASHED", 4);
    this.callbacks.onRaceEnd?.(summary);
  }

  finishRace(position) {
    this.state = "FINISHED";
    this.audio.stopEngine();
    const podiumBonus = Math.max(0, (5 - position) * 1200);
    this.player.score += podiumBonus;

    const summary = this.buildRaceSummary("FINISHED", position);
    this.callbacks.onRaceEnd?.(summary);
  }

  buildRaceSummary(status, position) {
    const p = this.player;
    return {
      raceId: "race-" + Date.now(),
      playerId: "player-1",
      playerName: this.settings.playerName || "Rider One",
      bikeId: this.activeBike.id,
      bikeName: this.activeBike.name,
      difficulty: this.difficulty.id,
      routeName: this.routeInfo.name,
      score: Math.round(p.score),
      distanceKm: Number((p.distanceMeters / 1000).toFixed(2)),
      topSpeedKmh: Math.round(p.topSpeedReached),
      durationSeconds: Number(p.elapsedSeconds.toFixed(2)),
      position,
      totalRacers: 4,
      nearMisses: p.nearMisses,
      status,
      timestampMs: Date.now()
    };
  }

  spawnSparks(x, y, z, count) {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.22);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffaa00 : 0xff3b30
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 14,
        vy: 2 + Math.random() * 9,
        vz: (Math.random() - 0.3) * 14,
        life: 0.7 + Math.random() * 0.5
      });
    }
  }

  updatePostRaceParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.vy -= 22 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += 9 * dt;
      pt.mesh.rotation.y += 7 * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
    }
  }

  updateCamera(dt, isNitro) {
    const mode = this.cameraModes[this.cameraModeIndex];
    const px = this.player ? this.player.x : 0;
    const speedRatio = this.player ? Math.min(1, this.player.speedKmh / 320) : 0;

    let targetX = px * 0.85;
    let targetY = 2.35;
    let targetZ = 5.1;
    let lookY = 1.05;
    let lookZ = -12;

    if (mode === "high") {
      targetY = 4.2;
      targetZ = 7.6;
      lookY = 0.8;
    } else if (mode === "low") {
      targetX = px;
      targetY = 1.32;
      targetZ = -0.35;
      lookY = 1.05;
      lookZ = -35;
    }

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.6;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.5;

    this.camera.position.x += (targetX - this.camera.position.x) * Math.min(1, dt * 8) + shakeX;
    this.camera.position.y += (targetY - this.camera.position.y) * Math.min(1, dt * 8) + shakeY;
    this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, dt * 8);
    this.camera.lookAt(px * 0.9, lookY, lookZ);

    const targetFov = (mode === "low" ? 72 : 62) + speedRatio * 14 + (isNitro ? 8 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
  }

  logPlayerAction(actionType, detail) {
    this.dsa.pushAction({
      actionType,
      detail,
      speedKmh: Math.round(this.player?.speedKmh || 0),
      lanePosition: Number((this.player?.x || 0).toFixed(2)),
      timestampMs: Date.now()
    });
  }
}
