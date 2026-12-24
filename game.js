import * as THREE from "three";
import { createWorld } from "./world.js";
import { createAvatar, PLAYER_MOVE_SPEED, setOutfit } from "./entities.js";
import { GameAudio } from "./audio.js";
import { deleteSaveSlot, getSaveSlot, MAX_SAVE_SLOTS, readSaveSlots, writeSaveSlot } from "./storage.js";

const $ = (selector) => document.querySelector(selector);
const canvas = $("#game-canvas");
const world = createWorld(canvas);
const audio = new GameAudio();

const ui = {
  menu: $("#main-menu"), how: $("#how-screen"), hud: $("#hud"), pause: $("#pause-screen"), result: $("#result-screen"),
  round: $("#round-value"), timer: $("#timer-value"), score: $("#score-value"),
  health: $("#health-bar"), healthLabel: $("#health-label"), happy: $("#happy-bar"), happyLabel: $("#happy-label"),
  targetWrap: $("#target-health-wrap"), targetBar: $("#target-health-bar"), toast: $("#toast"),
  savePanel: $("#saves-panel"), customizePanel: $("#customize-panel"),
};
const keys = new Set();
const playerPosition = new THREE.Vector3(0, 0, 4);
const clock = new THREE.Clock();
let gameState = "menu";
let round = 1;
let timeLeft = 120;
let health = 100;
let happy = 0;
let takedowns = 0;
let yaw = 0;
let pitch = 0;
let spawnClock = 0;
let toastTimer = 0;
let shotCooldown = 0;
let targetEnemy = null;
let lastFrame = 0;
let avatarGender = "male";
let avatarColor = "#477de8";
let aimX = 0;
let aimY = 0;
let viewMode = "third";
let cameraDragging = false;
const happyStages = [
  { threshold: 0, name: "angry", mouth: "M8 18 Q12 13 16 18", brows: "M7 8 L10 9 M14 9 L17 8" },
  { threshold: 25, name: "sad", mouth: "M8 18 Q12 14 16 18", brows: "M7 9 L10 7 M14 7 L17 9" },
  { threshold: 50, name: "neutral", mouth: "M8 17 L16 17", brows: "M7 8 L10 8 M14 8 L17 8" },
  { threshold: 75, name: "wow", mouth: "M9 15 A3 3 0 1 0 15 15 A3 3 0 1 0 9 15", brows: "M7 6 Q8.5 4 10 6 M14 6 Q15.5 4 17 6" },
  { threshold: 100, name: "happy", mouth: "M7 15 Q12 21 17 15", brows: "M7 8 Q8.5 6 10 8 M14 8 Q15.5 6 17 8" },
];

for (let i = 1; i <= MAX_SAVE_SLOTS; i++) {
  const label = `Slot ${String(i).padStart(2, "0")}`;
  $("#save-slot").add(new Option(label, String(i)));
  $("#pause-save-slot").add(new Option(label, String(i)));
}

function setScreen(screen) {
  ui.menu.classList.toggle("hidden", screen !== "menu");
  ui.how.classList.toggle("hidden", screen !== "how");
  ui.hud.classList.toggle("hidden", screen !== "playing" && screen !== "paused");
  ui.pause.classList.toggle("hidden", screen !== "paused");
  ui.result.classList.toggle("hidden", screen !== "result");
  gameState = screen;
  if (screen !== "playing") cameraDragging = false;
  audio.pauseMusic(screen === "paused" || screen === "result" || screen === "how" || screen === "menu");
}

function refreshAvatar() {
  const position = world.player.position.clone();
  world.scene.remove(world.player);
  const old = world.player;
  old.traverse((part) => {
    if (part.geometry) part.geometry.dispose();
    if (part.material) {
      if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose());
      else part.material.dispose();
    }
  });
  const avatar = createAvatar({ gender: avatarGender, outfit: avatarColor });
  avatar.position.copy(position);
  world.scene.add(avatar);
  world.setPlayer(avatar);
}

