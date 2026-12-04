"use strict";

/* =========================================================
   Pingu's Cyber Adventure – KPS
   Repère : origine en haut à gauche, y vers le bas.
   Monde fixe 900 x 500, mis à l'échelle par CSS.
   ========================================================= */

const W = 900, H = 500, GROUND_Y = 470;

/* ---------- Réglages physiques (saut ≈ 165 px) ---------- */
const GRAVITY = 0.55, JUMP = 13.5, SPEED = 3.6, MAX_FALL = 14;
const COYOTE = 6, BUFFER = 6;          // tolérances de saut (en images)
const STEP_MS = 1000 / 60;

/* ---------- Données des niveaux ---------- */
const ground = { x: 0, y: GROUND_Y, w: W, h: 30, cls: "ground" };
const LEVELS = [
  { // Niveau 1 : Ice World
    name: "Ice World",
    plats: [ground,
      { x: 180, y: 370, w: 140 }, { x: 400, y: 290, w: 140 },
      { x: 640, y: 370, w: 140 }, { x: 720, y: 240, w: 160 }],
    hazards: [{ x: 480, y: 446, w: 70, text: "DANGER" }],
    coins: [[230, 340], [450, 260], [690, 340], [770, 210], [330, 440]],
    enemies: [{ x: 100, min: 80, max: 380 }],
    exit: { x: 835, y: 200 }
  },
  { // Niveau 2 : The HTML World
    name: "The HTML World",
    plats: [ground,
      { x: 100, y: 360, w: 140 }, { x: 330, y: 290, w: 140 }],
    stairs: [{ x: 660, y: 420 }, { x: 710, y: 370 }, { x: 760, y: 320 }, { x: 810, y: 270 }],
    hazards: [{ x: 420, y: 446, w: 70, text: "<p>" }],
    coins: [[150, 330], [380, 260], [250, 440], [700, 340], [830, 240]],
    enemies: [{ x: 120, min: 40, max: 380 }],
    door: { x: 590, y: 330, w: 24, h: 140 },
    sw: { x: 520, y: 446, label: "ON" },
    exit: { x: 840, y: 228 }
  },
  { // Niveau 3 : Cyber Attack
    name: "Cyber Attack",
    plats: [ground,
      { x: 130, y: 380, w: 130 }, { x: 330, y: 300, w: 130 }, { x: 540, y: 380, w: 110 }],
    hazards: [{ x: 300, y: 446, w: 60, text: "VIRUS" }, { x: 470, y: 446, w: 60, text: "VIRUS" }],
    coins: [[170, 350], [370, 270], [580, 350], [60, 440]],
    enemies: [{ x: 150, min: 60, max: 280 }, { x: 560, min: 380, max: 680 }],
    door: { x: 790, y: 330, w: 24, h: 140 },
    sw: { x: 700, y: 446, label: "ROOT",
      quiz: {
        q: "Quel mécanisme chiffre la connexion entre ton navigateur et un site ?",
        answers: ["HTTP", "HTTPS (TLS)", "FTP", "HTML"], correct: 1
      } },
    exit: { x: 845, y: 430 }
  }
];

/* ---------- Éléments DOM ---------- */
const $ = id => document.getElementById(id);
const gameEl = $("game"), stageEl = $("stage"), world = $("world");
const hintEl = $("hint"), quizEl = $("quiz"), overlay = $("overlay");
const hud = { score: $("score"), best: $("best"), lives: $("lives"), level: $("level") };

/* ---------- État ---------- */
const state = {
  mode: "menu",            // menu | play | pause | quiz | over | win
  levelIndex: 0, score: 0, lives: 3, best: 0, theme: "ice"
};
let player, solids, hazards, coins, enemies, door, sw, exitBox, doorEl, swEl;
let nearSwitch = false, invincible = 0;
const keys = new Set();
let jumpBuffer = 0, coyote = 0, interactPressed = false;
const themeButton = $("btn-theme");

try { state.best = Number(localStorage.getItem("pingu-best")) || 0; } catch (e) { /* stockage indisponible */ }

/* ---------- Sons (WebAudio, aucun fichier requis) ---------- */
let soundOn = true, audioCtx = null;
function beep(freq, dur = 0.1, type = "square") {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = 0.05;
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio non supporté */ }
}

