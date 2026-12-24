import * as THREE from "three";

export const PLAYER_MOVE_SPEED = 5.4;
const ZOMBIE_MOVE_SPEED = PLAYER_MOVE_SPEED * 0.6;
export const ZOMBIE_COLLISION_RADIUS = 0.62;

const skinMaterial = () => new THREE.MeshStandardMaterial({ color: 0xf0bd91, roughness: 0.82 });

function box(parent, name, size, color, position, options = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    color instanceof THREE.Material
      ? color
      : new THREE.MeshStandardMaterial({ color, roughness: options.roughness ?? 0.82 })
  );
  mesh.name = name;
  mesh.position.set(...position);
  if (options.castShadow !== false) mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(parent, name, radius, material, position, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 14), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function createAvatar({ gender = "male", outfit = "#477de8" } = {}) {
  const group = new THREE.Group();
  group.name = "player";
  const skin = skinMaterial();
  const shirt = new THREE.MeshStandardMaterial({ color: outfit, roughness: 0.86 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x384459, roughness: 0.9 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.9 });
  box(group, "body", [0.62, 0.82, 0.34], shirt, [0, 1.16, 0]);
  box(group, "neck", [0.18, 0.16, 0.18], skin, [0, 1.65, 0]);
  sphere(group, "head", 0.31, skin, [0, 1.96, 0], gender === "female" ? [0.94, 1.05, 0.9] : [1, 1, 0.94]);
  if (gender === "female") {
    const hair = new THREE.MeshStandardMaterial({ color: 0x593b35, roughness: 0.93 });
    sphere(group, "hair", 0.32, hair, [0, 2.08, -0.035], [1.03, 0.72, 1]);
    sphere(group, "hair-back", 0.25, hair, [0, 1.91, -0.19], [0.93, 1.05, 0.52]);
  } else {
    const hair = new THREE.MeshStandardMaterial({ color: 0x493a33, roughness: 0.93 });
    sphere(group, "hair", 0.26, hair, [0, 2.17, -0.01], [1, 0.38, 0.95]);
  }
  const eye = new THREE.MeshStandardMaterial({ color: 0x293345, roughness: 0.55 });
  sphere(group, "eye-left", 0.035, eye, [-0.105, 2, 0.28], [0.85, 1, 0.5]);
  sphere(group, "eye-right", 0.035, eye, [0.105, 2, 0.28], [0.85, 1, 0.5]);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xa6574b }));
  smile.position.set(0, 1.86, 0.292);
  smile.rotation.z = Math.PI;
  group.add(smile);
  const leftArm = box(group, "arm-left", [0.2, 0.63, 0.22], shirt, [0.08, 1.34, 0.25], { roughness: 0.85 });
  leftArm.rotation.z = 1.1;
  const rightArm = box(group, "arm-right", [0.2, 0.63, 0.22], shirt, [0.52, 1.38, 0.2], { roughness: 0.85 });
  rightArm.rotation.z = 0.6;
  box(group, "hand-left", [0.17, 0.17, 0.18], skin, [0.35, 1.19, 0.46]);
  box(group, "hand-right", [0.17, 0.17, 0.18], skin, [0.7, 1.13, 0.42]);
  const leftLeg = box(group, "leg-left", [0.25, 0.58, 0.27], pants, [-0.17, 0.45, 0]);
  const rightLeg = box(group, "leg-right", [0.25, 0.58, 0.27], pants, [0.17, 0.45, 0]);
  box(group, "shoe-left", [0.28, 0.16, 0.42], shoe, [-0.17, 0.13, 0.08]);
  box(group, "shoe-right", [0.28, 0.16, 0.42], shoe, [0.17, 0.13, 0.08]);
  const blaster = box(group, "blaster", [0.15, 0.15, 0.58], 0x394857, [0.72, 1.26, 0.6]);
  blaster.rotation.x = -0.08;
  const blasterTip = box(group, "blaster-tip", [0.11, 0.11, 0.13], 0xffc968, [0.72, 1.26, 0.94]);
  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffdf7e })
  );
  muzzleFlash.position.set(0.72, 1.26, 1.06);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);
  group.position.y = 0;
  group.userData.gender = gender;
  group.userData.outfit = outfit;
  group.userData.recoil = 0;
  group.userData.flashUntil = 0;
  group.userData.animationParts = { leftArm, rightArm, leftLeg, rightLeg, blaster, blasterTip, muzzleFlash };
  return group;
}