function formatTime(seconds) {
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

function updateHud() {
  ui.round.textContent = String(round);
  ui.timer.textContent = formatTime(timeLeft);
  $("#timer-value").classList.toggle("urgent", timeLeft <= 15);
  ui.score.textContent = String(takedowns);
  ui.health.style.width = `${Math.max(0, health)}%`;
  ui.healthLabel.textContent = `${Math.ceil(Math.max(0, health))}%`;
  ui.happy.style.width = `${Math.min(100, happy)}%`;
  ui.happyLabel.textContent = `${Math.floor(Math.min(100, happy))}%`;
  const mood = [...happyStages].reverse().find((stage) => happy >= stage.threshold) || happyStages[0];
  $("#happy-mood").dataset.stage = mood.name;
  $("#happy-mood-label").textContent = mood.name.toUpperCase();
  $("#happy-face").setAttribute("class", `emotion-face mood-${mood.name}`);
  $("#happy-face-mouth").setAttribute("d", mood.mouth);
  $("#happy-face-brows").setAttribute("d", mood.brows);
  const eyeRadius = mood.name === "wow" ? "1.45" : "1";
  $("#happy-face-eye-left").setAttribute("r", eyeRadius);
  $("#happy-face-eye-right").setAttribute("r", eyeRadius);
  $("#happy-face-mouth").setAttribute("fill", mood.name === "wow" ? "#57443d" : "none");
  if (targetEnemy && world.enemies.includes(targetEnemy)) {
    ui.targetWrap.classList.remove("hidden");
    ui.targetBar.style.width = `${Math.max(0, targetEnemy.userData.health / targetEnemy.userData.maxHealth * 100)}%`;
  } else {
    ui.targetWrap.classList.add("hidden");
  }
}

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.toast.classList.remove("show"), 950);
}

function damagePlayer(amount) {
  if (gameState !== "playing") return;
  health = Math.max(0, health - amount);
  audio.damage();
  updateHud();
  if (health <= 0) finishGame(false, "The zombies got the best of you. Try this round again!");
}

function clearEnemies() {
  world.clearEnemies();
}

function resetRound(keepScore = false) {
  clearEnemies();
  health = 100;
  happy = 0;
  timeLeft = 120;
  spawnClock = 0;
  playerPosition.set(0, 0, 4);
  world.player.position.copy(playerPosition);
  if (!keepScore) takedowns = 0;
  updateHud();
}

function beginRound() {
  resetRound(false);
  setScreen("playing");
  audio.start();
  world.spawnEnemy(round);
  world.spawnEnemy(round);
}

function finishGame(won, message) {
  if (gameState !== "playing") return;
  setScreen("result");
  $("#result-eyebrow").textContent = won ? "LOOK AT THAT SMILE!" : "THE DAY GOT AWAY";
  $("#result-title").textContent = won ? `Round ${round} complete!` : "Round over";
  $("#result-copy").textContent = message;
  $("#result-button").textContent = won ? "Next round" : "Retry this round";
  $("#result-button").dataset.action = won ? "next" : "retry";
  if (won) audio.roundUp();
}

function saveGame(slotValue, statusSelector) {
  const slot = Number(slotValue) - 1;
  try {
    writeSaveSlot(slot, {
      round, timeLeft, health, happy, takedowns, avatarGender, avatarColor,
      player: { x: playerPosition.x, z: playerPosition.z },
    });
    const status = $(statusSelector);
    status.textContent = `Saved round ${round} in Slot ${String(slot + 1).padStart(2, "0")}.`;
    refreshSaveOptions();
  } catch (error) {
    console.error("Could not save game.", error);
    $(statusSelector).textContent = "Save failed. Check browser storage permissions.";
  }
}

function deleteGameSave(slotValue, statusSelector) {
  const slot = Number(slotValue) - 1;
  const status = $(statusSelector);
  try {
    if (!getSaveSlot(slot)) {
      status.textContent = "That slot is already empty.";
      refreshSaveOptions();
      return;
    }
    if (!window.confirm(`Delete the saved game in Slot ${String(slot + 1).padStart(2, "0")}? This cannot be undone.`)) return;
    const deleted = deleteSaveSlot(slot);
    status.textContent = deleted
      ? `Slot ${String(slot + 1).padStart(2, "0")} deleted.`
      : "That slot is already empty.";
    refreshSaveOptions();
  } catch (error) {
    console.error("Could not delete game save.", error);
    status.textContent = "Delete failed. Check browser storage permissions.";
  }
}