/* ---------- Utilitaires ---------- */
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function make(tag, cls, rect, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (rect) {
    el.style.left = rect.x + "px"; el.style.top = rect.y + "px";
    if (rect.w) el.style.width = rect.w + "px";
    if (rect.h) el.style.height = rect.h + "px";
  }
  if (text) el.textContent = text;
  world.appendChild(el);
  return el;
}

function toast(msg) {
  const old = $("toast"); if (old) old.remove();
  const t = document.createElement("div");
  t.id = "toast"; t.textContent = msg; gameEl.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}

function updateHud() {
  hud.score.textContent = state.score;
  hud.best.textContent = state.best;
  hud.lives.textContent = "❤️".repeat(Math.max(0, state.lives));
  hud.level.textContent = state.levelIndex + 1;
  const ln = $("level-name");
  if (ln) ln.textContent = state.theme === "desert" && state.levelIndex === 0
    ? "Desert World"
    : LEVELS[state.levelIndex].name;
}

function setTheme(theme) {
  state.theme = theme;
  const isDesert = theme === "desert";
  document.body.classList.toggle("theme-desert", isDesert);
  $("mascot-title").textContent = isDesert ? "Camel’s" : "Pingu’s";
  $("adventure-title").textContent = isDesert ? "Desert" : "Cyber";
  $("intro-text").textContent = isDesert
    ? "Aide Camel à sauver le serveur de KPS au milieu du désert !"
    : "Sauve le serveur de KPS. Ici, chaque balise HTML est un élément du jeu.";
  document.title = isDesert ? "Camel’s Desert Adventure – KPS" : "Pingu’s Cyber Adventure – KPS";
  themeButton.textContent = isDesert ? "❄️ Thème polaire" : "🏜️ Thème désert";
  themeButton.setAttribute("aria-pressed", String(isDesert));
  if (player) player.textContent = isDesert ? "🐪" : "🐧";
  if (enemies) enemies.forEach(enemy => { enemy.el.textContent = isDesert ? "🦂" : "👾"; });
  updateHud();
  if (["menu", "over", "win"].includes(state.mode)) showScreen(state.mode);
}

/* ---------- Construction d'un niveau (éléments HTML réels) ---------- */
function loadLevel(i) {
  const L = LEVELS[i];
  world.innerHTML = "";
  solids = []; hazards = []; coins = []; enemies = [];
  door = sw = doorEl = swEl = null;

  L.plats.forEach(p => {
    const r = { x: p.x, y: p.y, w: p.w, h: p.h || 20 };
    make("div", "platform " + (p.cls || ""), r);
    solids.push(r);
  });

  if (L.stairs) {                       // <ul> + <li> = escalier
    const ul = make("ul", "", { x: 0, y: 0 });
    L.stairs.forEach(s => {
      const r = { x: s.x, y: s.y, w: 50, h: GROUND_Y - s.y };
      const li = document.createElement("li");
      li.className = "step";
      li.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      ul.appendChild(li); solids.push(r);
    });
  }

  L.hazards.forEach(h => {              // <p> = piège
    const r = { x: h.x, y: h.y, w: h.w, h: 24 };
    make("p", "hazard", r, h.text); hazards.push(r);
  });

  L.coins.forEach(c => {                // <span> = pièce
    const r = { x: c[0], y: c[1], w: 22, h: 22 };
    r.el = make("span", "coin", r, "🪙"); coins.push(r);
  });

  L.enemies.forEach(e => {
    const r = { x: e.x, y: GROUND_Y - 26, w: 28, h: 26, min: e.min, max: e.max, dir: 1, alive: true };
    r.el = make("div", "enemy", r, state.theme === "desert" ? "🦂" : "👾"); enemies.push(r);
  });

  if (L.door) {                         // porte verrouillée
    door = { ...L.door, open: false };
    doorEl = make("div", "door", door);
    solids.push(door);
  }
  if (L.sw) {                           // <button> = interrupteur
    sw = { x: L.sw.x, y: L.sw.y, w: 44, h: 24, quiz: L.sw.quiz, done: false };
    swEl = make("button", "switch", sw, L.sw.label);
    swEl.type = "button"; swEl.tabIndex = -1;
  }
  exitBox = { x: L.exit.x - 5, y: L.exit.y, w: 40, h: 40 };
  make("div", "server", exitBox, "🖥️");

  player = document.createElement("div");
  player.id = "player"; player.textContent = state.theme === "desert" ? "🐪" : "🐧"; world.appendChild(player);
  resetPlayer();
  updateHud();
}