const emotions = [
  { name: "angry", color: 0x8db76e, shirt: 0x6d8b63, mouth: "frown" },
  { name: "sad", color: 0x97b8cf, shirt: 0x6d8fac, mouth: "frown" },
  { name: "surprised", color: 0xd5b96e, shirt: 0xb9a251, mouth: "open" },
  { name: "happy", color: 0xb9c982, shirt: 0x8da566, mouth: "smile" },
];
const HAPPY_SPAWN_CHANCE = 0.6;
const happyEmotion = emotions.find((entry) => entry.name === "happy");
const otherEmotions = emotions.filter((entry) => entry.name !== "happy");

export function createZombie(round = 1) {
  const emotion = Math.random() < HAPPY_SPAWN_CHANCE
    ? happyEmotion
    : otherEmotions[Math.floor(Math.random() * otherEmotions.length)];
  const group = new THREE.Group();
  group.name = "zombie";
  const skin = new THREE.MeshStandardMaterial({ color: emotion.color, roughness: 0.94 });
  const outfit = new THREE.MeshStandardMaterial({ color: emotion.shirt, roughness: 0.94 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x435349, roughness: 1 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf5edd3, roughness: 0.72 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x3c4740, roughness: 0.6 });
  const torso = box(group, "torso", [0.63, 0.79, 0.36], outfit, [0, 1.13, 0]);
  const head = sphere(group, "head", 0.34, skin, [0, 1.81, 0], [1.02, 0.99, 0.94]);
  sphere(group, "eye-left", 0.068, eyeWhite, [-0.12, 1.88, 0.3], [0.9, 1, 0.5]);
  sphere(group, "eye-right", 0.068, eyeWhite, [0.12, 1.88, 0.3], [0.9, 1, 0.5]);
  sphere(group, "pupil-left", 0.027, pupil, [-0.12, 1.88, 0.335], [0.9, 1, 0.55]);
  sphere(group, "pupil-right", 0.027, pupil, [0.12, 1.88, 0.335], [0.9, 1, 0.55]);
  const browMaterial = new THREE.MeshStandardMaterial({ color: 0x657256, roughness: 0.95 });
  const leftBrow = box(group, "brow-left", [0.16, 0.035, 0.035], browMaterial, [-0.12, 1.99, 0.31]);
  const rightBrow = box(group, "brow-right", [0.16, 0.035, 0.035], browMaterial, [0.12, 1.99, 0.31]);
  if (emotion.name === "angry") { leftBrow.rotation.z = -0.25; rightBrow.rotation.z = 0.25; }
  if (emotion.name === "sad") { leftBrow.rotation.z = 0.2; rightBrow.rotation.z = -0.2; }
  const mouth = new THREE.Mesh(
    emotion.mouth === "open" ? new THREE.CircleGeometry(0.064, 14) : new THREE.TorusGeometry(0.077, 0.012, 6, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x614843, side: THREE.DoubleSide })
  );
  mouth.position.set(0, 1.69, 0.321);
  if (emotion.mouth !== "open") mouth.rotation.z = emotion.mouth === "smile" ? Math.PI : 0;
  group.add(mouth);
  const leftArm = box(group, "arm-left", [0.2, 0.66, 0.22], outfit, [-0.45, 1.17, 0]);
  leftArm.rotation.z = -0.55;
  const rightArm = box(group, "arm-right", [0.2, 0.66, 0.22], outfit, [0.45, 1.17, 0]);
  rightArm.rotation.z = 0.55;
  box(group, "hand-left", [0.17, 0.17, 0.18], skin, [-0.62, 0.82, 0.05]);
  box(group, "hand-right", [0.17, 0.17, 0.18], skin, [0.62, 0.82, 0.05]);
  const leftLeg = box(group, "leg-left", [0.25, 0.51, 0.27], dark, [-0.17, 0.42, 0]);
  const rightLeg = box(group, "leg-right", [0.25, 0.51, 0.27], dark, [0.17, 0.42, 0]);
  const health = 65 + round * 12;
  group.userData = {
    kind: "zombie",
    emotion: emotion.name,
    health,
    maxHealth: health,
    speed: ZOMBIE_MOVE_SPEED,
    radius: ZOMBIE_COLLISION_RADIUS,
    attackCooldown: 0.45,
    attackTimer: 0,
    attackApplied: false,
    hurtTimer: 0,
    dying: false,
    phase: Math.random() * Math.PI * 2,
    animationParts: { torso, head, leftArm, rightArm, leftLeg, rightLeg },
  };
  return group;
}

export function setOutfit(avatar, color) {
  avatar.userData.outfit = color;
  const bodyMaterial = avatar.getObjectByName("body").material;
  bodyMaterial.color.set(color);
  ["arm-left", "arm-right"].forEach((part) => avatar.getObjectByName(part).material.color.set(color));
}