function refreshSaveOptions() {
  const slots = readSaveSlots();
  const selectedMenu = Number($("#save-slot").value || 1);
  const selectedPause = Number($("#pause-save-slot").value || 1);
  [$("#save-slot"), $("#pause-save-slot")].forEach((select, selectIndex) => {
    const selected = selectIndex === 0 ? selectedMenu : selectedPause;
    Array.from(select.options).forEach((option, index) => {
      const data = slots[index];
      option.textContent = data ? `Slot ${String(index + 1).padStart(2, "0")} · Round ${data.round}` : `Slot ${String(index + 1).padStart(2, "0")} · Empty`;
    });
    select.value = String(selected);
  });
}

function loadGame(slotValue) {
  const data = getSaveSlot(Number(slotValue) - 1);
  if (!data || !Number.isFinite(data.round)) {
    $("#save-status").textContent = "That slot is empty.";
    return false;
  }
  round = Math.max(1, Math.floor(data.round));
  timeLeft = THREE.MathUtils.clamp(Number(data.timeLeft) || 120, 0, 120);
  health = THREE.MathUtils.clamp(Number(data.health) || 100, 0, 100);
  happy = THREE.MathUtils.clamp(Number(data.happy) || 0, 0, 100);
  takedowns = Math.max(0, Math.floor(Number(data.takedowns) || 0));
  avatarGender = data.avatarGender === "female" ? "female" : "male";
  avatarColor = typeof data.avatarColor === "string" ? data.avatarColor : "#477de8";
  playerPosition.set(Number(data.player?.x) || 0, 0, Number(data.player?.z) || 4);
  $("#character-gender").value = avatarGender;
  $("#character-color").value = avatarColor;
  refreshAvatar();
  clearEnemies();
  world.resolvePlayerPosition(playerPosition);
  world.player.position.copy(playerPosition);
  setScreen("playing");
  audio.start();
  world.spawnEnemy(round);
  world.spawnEnemy(round);
  updateHud();
  showToast("Welcome back!");
  return true;
}

function pauseGame() {
  if (gameState === "playing") {
    setScreen("paused");
    $("#pause-save-status").textContent = "";
  } else if (gameState === "paused") {
    setScreen("playing");
  }
}

function restartRound() {
  resetRound(false);
  setScreen("playing");
  audio.start();
  world.spawnEnemy(round);
  world.spawnEnemy(round);
}

function shoot() {
  if (gameState !== "playing" || shotCooldown > 0) return;
  shotCooldown = 0.25;
  audio.shoot();
  world.addTracer(aimX, aimY, viewMode);
  const hit = world.shoot(aimX, aimY);
  if (!hit) return;
  audio.hit();
  if (hit.killed) {
    takedowns++;
    audio.takedown();
    if (hit.enemy.userData.emotion === "happy") {
      happy = Math.min(100, happy + 5);
      showToast("+5 HAPPY!");
    } else {
      showToast(`${hit.enemy.userData.emotion.toUpperCase()} · +0 HAPPY`);
    }
    world.killEnemy(hit.enemy);
    if (happy >= 100) finishGame(true, `You filled the happy bar with ${takedowns} takedowns. The next round is waiting!`);
  }
  updateHud();
}

function updateGame(delta) {
  if (gameState !== "playing") return;
  timeLeft = Math.max(0, timeLeft - delta);
  shotCooldown = Math.max(0, shotCooldown - delta);
  const forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown"));
  const side = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const moving = forward !== 0 || side !== 0;
  if (moving) {
    const direction = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const movement = direction.multiplyScalar(forward).addScaledVector(right, side);
    if (movement.lengthSq() > 1) movement.normalize();
    world.movePlayer(playerPosition, movement.x * delta * PLAYER_MOVE_SPEED, movement.z * delta * PLAYER_MOVE_SPEED);
  }
  if (world.enemies.length < Math.min(5 + Math.floor(round / 2), 13)) {
    spawnClock += delta;
    if (spawnClock > Math.max(1.1, 3 - round * 0.12)) {
      world.spawnEnemy(round);
      spawnClock = 0;
    }
  }
  world.updateEnemies(delta, round, damagePlayer, playerPosition);
  targetEnemy = world.findTarget(yaw, pitch, aimX, aimY, viewMode);
  if (timeLeft <= 0 && happy < 100) {
    finishGame(false, "Time ran out before the happy bar was full. Retry this round and give it another go!");
  }
  updateHud();
  return moving;
}