function resetPlayer() {
  Object.assign(player, { x: 30, y: GROUND_Y - 36, w: 32, h: 36, vx: 0, vy: 0, onGround: false, facing: 1 });
  invincible = 90;
  jumpBuffer = coyote = 0;
}

/* ---------- Boucle de mise à jour ---------- */
function update() {
  // Entrées
  const left = keys.has("arrowleft") || keys.has("q") || keys.has("a");
  const right = keys.has("arrowright") || keys.has("d");
  player.vx = (right - left) * SPEED;
  if (player.vx) player.facing = player.vx > 0 ? 1 : -1;

  coyote = player.onGround ? COYOTE : Math.max(0, coyote - 1);
  jumpBuffer = Math.max(0, jumpBuffer - 1);
  if (jumpBuffer > 0 && coyote > 0) {
    player.vy = -JUMP; player.onGround = false;
    jumpBuffer = coyote = 0; beep(520, 0.08);
  }

  // Axe X puis axe Y (collisions résolues séparément)
  player.x += player.vx;
  player.x = Math.max(0, Math.min(W - player.w, player.x));
  for (const s of solids) {
    if (s === door && door.open) continue;
    if (overlaps(player, s)) player.x = player.vx > 0 ? s.x - player.w : s.x + s.w;
  }

  player.vy = Math.min(player.vy + GRAVITY, MAX_FALL);
  player.y += player.vy;
  player.onGround = false;
  for (const s of solids) {
    if (s === door && door.open) continue;
    if (!overlaps(player, s)) continue;
    if (player.vy > 0) { player.y = s.y - player.h; player.onGround = true; }
    else player.y = s.y + s.h;
    player.vy = 0;
  }
  if (player.y < 0) { player.y = 0; player.vy = 0; }

  if (invincible > 0) invincible--;

  // Pièces
  for (const c of coins) {
    if (!c.taken && overlaps(player, c)) {
      c.taken = true; c.el.remove(); addScore(10); beep(900, 0.07);
    }
  }

  // Pièges
  for (const h of hazards) {
    const box = { x: h.x + 3, y: h.y + 4, w: h.w - 6, h: h.h - 4 };
    if (overlaps(player, box)) { hurt(); break; }
  }

  // Ennemis (patrouille + écrasement)
  for (const e of enemies) {
    if (!e.alive) continue;
    e.x += e.dir * 1.2;
    if (e.x < e.min || e.x > e.max) e.dir *= -1;
    e.el.style.left = e.x + "px";
    if (overlaps(player, e)) {
      const stomp = player.vy > 0 && player.y + player.h - e.y < 16;
      if (stomp) {
        e.alive = false; e.el.classList.add("dead");
        player.vy = -9; addScore(100); beep(300, 0.12, "sawtooth");
      } else hurt();
    }
  }

  // Interrupteur
  nearSwitch = !!sw && !sw.done && overlaps(player, { x: sw.x - 18, y: sw.y - 30, w: sw.w + 36, h: sw.h + 40 });
  hintEl.hidden = !nearSwitch;
  if (interactPressed && nearSwitch) activateSwitch();
  interactPressed = false;

  // Sortie
  if (overlaps(player, exitBox)) nextLevel();

  // Chute
  if (player.y > H) hurt(true);
}

function addScore(n) {
  state.score += n;
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem("pingu-best", String(state.best)); } catch (e) { /* ignoré */ }
  }
  updateHud();
}

function hurt() {
  if (invincible > 0) return;
  state.lives--; updateHud(); beep(150, 0.25, "sawtooth");
  if (state.lives <= 0) return showScreen("over");
  resetPlayer();
  player.classList.add("hit");
  setTimeout(() => player.classList.remove("hit"), 900);
}

function openDoor() {
  door.open = true; doorEl.classList.add("open");
  sw.done = true; swEl.classList.add("on"); swEl.textContent = "OK";
  addScore(50); beep(700, 0.2); toast("🔓 Porte ouverte !");
}

