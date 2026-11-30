import * as THREE from "three";
import { MeshFactory } from "./MeshFactory.js";

export const ROAD_WIDTH = 16;
export const LANE_CENTERS = [-5.4, -1.8, 1.8, 5.4];
const SEGMENT_LENGTH = 26;
const SEGMENT_COUNT = 16;

/**
 * Endless scrolling highway environment with 4 lanes, concrete barriers,
 * streetlamps, trees, overhead gantries, mountains, and atmospheric sunset sky.
 */
export class EnvironmentManager {
  constructor(scene) {
    this.scene = scene;
    this.roadChunks = [];
    this.trees = [];
    this.mountains = [];
    this.gantries = [];
    this.finishGate = null;
    this.buildStaticBackdrop();
    this.buildScrollingHighway();
  }

  buildStaticBackdrop() {
    // Ground plane extending to horizon
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 720),
      new THREE.MeshStandardMaterial({ color: 0x19251c, roughness: 0.96 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -220);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant sunset sun disc & glow halo
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(36, 32),
      new THREE.MeshBasicMaterial({ color: 0xff8a3d, fog: false })
    );
    sun.position.set(0, 42, -390);
    this.scene.add(sun);

    // Layered mountains along left and right horizons
    const mountainMatNear = new THREE.MeshStandardMaterial({
      color: 0x262b3d,
      roughness: 0.92,
      flatShading: true
    });
    const mountainMatFar = new THREE.MeshStandardMaterial({
      color: 0x1b1e2e,
      roughness: 0.95,
      flatShading: true
    });

    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const radius = 24 + (i % 4) * 10;
      const height = 34 + (i % 5) * 14;
      const m = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), i % 3 === 0 ? mountainMatFar : mountainMatNear);
      m.position.set(side * (62 + (i % 4) * 24), height * 0.45, -360 + i * 24);
      m.rotation.y = i * 0.7;
      this.scene.add(m);
      this.mountains.push(m);
    }
  }

  buildScrollingHighway() {
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x20242c,
      roughness: 0.82,
      metalness: 0.08
    });
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x333944,
      roughness: 0.85
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4f6fa });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x717b8a, roughness: 0.7 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x454e5e, metalness: 0.6 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const chunk = new THREE.Group();
      chunk.position.z = 25 - i * SEGMENT_LENGTH;

      // Main 4-lane asphalt
      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH), asphaltMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      chunk.add(road);

      // Shoulders
      [-1, 1].forEach((side) => {
        const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(2.2, SEGMENT_LENGTH), shoulderMat);
        shoulder.rotation.x = -Math.PI / 2;
        shoulder.position.set(side * (ROAD_WIDTH * 0.5 + 1.1), 0.005, 0);
        chunk.add(shoulder);

        const edgeLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, SEGMENT_LENGTH), yellowLineMat);
        edgeLine.rotation.x = -Math.PI / 2;
        edgeLine.position.set(side * (ROAD_WIDTH * 0.5 - 0.35), 0.015, 0);
        chunk.add(edgeLine);

        const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, SEGMENT_LENGTH), barrierMat);
        barrier.position.set(side * (ROAD_WIDTH * 0.5 + 0.6), 0.47, 0);
        barrier.castShadow = true;
        barrier.receiveShadow = true;
        chunk.add(barrier);
      });

      // Dashed lane dividers (3 inner dividers)
      [-3.6, 0, 3.6].forEach((x) => {
        for (let d = -SEGMENT_LENGTH * 0.35; d <= SEGMENT_LENGTH * 0.35; d += 6.5) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3.1), lineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.015, d);
          chunk.add(dash);
        }
      });

      // Street lamps every segment
      const lampSide = i % 2 === 0 ? -1 : 1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 6), poleMat);
      pole.position.set(lampSide * (ROAD_WIDTH * 0.5 + 1.4), 3.1, 0);
      chunk.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), poleMat);
      arm.position.set(lampSide * (ROAD_WIDTH * 0.5 + 0.5), 6.1, 0);
      chunk.add(arm);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.25), lampMat);
      bulb.position.set(lampSide * (ROAD_WIDTH * 0.5 - 0.25), 6.02, 0);
      chunk.add(bulb);

      this.scene.add(chunk);
      this.roadChunks.push(chunk);
    }

    // Roadside pine trees
    for (let i = 0; i < 42; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const scale = 0.85 + (i % 4) * 0.25;
      const tree = MeshFactory.createTree(scale);
      tree.position.set(
        side * (ROAD_WIDTH * 0.5 + 5.5 + (i % 5) * 4.2),
        0,
        24 - i * 9.2
      );
      this.scene.add(tree);
      this.trees.push(tree);
    }

    // Overhead highway gantries
    for (let i = 0; i < 3; i++) {
      const gantry = MeshFactory.createHighwayGantry(ROAD_WIDTH + 2.0);
      gantry.position.set(0, 0, -90 - i * 135);
      this.scene.add(gantry);
      this.gantries.push(gantry);
    }
  }

  update(speedMetersPerSec, dt, totalDistanceMeters, targetDistanceMeters) {
    const dz = speedMetersPerSec * dt;
    const totalLength = SEGMENT_COUNT * SEGMENT_LENGTH;

    for (const chunk of this.roadChunks) {
      chunk.position.z += dz;
      if (chunk.position.z > 32) {
        chunk.position.z -= totalLength;
      }
    }

    const treeSpan = 42 * 9.2;
    for (const tree of this.trees) {
      tree.position.z += dz;
      if (tree.position.z > 28) {
        tree.position.z -= treeSpan;
      }
    }

    for (const gantry of this.gantries) {
      gantry.position.z += dz;
      if (gantry.position.z > 28) {
        gantry.position.z -= 405;
      }
    }

    // Subtle parallax scroll for mountains
    for (const m of this.mountains) {
      m.position.z += dz * 0.12;
      if (m.position.z > 60) {
        m.position.z -= 620;
      }
    }

    // Show checkered finish gate approaching when within 260m of finish
    const remaining = targetDistanceMeters - totalDistanceMeters;
    if (remaining <= 280 && remaining > -30) {
      if (!this.finishGate) {
        this.finishGate = this.createFinishGate();
        this.scene.add(this.finishGate);
      }
      this.finishGate.visible = true;
      this.finishGate.position.z = -remaining;
    } else if (this.finishGate) {
      this.finishGate.visible = false;
    }
  }

  createFinishGate() {
    const gate = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xff2e4c, metalness: 0.6, roughness: 0.3 });
    [-ROAD_WIDTH * 0.5 - 0.5, ROAD_WIDTH * 0.5 + 0.5].forEach((x) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.0, 0.6), pillarMat);
      p.position.set(x, 3.5, 0);
      gate.add(p);
    });
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 1.6, 1.5, 0.4),
      new THREE.MeshBasicMaterial({ color: 0xffe600 })
    );
    banner.position.set(0, 6.7, 0);
    gate.add(banner);

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, 1.8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.025;
    gate.add(line);
    return gate;
  }

  reset() {
    for (let i = 0; i < this.roadChunks.length; i++) {
      this.roadChunks[i].position.z = 25 - i * SEGMENT_LENGTH;
    }
    for (let i = 0; i < this.trees.length; i++) {
      this.trees[i].position.z = 24 - i * 9.2;
    }
    for (let i = 0; i < this.gantries.length; i++) {
      this.gantries[i].position.z = -90 - i * 135;
    }
    if (this.finishGate) {
      this.finishGate.visible = false;
    }
  }
}