function frame(timestamp) {
  const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.05);
  lastFrame = timestamp;
  const moving = updateGame(delta) || false;
  world.render(yaw, pitch, playerPosition, moving, gameState === "playing", viewMode, aimX, aimY);
  window.requestAnimationFrame(frame);
}

$("#play-button").addEventListener("click", beginRound);
$("#how-button").addEventListener("click", () => setScreen("how"));
$("#how-back").addEventListener("click", () => setScreen("menu"));
$("#exit-button").addEventListener("click", () => {
  $("#save-status").textContent = "Thanks for playing! You can close this tab.";
});
$("#customize-button").addEventListener("click", () => ui.customizePanel.classList.toggle("hidden"));
$("#saves-button").addEventListener("click", () => {
  ui.savePanel.classList.toggle("hidden");
  refreshSaveOptions();
});
$("#character-gender").addEventListener("change", (event) => {
  avatarGender = event.target.value;
  refreshAvatar();
});
$("#character-color").addEventListener("change", (event) => {
  avatarColor = event.target.value;
  setOutfit(world.player, avatarColor);
});
$("#save-button").addEventListener("click", () => saveGame($("#save-slot").value, "#save-status"));
$("#load-button").addEventListener("click", () => loadGame($("#save-slot").value));
$("#delete-save-button").addEventListener("click", () => deleteGameSave($("#save-slot").value, "#save-status"));
$("#pause-button").addEventListener("click", pauseGame);
$("#resume-button").addEventListener("click", pauseGame);
$("#pause-save-button").addEventListener("click", () => saveGame($("#pause-save-slot").value, "#pause-save-status"));
$("#pause-delete-save-button").addEventListener("click", () => deleteGameSave($("#pause-save-slot").value, "#pause-save-status"));
$("#menu-button").addEventListener("click", () => setScreen("menu"));
$("#restart-button").addEventListener("click", restartRound);
$("#result-button").addEventListener("click", (event) => {
  if (event.currentTarget.dataset.action === "next") {
    round++;
    beginRound();
  } else restartRound();
});
$("#result-menu-button").addEventListener("click", () => setScreen("menu"));
$("#music-volume").addEventListener("input", (event) => audio.setMusicVolume(event.target.value));
$("#effects-volume").addEventListener("input", (event) => audio.setEffectsVolume(event.target.value));

canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("wheel", (event) => {
  if (gameState !== "playing") return;
  event.preventDefault();
  const nextView = event.deltaY > 0 ? "first" : "third";
  if (nextView !== viewMode) {
    viewMode = nextView;
    showToast(nextView === "first" ? "FIRST-PERSON VIEW" : "THIRD-PERSON VIEW");
  }
}, { passive: false });
document.addEventListener("mousemove", (event) => {
  if (gameState !== "playing") return;
  if (cameraDragging) {
    yaw -= event.movementX * 0.004;
    pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.003, -0.55, 0.55);
  }
  const rect = canvas.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  aimX = (x / rect.width) * 2 - 1;
  aimY = 1 - (y / rect.height) * 2;
  $(".crosshair").style.left = `${x}px`;
  $(".crosshair").style.top = `${y}px`;
});
document.addEventListener("mousedown", (event) => {
  if (event.button === 2 && gameState === "playing") cameraDragging = true;
  if (event.button === 0 && gameState === "playing" && event.target === canvas) shoot();
});
document.addEventListener("mouseup", (event) => { if (event.button === 2) cameraDragging = false; });
document.addEventListener("keydown", (event) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code === "KeyP" || event.code === "Escape") pauseGame();
  if (event.code === "KeyM" && gameState === "paused") setScreen("menu");
  if (event.code === "KeyR" && (gameState === "paused" || gameState === "result")) restartRound();
  if (event.code === "Space" && gameState === "playing") shoot();
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => { keys.clear(); cameraDragging = false; });

refreshSaveOptions();
updateHud();
setScreen("menu");
window.requestAnimationFrame(frame);
