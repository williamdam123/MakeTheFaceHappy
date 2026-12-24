import * as THREE from "three";
import { createAvatar, createZombie, ZOMBIE_COLLISION_RADIUS } from "./entities.js";

export function createWorld(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf1c982);
  scene.fog = new THREE.Fog(0xf1c982, 34, 95);
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 140);
  scene.add(camera);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  scene.add(new THREE.HemisphereLight(0xfff1d4, 0x78966c, 2.1));
  const sun = new THREE.DirectionalLight(0xffe3a8, 3.2);
  sun.position.set(-18, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({ color: 0x99bd78, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.03;
  ground.receiveShadow = true;
  scene.add(ground);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 105), new THREE.MeshStandardMaterial({ color: 0xaaa79a, roughness: 1 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.005, -13);
  road.receiveShadow = true;
  scene.add(road);
  for (let z = -60; z < 40; z += 8) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3.3), new THREE.MeshStandardMaterial({ color: 0xf7e3a7, roughness: 1 }));
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.018, z);
    scene.add(line);
  }

  const colorPalette = [0xf3b786, 0x9ab8a0, 0xe7d28d, 0xc3a3b5, 0x87a9b5];
  const spawnPoints = [];
  const houseRows = [];
  const solidRectangles = [];
  const solidCircles = [];
  const shotBlockers = [];
  const registerShotBlocker = (object) => {
    object.userData.blocksShots = true;
    shotBlockers.push(object);
  };
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 7; i++) {
      const z = -49 + i * 15 + Math.random() * 2;
      const width = 6.5 + Math.random() * 3.4;
      const height = 4.8 + Math.random() * 3.3;
      const depth = 7.5;
      const wallColor = colorPalette[(i + (side > 0 ? 2 : 0)) % colorPalette.length];
      const house = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.91 })
      );
      house.position.set(side * (12 + width / 2), height / 2, z);
      house.castShadow = true;
      house.receiveShadow = true;
      solidRectangles.push({ x: house.position.x, z, halfX: width / 2, halfZ: depth / 2 });
      registerShotBlocker(house);
      scene.add(house);
      houseRows.push({ side, z });

      const roofMaterial = new THREE.MeshStandardMaterial({ color: [0x9a6e57, 0x875b51, 0x6d786c][i % 3], roughness: 1 });
      const roofAngle = Math.atan2(1.55, width / 2);
      for (const roofSide of [-1, 1]) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.59, 0.24, depth + 0.8), roofMaterial);
        roof.position.set(house.position.x + roofSide * width * 0.25, height + 0.76, z);
        roof.rotation.z = roofSide < 0 ? roofAngle : -roofAngle;
        roof.castShadow = true;
        roof.receiveShadow = true;
        registerShotBlocker(roof);
        scene.add(roof);
      }
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, depth + 0.95), roofMaterial);
      ridge.position.set(house.position.x, height + 1.52, z);
      ridge.castShadow = true;
      registerShotBlocker(ridge);
      scene.add(ridge);

      const gableMaterial = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.91, side: THREE.DoubleSide });
      for (const front of [-1, 1]) {
        const gableShape = new THREE.Shape();
        gableShape.moveTo(-width / 2, 0);
        gableShape.lineTo(width / 2, 0);
        gableShape.lineTo(0, 1.55);
        gableShape.closePath();
        const gable = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), gableMaterial);
        gable.position.set(house.position.x, height, z + front * (depth / 2 + 0.015));
        if (front < 0) gable.rotation.y = Math.PI;
        gable.castShadow = true;
        registerShotBlocker(gable);
        scene.add(gable);
      }

      const roadFacing = -side;
      const facadeX = house.position.x + roadFacing * (width / 2 + 0.035);
      const facadeRotation = roadFacing * Math.PI / 2;
      const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xf1dfc2, roughness: 0.82 });
      const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x89b6c1, emissive: 0x294e58, emissiveIntensity: 0.18, roughness: 0.35 });
      const woodMaterial = new THREE.MeshStandardMaterial({ color: [0x805548, 0x9b6849, 0x664a41][i % 3], roughness: 0.9 });
      const windowOffsets = [-2.35, 2.35];
      for (const offset of windowOffsets) {
        const windowFrame = new THREE.Group();
        windowFrame.position.set(facadeX, 2.35, z + offset);
        windowFrame.rotation.y = facadeRotation;
        const windowOuter = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 0.16), trimMaterial);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.08, 0.09), glassMaterial);
        const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.055, 0.11), trimMaterial);
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.08, 0.11), trimMaterial);
        windowFrame.add(windowOuter, glass, crossbar, upright);
        for (const shutterSide of [-1, 1]) {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.28, 0.14), woodMaterial);
          shutter.position.set(shutterSide * 0.68, 0, 0);
          windowFrame.add(shutter);
        }
        registerShotBlocker(windowFrame);
        scene.add(windowFrame);
      }

      const doorFrame = new THREE.Group();
      doorFrame.position.set(facadeX, 0, z);
      doorFrame.rotation.y = facadeRotation;
      const jambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.16, 0.2), trimMaterial);
      jambLeft.position.set(-0.57, 1.08, 0);
      const jambRight = jambLeft.clone();
      jambRight.position.x = 0.57;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 0.2), trimMaterial);
      lintel.position.set(0, 2.15, 0);
      doorFrame.add(jambLeft, jambRight, lintel);
      registerShotBlocker(doorFrame);
      scene.add(doorFrame);

      const door = new THREE.Group();
      door.position.set(facadeX, 0, z);
      door.rotation.y = facadeRotation;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.96, 0.13), woodMaterial);
      leaf.position.set(0, 1, 0);
      leaf.castShadow = true;
      const inset = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.7, 0.035), trimMaterial);
      inset.position.set(0, 1.25, 0.085);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd8b45a, metalness: 0.6, roughness: 0.35 }));
      knob.position.set(0.38, 0.95, 0.11);
      door.add(leaf, inset, knob);
      door.userData.openUntil = 0;
      door.userData.closedRotation = facadeRotation;
      door.userData.openRotation = facadeRotation + roadFacing * 0.9;
      registerShotBlocker(door);
      scene.add(door);

      const porch = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 1.7), trimMaterial);
      porch.position.set(facadeX + roadFacing * 0.72, 0.08, z);
      porch.rotation.y = facadeRotation;
      porch.receiveShadow = true;
      scene.add(porch);
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 0.48), trimMaterial);
      step.position.set(facadeX + roadFacing * 1.7, 0.05, z);
      step.rotation.y = facadeRotation;
      scene.add(step);
      const walkway = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.06, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xc7b99b, roughness: 1 })
      );
      walkway.position.set(facadeX + roadFacing * 2.45, 0.025, z);
      scene.add(walkway);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 1.2), roofMaterial);
      canopy.position.set(facadeX + roadFacing * 0.42, 2.28, z);
      canopy.rotation.y = facadeRotation;
      canopy.castShadow = true;
      registerShotBlocker(canopy);
      scene.add(canopy);
      spawnPoints.push({ x: facadeX + roadFacing * 1.2, z, door });
    }
  }

  const treeMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x658a5c, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x7d9d65, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x94a96b, roughness: 1 }),
  ];
  for (const side of [-1, 1]) {
    const row = houseRows.filter((house) => house.side === side).sort((a, b) => a.z - b.z);
    const treeZs = [row[0].z - 7.5];
    for (let i = 0; i < row.length - 1; i++) treeZs.push((row[i].z + row[i + 1].z) / 2);
    treeZs.push(row[row.length - 1].z + 7.5);
    treeZs.forEach((z, i) => {
      const x = side * 9.5;
      const crownRadius = 1.05 + Math.random() * 0.45;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.25, 1.8, 7),
        new THREE.MeshStandardMaterial({ color: 0x80634c, roughness: 1 })
      );
      trunk.position.set(x, 0.9, z);
      trunk.castShadow = true;
      registerShotBlocker(trunk);
      scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(crownRadius, 1), treeMaterials[i % treeMaterials.length]);
      crown.position.set(x, 2.15, z);
      crown.castShadow = true;
      registerShotBlocker(crown);
      scene.add(crown);
      solidCircles.push({ x, z, radius: crownRadius * 0.9 });
    });
  }

  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(3, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe8a4 })
  );
  sunBall.position.set(-27, 24, -68);
  scene.add(sunBall);

  let api;
  let player = createAvatar();
  player.position.set(0, 0, 4);
  scene.add(player);
  const firstPersonGun = new THREE.Group();
  const gunMaterial = new THREE.MeshStandardMaterial({ color: 0x546579, roughness: 0.65 });
  const gunAccent = new THREE.MeshStandardMaterial({ color: 0xffc968, roughness: 0.5, emissive: 0x5a3210 });
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.48), gunMaterial);
  gunBody.position.set(0.34, -0.25, -0.62);
  const gunHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.12), gunMaterial);
  gunHandle.position.set(0.34, -0.39, -0.48);
  const gunTip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.1), gunAccent);
  gunTip.position.set(0.34, -0.25, -0.91);
  const firstPersonFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffdf7e })
  );
  firstPersonFlash.position.set(0.34, -0.25, -1.02);
  firstPersonFlash.visible = false;
  firstPersonGun.add(gunBody, gunHandle, gunTip, firstPersonFlash);
  firstPersonGun.userData.recoil = 0;
  firstPersonGun.userData.flashUntil = 0;
  firstPersonGun.userData.flash = firstPersonFlash;
  camera.add(firstPersonGun);
  const enemies = [];
  const corpses = [];
  const raycaster = new THREE.Raycaster();
  const clock = new THREE.Clock();
  const playerRadius = 0.62;

  function canOccupy(x, z, radius, otherActors) {
    if (x - radius < -39 || x + radius > 39 || z - radius < -60 || z + radius > 38) return false;
    for (const rectangle of solidRectangles) {
      const nearestX = THREE.MathUtils.clamp(x, rectangle.x - rectangle.halfX, rectangle.x + rectangle.halfX);
      const nearestZ = THREE.MathUtils.clamp(z, rectangle.z - rectangle.halfZ, rectangle.z + rectangle.halfZ);
      if ((x - nearestX) ** 2 + (z - nearestZ) ** 2 < radius ** 2) return false;
    }
    for (const circle of solidCircles) {
      if (Math.hypot(x - circle.x, z - circle.z) < radius + circle.radius) return false;
    }
    for (const other of otherActors) {
      if (Math.hypot(x - other.position.x, z - other.position.z) < radius + other.radius) return false;
    }
    return true;
  }

  function moveActor(position, dx, dz, radius, otherActors) {
    const nextX = position.x + dx;
    if (canOccupy(nextX, position.z, radius, otherActors)) position.x = nextX;
    const nextZ = position.z + dz;
    if (canOccupy(position.x, nextZ, radius, otherActors)) position.z = nextZ;
  }

  function movePlayer(position, dx, dz) {
    const otherActors = [...enemies, ...corpses].map((enemy) => ({ position: enemy.position, radius: enemy.userData.radius }));
    moveActor(position, dx, dz, playerRadius, otherActors);
    player.position.copy(position);
  }

  function setPlayer(avatar) {
    player = avatar;
    api.player = avatar;
  }

  function resolvePlayerPosition(position) {
    if (canOccupy(position.x, position.z, playerRadius, [])) return;
    for (let distance = 0.5; distance <= 12; distance += 0.5) {
      for (let step = 0; step < 16; step++) {
        const angle = (step / 16) * Math.PI * 2;
        const x = position.x + Math.cos(angle) * distance;
        const z = position.z + Math.sin(angle) * distance;
        if (canOccupy(x, z, playerRadius, [])) {
          position.set(x, 0, z);
          return;
        }
      }
    }
    position.set(0, 0, 4);
  }

  function moveEnemy(enemy, dx, dz, playerPosition) {
    const otherActors = [
      { position: playerPosition, radius: playerRadius },
      ...enemies
        .filter((other) => other !== enemy)
        .map((other) => ({ position: other.position, radius: other.userData.radius })),
      ...corpses.map((corpse) => ({ position: corpse.position, radius: corpse.userData.radius })),
    ];
    moveActor(enemy.position, dx, dz, enemy.userData.radius, otherActors);
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  }
  window.addEventListener("resize", resize);

  function spawnEnemy(round) {
    const occupiedActors = [
      { position: player.position, radius: playerRadius },
      ...enemies.map((enemy) => ({ position: enemy.position, radius: enemy.userData.radius })),
      ...corpses.map((corpse) => ({ position: corpse.position, radius: corpse.userData.radius })),
    ];
    const freeDoors = spawnPoints.filter((entry) =>
      !enemies.some((enemy) => enemy.userData.spawnPoint === entry)
      && canOccupy(entry.x, entry.z, ZOMBIE_COLLISION_RADIUS, occupiedActors)
    );
    if (!freeDoors.length) return null;
    const nearestDoors = [...freeDoors]
      .sort((a, b) => Math.hypot(a.x - player.position.x, a.z - player.position.z) - Math.hypot(b.x - player.position.x, b.z - player.position.z))
      .slice(0, 6);
    const entry = nearestDoors[Math.floor(Math.random() * nearestDoors.length)];
    const zombie = createZombie(round);
    zombie.position.set(entry.x, 0, entry.z);
    zombie.userData.spawnPoint = entry;
    entry.door.userData.openUntil = clock.elapsedTime + 1.1;
    scene.add(zombie);
    enemies.push(zombie);
    return zombie;
  }

  function removeEnemy(enemy) {
    const index = enemies.indexOf(enemy);
    if (index >= 0) enemies.splice(index, 1);
    const corpseIndex = corpses.indexOf(enemy);
    if (corpseIndex >= 0) corpses.splice(corpseIndex, 1);
    scene.remove(enemy);
    enemy.traverse((part) => {
      if (part.geometry) part.geometry.dispose();
      if (part.material) {
        if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose());
        else part.material.dispose();
      }
    });
  }

  function clearEnemies() {
    for (const enemy of [...enemies, ...corpses]) removeEnemy(enemy);
  }

  function killEnemy(enemy) {
    const index = enemies.indexOf(enemy);
    if (index < 0) return;
    enemies.splice(index, 1);
    enemy.userData.dying = true;
    enemy.userData.deathTimer = 0.7;
    corpses.push(enemy);
  }

  function updateCamera(yaw, pitch, viewMode) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    if (viewMode === "first") {
      camera.position.copy(player.position).add(new THREE.Vector3(0, 1.62, 0)).addScaledVector(forward, 0.12);
      camera.lookAt(camera.position.clone().add(new THREE.Vector3(forward.x, Math.sin(pitch), forward.z).normalize().multiplyScalar(20)));
      player.visible = false;
      firstPersonGun.visible = true;
      return;
    }
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const offset = new THREE.Vector3(Math.sin(yaw) * 6, 2.8 + pitch * 1.3, Math.cos(yaw) * 6)
      .addScaledVector(right, 2.7);
    camera.position.copy(player.position).add(offset);
    camera.lookAt(player.position.x + forward.x * 1.4, 1.55 + pitch * 2.5, player.position.z + forward.z * 1.4);
    player.visible = true;
    firstPersonGun.visible = false;
  }

  function shoot(aimX, aimY) {
    raycaster.setFromCamera(new THREE.Vector2(aimX, aimY), camera);
    const hits = raycaster.intersectObjects([...enemies, ...shotBlockers], true);
    for (const hit of hits) {
      let target = hit.object;
      while (target && target.name !== "zombie" && !target.userData.blocksShots) target = target.parent;
      if (!target || target.userData.blocksShots) return null;
      target.userData.health -= 34;
      target.userData.hurtTimer = 0.2;
      return { enemy: target, killed: target.userData.health <= 0 };
    }
    return null;
  }

  function addTracer(aimX, aimY, viewMode) {
    const start = new THREE.Vector3();
    player.userData.recoil = 1;
    firstPersonGun.userData.recoil = 1;
    player.userData.flashUntil = clock.elapsedTime + 0.13;
    firstPersonGun.userData.flashUntil = clock.elapsedTime + 0.13;
    raycaster.setFromCamera(new THREE.Vector2(aimX, aimY), camera);
    if (viewMode === "first") {
      camera.updateMatrixWorld(true);
      firstPersonFlash.getWorldPosition(start);
    } else {
      player.updateMatrixWorld(true);
      player.userData.animationParts.muzzleFlash.getWorldPosition(start);
    }
    const firstHit = raycaster.intersectObjects([...enemies, ...shotBlockers], true)[0];
    const tracerLength = Math.min(24, firstHit ? firstHit.distance : 24);
    const end = raycaster.ray.direction.clone().multiplyScalar(tracerLength).add(start);
    const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
    const tracer = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffdc83, transparent: true, opacity: 0.95 }));
    scene.add(tracer);
    window.setTimeout(() => {
      scene.remove(tracer);
      geometry.dispose();
      tracer.material.dispose();
    }, 75);
  }

  function updateEnemies(delta, round, damagePlayer, playerPosition) {
    for (const entry of spawnPoints) {
      const target = clock.elapsedTime < entry.door.userData.openUntil
        ? entry.door.userData.openRotation
        : entry.door.userData.closedRotation;
      entry.door.rotation.y += (target - entry.door.rotation.y) * Math.min(1, delta * 12);
    }
    for (const enemy of [...enemies]) {
      const parts = enemy.userData.animationParts;
      const dx = playerPosition.x - enemy.position.x;
      const dz = playerPosition.z - enemy.position.z;
      const distance = Math.hypot(dx, dz) || 0.001;
      enemy.rotation.y = Math.atan2(dx, dz);
      enemy.userData.phase += delta * (distance > 1.7 ? 7 : 2);
      enemy.position.y = distance > 1.7 ? Math.abs(Math.sin(enemy.userData.phase)) * 0.075 : 0;
      enemy.userData.hurtTimer = Math.max(0, enemy.userData.hurtTimer - delta);
      parts.torso.material.emissive.setHex(enemy.userData.hurtTimer > 0 ? 0x7a2820 : 0x000000);
      const stride = distance > 1.7 ? Math.sin(enemy.userData.phase) : 0;
      parts.leftLeg.rotation.x = stride * 0.52;
      parts.rightLeg.rotation.x = -stride * 0.52;
      parts.head.rotation.x = distance > 1.7 ? Math.sin(enemy.userData.phase * 0.5) * 0.035 : 0;
      if (distance > 1.7) {
        moveEnemy(enemy, (dx / distance) * enemy.userData.speed * delta, (dz / distance) * enemy.userData.speed * delta, playerPosition);
      }

      if (distance <= 1.7) {
        enemy.userData.attackCooldown -= delta;
        if (enemy.userData.attackCooldown <= 0 && enemy.userData.attackTimer <= 0) {
          enemy.userData.attackTimer = 0.48;
          enemy.userData.attackCooldown = 1.45;
          enemy.userData.attackApplied = false;
        }
      }
      if (enemy.userData.attackTimer > 0) {
        enemy.userData.attackTimer = Math.max(0, enemy.userData.attackTimer - delta);
        const progress = 1 - enemy.userData.attackTimer / 0.48;
        const swing = Math.sin(progress * Math.PI);
        parts.leftArm.rotation.x = -0.55 - swing * 0.78;
        parts.rightArm.rotation.x = -0.55 - swing * 0.78;
        parts.torso.rotation.x = swing * 0.08;
        if (progress >= 0.58 && !enemy.userData.attackApplied && distance <= 1.7) {
          damagePlayer(7 + Math.min(round, 12));
          enemy.userData.attackApplied = true;
        }
      } else {
        parts.leftArm.rotation.x = Math.sin(enemy.userData.phase + Math.PI) * 0.18;
        parts.rightArm.rotation.x = Math.sin(enemy.userData.phase) * 0.18;
        parts.torso.rotation.x = 0;
      }
    }
    for (const corpse of [...corpses]) {
      corpse.userData.deathTimer = Math.max(0, corpse.userData.deathTimer - delta);
      const progress = 1 - corpse.userData.deathTimer / 0.7;
      corpse.rotation.x = progress * 1.25;
      corpse.rotation.z = Math.sin(corpse.userData.phase) * progress * 0.24;
      corpse.position.y = -progress * 0.42;
      if (corpse.userData.deathTimer <= 0) removeEnemy(corpse);
    }
  }

  function render(yaw, pitch, playerPosition, walking, gameActive, viewMode, aimX, aimY) {
    const delta = Math.min(clock.getDelta(), 0.05);
    if (gameActive) {
      player.position.copy(playerPosition);
      player.position.y = walking ? Math.abs(Math.sin(clock.elapsedTime * 10)) * 0.09 : 0;
      player.userData.recoil = Math.max(0, player.userData.recoil - delta * 8);
      firstPersonGun.userData.recoil = Math.max(0, firstPersonGun.userData.recoil - delta * 8);
      const { leftArm, rightArm, leftLeg, rightLeg, blaster, blasterTip, muzzleFlash } = player.userData.animationParts;
      const stride = walking ? Math.sin(clock.elapsedTime * 10) : 0;
      leftLeg.rotation.x = stride * 0.58;
      rightLeg.rotation.x = -stride * 0.58;
      leftArm.rotation.x = stride * 0.06;
      rightArm.rotation.x = -stride * 0.06;
      firstPersonGun.position.z = firstPersonGun.userData.recoil * 0.1;
    }
    updateCamera(yaw, pitch, viewMode);
    raycaster.setFromCamera(new THREE.Vector2(aimX, aimY), camera);
    const facing = raycaster.ray.direction;
    const targetRotation = Math.atan2(facing.x, facing.z);
    const rotationDelta = THREE.MathUtils.euclideanModulo(targetRotation - player.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    player.rotation.y += rotationDelta * Math.min(1, delta * 10);
    if (gameActive) {
      const { leftArm, rightArm, blaster, blasterTip, muzzleFlash } = player.userData.animationParts;
      const aimPitch = Math.atan2(facing.y, Math.hypot(facing.x, facing.z));
      const gunAimAngle = aimPitch + 0.08;
      leftArm.rotation.x = -aimPitch * 0.45 - player.userData.recoil * 0.4 + (walking ? Math.sin(clock.elapsedTime * 10) * 0.06 : 0);
      rightArm.rotation.x = -aimPitch * 0.65 - player.userData.recoil * 0.58 - (walking ? Math.sin(clock.elapsedTime * 10) * 0.06 : 0);
      blaster.rotation.x = -gunAimAngle;
      blaster.position.z = 0.6 - player.userData.recoil * 0.13;
      blasterTip.position.set(0.72, 1.26 + Math.sin(gunAimAngle) * 0.34, 0.6 + Math.cos(gunAimAngle) * 0.34 - player.userData.recoil * 0.13);
      muzzleFlash.position.set(0.72, 1.26 + Math.sin(gunAimAngle) * 0.42, 0.6 + Math.cos(gunAimAngle) * 0.42 - player.userData.recoil * 0.13);
      muzzleFlash.visible = viewMode !== "first" && clock.elapsedTime < player.userData.flashUntil;
      firstPersonFlash.visible = viewMode === "first" && clock.elapsedTime < firstPersonGun.userData.flashUntil;
      firstPersonGun.rotation.x = aimY * 0.25;
      firstPersonGun.rotation.y = -aimX * 0.35;
      firstPersonGun.rotation.z = walking ? Math.sin(clock.elapsedTime * 10) * 0.025 : 0;
      for (const enemy of enemies) {
        enemy.rotation.x = Math.sin(clock.elapsedTime * 2 + enemy.userData.phase) * 0.015;
      }
    }
    renderer.render(scene, camera);
    return delta;
  }

  function findTarget(yaw, pitch, aimX, aimY, viewMode) {
    updateCamera(yaw, pitch, viewMode);
    raycaster.setFromCamera(new THREE.Vector2(aimX, aimY), camera);
    const hit = raycaster.intersectObjects(enemies, true)[0];
    if (!hit) return null;
    let target = hit.object;
    while (target && target.name !== "zombie") target = target.parent;
    return target || null;
  }

  function dispose() {
    window.removeEventListener("resize", resize);
    renderer.dispose();
  }

  api = { scene, camera, renderer, player, enemies, spawnEnemy, removeEnemy, clearEnemies, killEnemy, updateEnemies, movePlayer, setPlayer, resolvePlayerPosition, render, shoot, addTracer, findTarget, dispose };
  return api;
}