function activateSwitch() {
  if (!sw.quiz) return openDoor();
  state.mode = "quiz"; hintEl.hidden = true;
  const q = sw.quiz;
  quizEl.innerHTML = "";
  const p = document.createElement("p"); p.textContent = "🔐 " + q.q; quizEl.appendChild(p);
  const msg = document.createElement("div"); msg.className = "msg";
  q.answers.forEach((a, idx) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = a;
    b.addEventListener("click", () => {
      if (idx === q.correct) {
        quizEl.hidden = true; state.mode = "play"; openDoor();
      } else { msg.textContent = "❌ Mauvaise réponse, réessaie !"; beep(150, 0.2, "sawtooth"); }
    });
    quizEl.appendChild(b);
  });
  quizEl.appendChild(msg);
  quizEl.hidden = false;
}

function nextLevel() {
  addScore(200); beep(1000, 0.25);
  if (state.levelIndex + 1 >= LEVELS.length) return showScreen("win");
  state.levelIndex++;
  loadLevel(state.levelIndex);
  toast("Niveau " + (state.levelIndex + 1) + " : " + LEVELS[state.levelIndex].name);
}

/* ---------- Rendu ---------- */
function render() {
  player.style.left = player.x + "px";
  player.style.top = player.y + "px";
  player.classList.toggle("flip", player.facing < 0);
  player.style.opacity = invincible > 0 && invincible % 10 < 5 ? 0.5 : 1;
}

/* ---------- Écrans ---------- */
function showScreen(mode) {
  state.mode = mode;
  const content = {
    menu: [state.theme === "desert" ? "🐪 Camel’s Desert Adventure" : "🐧 Pingu’s Cyber Adventure",
      state.theme === "desert"
        ? "Une cyberattaque a frappé le serveur de KPS. Aide Camel à le sauver dans le désert !"
        : "Une cyberattaque a frappé le serveur de KPS. Aide Pingu à le sauver !", "▶ Jouer"],
    pause: ["⏸ Pause", "Appuie sur P pour reprendre.", "Reprendre"],
    over: ["💀 Game Over", "Score final : " + state.score, "Rejouer"],
    win: ["🏆 Serveur sauvé !", "Bravo ! Score final : " + state.score + " · Record : " + state.best, "Rejouer"]
  }[mode];
  overlay.innerHTML = "";
  const h = document.createElement("h2"); h.textContent = content[0];
  const p = document.createElement("p"); p.textContent = content[1];
  const b = document.createElement("button"); b.type = "button"; b.textContent = content[2];
  b.addEventListener("click", mode === "pause" ? togglePause : newGame);
  overlay.append(h, p, b);
  overlay.classList.add("show");
}

function newGame() {
  Object.assign(state, { score: 0, lives: 3, levelIndex: 0 });
  overlay.classList.remove("show"); quizEl.hidden = true;
  loadLevel(0);
  state.mode = "play";
}

function togglePause() {
  if (state.mode === "play") showScreen("pause");
  else if (state.mode === "pause") { overlay.classList.remove("show"); state.mode = "play"; }
}

/* ---------- Entrées clavier ---------- */
document.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
  if (k === "p" || k === "escape") return togglePause();
  if (state.mode !== "play") return;
  keys.add(k);
  if (!e.repeat) {
    if ([" ", "arrowup", "z", "w"].includes(k)) jumpBuffer = BUFFER;
    if (k === "e") interactPressed = true;
    if (k === "r") { loadLevel(state.levelIndex); toast("Niveau recommencé"); }
  }
});
document.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

$("btn-pause").addEventListener("click", togglePause);
$("btn-theme").addEventListener("click", () => setTheme(state.theme === "desert" ? "ice" : "desert"));
$("btn-sound").addEventListener("click", e => {
  soundOn = !soundOn; e.currentTarget.textContent = soundOn ? "🔊 Son" : "🔇 Muet";
});

/* ---------- Adaptation à la taille de l'écran ---------- */
function fit() {
  const s = Math.min(1, (window.innerWidth - 16) / (W + 8));
  gameEl.style.transform = "scale(" + s + ")";
  stageEl.style.width = (W + 8) * s + "px";
  stageEl.style.height = (H + 8) * s + "px";
}
window.addEventListener("resize", fit);
fit();

/* ---------- Boucle principale à pas fixe (identique sur tous les écrans) ---------- */
let last = 0, acc = 0;
function frame(t) {
  acc += Math.min(t - last, 100); last = t;
  while (acc >= STEP_MS) {
    if (state.mode === "play") update();
    acc -= STEP_MS;
  }
  if (player) render();
  requestAnimationFrame(frame);
}

loadLevel(0);
updateHud();
showScreen("menu");
requestAnimationFrame(t => { last = t; frame(t); });