import * as THREE from "three";

/**
 * Procedural 3D mesh builders for detailed sports motorcycles, riders,
 * highway traffic vehicles, trees, mountains, gantries, and crash sparks.
 */
export class MeshFactory {
  static createMotorcycle({ primaryColor = "#ff2e4c", accentColor = "#ffd166", isPlayer = false } = {}) {
    const root = new THREE.Group();
    const leanGroup = new THREE.Group();
    root.add(leanGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      metalness: 0.65,
      roughness: 0.22
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      metalness: 0.75,
      roughness: 0.25
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e26,
      metalness: 0.45,
      roughness: 0.55
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0xb8c2d1,
      metalness: 0.85,
      roughness: 0.2
    });
    const goldForkMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.88,
      roughness: 0.22
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x121316,
      metalness: 0.1,
      roughness: 0.88
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x09131c,
      metalness: 0.95,
      roughness: 0.08
    });

    const makeWheel = (radius, width) => {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, width * 0.44, 12, 24), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width * 0.42, 16), alloyMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width * 0.52, 16), carbonMat);
      disc.rotation.z = Math.PI / 2;
      wheel.add(disc);

      for (let i = 0; i < 5; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, radius * 1.18, 0.045), accentMat);
        spoke.rotation.x = (i * Math.PI) / 5;
        wheel.add(spoke);
      }
      return wheel;
    };

    // Front & rear wheels (bike faces -Z)
    const rearWheel = makeWheel(0.36, 0.24);
    rearWheel.position.set(0, 0.36, 0.82);
    leanGroup.add(rearWheel);

    const frontWheel = makeWheel(0.35, 0.19);
    frontWheel.position.set(0, 0.35, -0.84);
    leanGroup.add(frontWheel);

    // Engine & chassis core
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.72), carbonMat);
    engine.position.set(0, 0.52, 0.02);
    engine.castShadow = true;
    leanGroup.add(engine);

    const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.82), bodyMat);
    bellyPan.position.set(0, 0.31, -0.05);
    bellyPan.rotation.x = 0.08;
    leanGroup.add(bellyPan);

    // Rear swingarm
    [-0.14, 0.14].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.68), alloyMat);
      arm.position.set(x, 0.38, 0.48);
      arm.rotation.x = 0.1;
      leanGroup.add(arm);
    });

    // Twin angled exhausts + nitro flame cones
    const flames = [];
    [-0.18, 0.18].forEach((x) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.54, 10), alloyMat);
      pipe.rotation.x = Math.PI / 2 - 0.24;
      pipe.position.set(x, 0.48, 0.62);
      leanGroup.add(pipe);

      const flameMat = new THREE.MeshBasicMaterial({
        color: isPlayer ? 0x00e5ff : 0xff9100,
        transparent: true,
        opacity: 0.88
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.55, 10), flameMat);
      flame.rotation.x = Math.PI / 2 - 0.24;
      flame.position.set(x, 0.56, 1.05);
      flame.visible = false;
      leanGroup.add(flame);
      flames.push(flame);
    });

    // Sculpted fuel tank & side fairings
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.58), bodyMat);
    tank.position.set(0, 0.82, -0.14);
    tank.rotation.x = 0.16;
    tank.castShadow = true;
    leanGroup.add(tank);

    const sideFairingL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.72), bodyMat);
    sideFairingL.position.set(-0.2, 0.66, -0.28);
    sideFairingL.rotation.y = 0.09;
    leanGroup.add(sideFairingL);

    const sideFairingR = sideFairingL.clone();
    sideFairingR.position.x = 0.2;
    sideFairingR.rotation.y = -0.09;
    leanGroup.add(sideFairingR);

    // Aerodynamic front nose cowl + windscreen
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.44), bodyMat);
    nose.position.set(0, 0.86, -0.62);
    nose.rotation.x = 0.34;
    nose.castShadow = true;
    leanGroup.add(nose);

    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.28), visorMat);
    windscreen.position.set(0, 1.03, -0.58);
    windscreen.rotation.x = 0.62;
    leanGroup.add(windscreen);

    // Dual inverted front forks
    [-0.13, 0.13].forEach((x) => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.66, 8), goldForkMat);
      fork.position.set(x, 0.64, -0.71);
      fork.rotation.x = -0.34;
      leanGroup.add(fork);
    });

    // Clip-on handlebars
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), carbonMat);
    bars.rotation.z = Math.PI / 2;
    bars.position.set(0, 0.94, -0.49);
    leanGroup.add(bars);

    // LED headlight
    const headLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff })
    );
    headLight.position.set(0, 0.82, -0.85);
    leanGroup.add(headLight);

    // Tail cowl + glowing brake light
    const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.64), bodyMat);
    tailCowl.position.set(0, 0.84, 0.56);
    tailCowl.rotation.x = -0.22;
    tailCowl.castShadow = true;
    leanGroup.add(tailCowl);

    const brakeLightMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
    const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), brakeLightMat);
    brakeLight.position.set(0, 0.87, 0.89);
    leanGroup.add(brakeLight);

    // Racing Rider Silhouette
    const suitMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      metalness: 0.2,
      roughness: 0.65
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), suitMat);
    torso.position.set(0, 1.12, 0.08);
    torso.rotation.x = 0.72;
    torso.castShadow = true;
    leanGroup.add(torso);

    const hump = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.12), accentMat);
    hump.position.set(0, 1.17, 0.18);
    hump.rotation.x = 0.78;
    leanGroup.add(hump);

    // Helmet + visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), bodyMat);
    helmet.position.set(0, 1.32, -0.17);
    helmet.castShadow = true;
    leanGroup.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.15), visorMat);
    visor.position.set(0, 1.31, -0.27);
    leanGroup.add(visor);

    // Arms & legs
    [-0.2, 0.2].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.44), suitMat);
      arm.position.set(x, 1.03, -0.24);
      arm.rotation.x = 0.36;
      leanGroup.add(arm);

      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.14), suitMat);
      leg.position.set(x * 0.95, 0.74, 0.18);
      leg.rotation.x = -0.32;
      leanGroup.add(leg);
    });

    root.userData = {
      leanGroup,
      frontWheel,
      rearWheel,
      flames,
      brakeLightMat
    };
    return root;
  }

  static createTrafficVehicle(variant = "sedan", colorHex = "#3a86ff") {
    const group = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.62,
      roughness: 0.28
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x0b1622,
      metalness: 0.9,
      roughness: 0.12
    });
    const trim = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.75 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.9 });
    const wheelRim = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.8, roughness: 0.25 });

    let length = 4.2;
    let width = 1.92;
    let bodyH = 0.72;
    let cabinH = 0.56;
    let cabinLen = 2.1;

    if (variant === "suv") {
      length = 4.6;
      width = 2.05;
      bodyH = 0.88;
      cabinH = 0.72;
      cabinLen = 2.8;
    } else if (variant === "van") {
      length = 5.1;
      width = 2.12;
      bodyH = 1.15;
      cabinH = 0.85;
      cabinLen = 3.8;
    } else if (variant === "coupe") {
      length = 4.1;
      width = 1.96;
      bodyH = 0.64;
      cabinH = 0.46;
      cabinLen = 1.75;
    }

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), paint);
    chassis.position.y = bodyH * 0.5 + 0.34;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, cabinH, cabinLen), glass);
    cabin.position.set(0, bodyH + cabinH * 0.48 + 0.3, variant === "van" ? 0.15 : 0.18);
    cabin.castShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.08, cabinLen * 0.92), paint);
    roof.position.set(0, bodyH + cabinH + 0.3, cabin.position.z);
    group.add(roof);

    // Taillights (+Z faces the player approaching from behind)
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
    [-width * 0.35, width * 0.35].forEach((x) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), tailMat);
      tail.position.set(x, bodyH * 0.7 + 0.34, length * 0.5 + 0.01);
      group.add(tail);

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.13, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xfff3d1 })
      );
      head.position.set(x, bodyH * 0.65 + 0.34, -length * 0.5 - 0.01);
      group.add(head);
    });

    const bumperRear = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.18, 0.14), trim);
    bumperRear.position.set(0, 0.42, length * 0.5 + 0.02);
    group.add(bumperRear);

    const wheels = [];
    const wheelOffsets = [
      [-width * 0.48, 0.36, -length * 0.32],
      [width * 0.48, 0.36, -length * 0.32],
      [-width * 0.48, 0.36, length * 0.32],
      [width * 0.48, 0.36, length * 0.32]
    ];
    wheelOffsets.forEach(([x, y, z]) => {
      const wGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14), tireMat);
      tire.rotation.z = Math.PI / 2;
      wGroup.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 10), wheelRim);
      hub.rotation.z = Math.PI / 2;
      wGroup.add(hub);
      wGroup.position.set(x, y, z);
      group.add(wGroup);
      wheels.push(wGroup);
    });

    group.userData = {
      wheels,
      halfWidth: width * 0.5,
      halfLength: length * 0.5
    };
    return group;
  }

  static createTree(scale = 1.0) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.36 * scale, 2.2 * scale, 7),
      new THREE.MeshStandardMaterial({ color: 0x4b3423, roughness: 0.95 })
    );
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x1b4d3e,
      roughness: 0.85
    });
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 3.0 * scale, 7), foliageMat);
    tier1.position.y = 3.1 * scale;
    tier1.castShadow = true;
    tree.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.3 * scale, 2.5 * scale, 7), foliageMat);
    tier2.position.y = 4.6 * scale;
    tier2.castShadow = true;
    tree.add(tier2);

    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.85 * scale, 1.9 * scale, 7), foliageMat);
    tier3.position.y = 5.9 * scale;
    tree.add(tier3);

    return tree;
  }

  static createHighwayGantry(labelWidth = 17.6) {
    const gantry = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.7, roughness: 0.35 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.8, 0.35), steel);
    postL.position.set(-labelWidth * 0.5, 3.4, 0);
    gantry.add(postL);

    const postR = postL.clone();
    postR.position.x = labelWidth * 0.5;
    gantry.add(postR);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(labelWidth + 0.6, 0.38, 0.38), steel);
    beam.position.set(0, 6.65, 0);
    gantry.add(beam);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.45, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0b5d47, roughness: 0.4 })
    );
    sign.position.set(0, 6.65, 0.22);
    gantry.add(sign);

    const neonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.12, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    neonStrip.position.set(0, 5.98, 0.3);
    gantry.add(neonStrip);

    return gantry;
  }
}
