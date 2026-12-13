// Amberline Lagoon — main game: state, casting, the bite, the reel fight,
// progression, modes and screenshot staging. Scene painting lives in
// scene.js, fish in fish-art.js, panels in ui.js, sound in audio.js.

import { SPECIES, LOCATIONS, GEAR, BAITS, QUESTS, ACHIEVEMENTS, RARITIES, WEATHERS,
  phaseForHour, speciesById, locationById, xpForLevel, levelTitle } from './data.js';
import { drawSky, drawHills, drawWater, drawDockAndAngler, VIEW } from './scene.js';
import { drawFish, drawFishPortrait } from './fish-art.js';
import * as sfx from './audio.js';
import { PANELS, closePanel, panelOpen, showJournal, showPause } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 7);
function rng() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const rand = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- save ----
function freshSave() {
  return {
    coins: 60, xp: 0, level: 1,
    gear: { rod: 0, reel: 0, line: 0, lure: 0 },
    bait: { crumb: 12, worm: 4, shrimp: 0, royal: 0 }, baitSel: 'crumb',
    location: 'dock', unlocked: ['dock'],
    journal: {}, questsDone: [], achievements: [],
    stats: { caught: 0, earned: 0, bestKg: 0, bestCombo: 0, legendary: 0, perfect: 0,
      casts: 0, snapped: 0, escaped: 0, bestTourney: 0 },
    settings: { sound: true, quality: 'high' },
  };
}
let save = freshSave();
if (!SHOT) {
  try {
    const raw = localStorage.getItem('amberline-lagoon-save');
    if (raw) save = Object.assign(freshSave(), JSON.parse(raw));
  } catch { /* private mode: play unsaved */ }
}
function persist() {
  if (SHOT) return;
  try { localStorage.setItem('amberline-lagoon-save', JSON.stringify(save)); } catch { /* ignore */ }
}

// ------------------------------------------------------------- runtime ----
const game = {
  save, mode: 'free', paused: false,
  hour: 17.6, weather: WEATHERS[0], weatherTimer: 55,
  state: 'idle', stateT: 0, t: 0,
  aimX: 820, charge: 0, chargeDir: 1, holding: false,
  bobber: { x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, t: 0 },
  fish: null, biteTimer: 0, nibbleTimer: 0, biteWindow: 0,
  reel: { progress: 0, tension: 0, surge: 'calm', surgeT: 2, perfect: false },
  combo: 0, tourney: { timeLeft: 0, score: 0, caught: 0 },
  shadows: [], particles: [], ripples: [], bannerTimer: 0, toastTimer: 0,
  rodTip: { x: 520, y: 300 },
};
window.__amberline = game; // handy for playtesting in the console

function gearPower(id) { return GEAR.find(g => g.id === id).tiers[save.gear[id]].power; }
function baitInfo() { return BAITS.find(b => b.id === save.baitSel); }
function phase() { return phaseForHour(game.hour); }
function spot() { return locationById(save.location); }

// ------------------------------------------------------------- species ----
function pickSpecies(depthZone) {
  const loc = save.location, ph = phase().id, wx = game.weather.id;
  const luck = baitInfo().luck * gearPower('lure');
  const pool = SPECIES.filter(sp => sp.spots.includes(loc));
  let total = 0;
  const weighted = pool.map(sp => {
    let w = RARITIES[sp.rarity].weight;
    if (sp.time === ph) w *= 2.6;
    if (sp.weather === wx) w *= 1.9;
    if (depthZone === 'deep') w *= sp.rarity === 'common' ? 0.45 : 1.9;
    if (depthZone === 'shallow') w *= sp.rarity === 'common' ? 1.7 : 0.4;
    if (sp.rarity !== 'common') w *= Math.pow(luck, sp.rarity === 'legendary' ? 1.15 : 0.8);
    w *= game.weather.rare;
    total += w;
    return { sp, w };
  });
  let roll = rng() * total;
  for (const { sp, w } of weighted) { roll -= w; if (roll <= 0) return sp; }
  return pool[0];
}

function rollFish(sp) {
  const sizeRoll = Math.pow(rng(), 1.6); // big ones are rare
  const kg = lerp(sp.kg[0], sp.kg[1], sizeRoll);
  const cm = lerp(sp.cm[0], sp.cm[1], sizeRoll);
  const trophy = sizeRoll > 0.86;
  const price = Math.round(sp.price * (0.7 + sizeRoll * 0.9) * (trophy ? 1.6 : 1));
  return { species: sp, kg, cm, price, xp: Math.round(sp.xp * (0.8 + sizeRoll * 0.6)), trophy,
    fight: RARITIES[sp.rarity].fight * (0.8 + sizeRoll * 0.55) };
}

// --------------------------------------------------------------- HUD ------
function fmtHour(h) {
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
function activeQuest() { return QUESTS.find(q => !save.questsDone.includes(q.id)); }
function refreshHud() {
  $('coinpill').textContent = `🪙 ${save.coins}`;
  $('levelpill').textContent = `Lv ${save.level} · ${levelTitle(save.level)}`;
  const need = xpForLevel(save.level);
  $('xplabel').textContent = `XP ${save.xp} / ${need}`;
  $('xpfill').style.width = `${clamp((save.xp / need) * 100, 0, 100)}%`;
  $('spotpill').textContent = `📍 ${spot().name}`;
  const ph = phase();
  const icon = ph.id === 'night' ? '🌙' : ph.id === 'day' ? '☀️' : '🌅';
  $('clockpill').textContent = game.mode === 'tournament'
    ? `⏱️ ${Math.ceil(game.tourney.timeLeft)}s · Score ${game.tourney.score}`
    : `${icon} ${ph.label} ${fmtHour(game.hour)} · ${game.weather.icon} ${game.weather.label}`;
  const combo = $('combopill');
  combo.style.display = game.combo >= 2 ? '' : 'none';
  combo.textContent = `🔥 Combo ×${game.combo}`;
  const q = activeQuest();
  $('questpill').innerHTML = q
    ? `🎯 <b>${q.name}</b> ${Math.min(q.goal, questProgress(q))}/${q.goal} · 🪙 ${q.reward}`
    : '🎯 <b>All quests complete!</b> Chase the legend.';
  const b = baitInfo();
  $('baitpill').textContent = `🪱 ${b.name} ×${save.bait[b.id] || 0} (B)`;
  const btn = $('btn-cast');
  btn.textContent = {
    idle: '🎣 HOLD TO CAST', charging: '🎯 RELEASE IN THE GREEN!',
    flying: '🪝 …', waiting: '👀 WATCH THE BOBBER…', bite: '⚡ STRIKE!',
    reeling: '🎣 HOLD TO REEL · RELEASE ON SURGE', caught: '🐟 LANDED!', escaped: '💨 IT GOT AWAY',
  }[game.state] || '🎣';
  $('status').textContent = `${spot().name}, ${ph.label}, ${game.weather.label}. State: ${game.state}. Coins ${save.coins}.`;
}
function banner(html, seconds = 1.6) {
  const el = $('banner');
  el.innerHTML = html;
  el.classList.add('show');
  game.bannerTimer = seconds;
}
function toast(text, seconds = 3.2) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  game.toastTimer = seconds;
}

// ---------------------------------------------------------- progression ---
function questProgress(q) {
  const st = save.stats;
  switch (q.kind) {
    case 'catch': return st.caught;
    case 'rare': return Object.entries(save.journal)
      .filter(([id]) => ['rare', 'epic', 'legendary'].includes(speciesById(id).rarity))
      .reduce((n, [, r]) => n + r.count, 0);
    case 'kg': return Math.floor(st.totalKg || 0);
    case 'perfect': return st.perfect;
    case 'species': return Object.keys(save.journal).length;
    case 'legendary': return st.legendary;
    default: return 0;
  }
}
function checkQuestsAndAchievements() {
  for (const q of QUESTS) {
    if (!save.questsDone.includes(q.id) && questProgress(q) >= q.goal) {
      save.questsDone.push(q.id);
      save.coins += q.reward;
      toast(`🎯 Quest complete: ${q.name}  +🪙 ${q.reward}`);
      sfx.playQuestDone();
    }
  }
  for (const a of ACHIEVEMENTS) {
    if (!save.achievements.includes(a.id) && a.test(save)) {
      save.achievements.push(a.id);
      toast(`🏅 Achievement: ${a.name}`);
    }
  }
}
function gainXp(amount) {
  save.xp += amount;
  while (save.xp >= xpForLevel(save.level)) {
    save.xp -= xpForLevel(save.level);
    save.level += 1;
    save.coins += 40 * save.level;
    banner(`⭐ LEVEL ${save.level}! ⭐<small>${levelTitle(save.level)} · +🪙 ${40 * save.level}</small>`, 2.2);
    sfx.playLevelUp();
    const newSpot = LOCATIONS.find(l => l.unlockLevel === save.level && !save.unlocked.includes(l.id));
    if (newSpot) toast(`🗺️ New spot reachable: ${newSpot.name} (unlock in Spots)`, 4.5);
  }
}

// ------------------------------------------------------------- actions ----
function ensureBait() {
  if ((save.bait[save.baitSel] || 0) > 0) return true;
  const fallback = BAITS.find(b => (save.bait[b.id] || 0) > 0);
  if (fallback) { save.baitSel = fallback.id; return true; }
  save.bait.crumb = 5; save.baitSel = 'crumb';
  toast('Out of bait — the dock keeper slips you 5 bread crumbs. Buy more in the Shop!');
  return true;
}

function startCharge() {
  if (game.state !== 'idle' || game.paused || panelOpen()) return;
  ensureBait();
  game.state = 'charging';
  game.charge = 0; game.chargeDir = 1;
  refreshHud();
}
function neededPower() { return clamp((game.aimX - 470) / 720, 0.08, 1); }
function depthZoneFor(x) { return x < 640 ? 'shallow' : x < 940 ? 'mid' : 'deep'; }

function releaseCast() {
  if (game.state !== 'charging') return;
  save.bait[save.baitSel] -= 1;
  save.stats.casts += 1;
  const error = game.charge - neededPower();
  const accuracy = Math.abs(error);
  const landX = clamp(game.aimX + error * 620 * (2 - gearPower('rod') * 0.45), 470, 1220);
  game.bobber = { x: game.rodTip.x, y: game.rodTip.y, fromX: game.rodTip.x, fromY: game.rodTip.y,
    toX: landX, toY: VIEW.waterY + 34 + (landX - 470) * 0.16, t: 0, accuracy };
  game.state = 'flying';
  sfx.playCastWhoosh();
  refreshHud();
}

function bobberLanded() {
  const zone = depthZoneFor(game.bobber.toX);
  game.fish = rollFish(pickSpecies(zone));
  const waitBase = rand(2.2, 5.2) / (baitInfo().luck * 0.55 + 0.45) / game.weather.bite;
  game.biteTimer = game.mode === 'tournament' ? waitBase * 0.55 : waitBase;
  game.nibbleTimer = rand(0.8, 1.6);
  game.state = 'waiting';
  splash(game.bobber.x, game.bobber.y, 14);
  sfx.playSplash(false);
  if (game.bobber.accuracy < 0.045) toast('🎯 Perfect cast — right on the shadow! Bites come faster.');
  refreshHud();
}

function strike() {
  if (game.state !== 'bite') return;
  const perfect = game.biteWindow > 0.62;
  game.reel = { progress: perfect ? 30 : 18, tension: 26, surge: 'calm',
    surgeT: rand(1.4, 2.4), perfect };
  game.state = 'reeling';
  splash(game.bobber.x, game.bobber.y, 26);
  sfx.playHookSet(perfect);
  if (perfect) { save.stats.perfect += 1; banner('⚡ PERFECT HOOK!<small>Bonus coins if you land it</small>', 1.3); }
  refreshHud();
}

function fishEscaped(reason) {
  game.state = 'escaped';
  game.stateT = 1.5;
  game.combo = 0;
  if (reason === 'snap') { save.stats.snapped += 1; sfx.playLineSnap(); banner('💥 LINE SNAPPED!<small>Ease off when it surges — or upgrade your line</small>', 1.8); }
  else { save.stats.escaped += 1; banner('💨 IT SHOOK FREE!<small>Keep steady pressure between surges</small>', 1.8); }
  splash(game.bobber.x, game.bobber.y, 20);
  persist(); refreshHud();
}

function landFish() {
  const f = game.fish, sp = f.species;
  game.state = 'caught';
  game.combo += 1;
  save.stats.bestCombo = Math.max(save.stats.bestCombo, game.combo);
  const comboBonus = Math.round(f.price * Math.min(0.5, (game.combo - 1) * 0.1));
  const perfectBonus = game.reel.perfect ? Math.round(f.price * 0.35) : 0;
  const total = f.price + comboBonus + perfectBonus;
  save.coins += total;
  save.stats.caught += 1;
  save.stats.earned += total;
  save.stats.totalKg = (save.stats.totalKg || 0) + f.kg;
  save.stats.bestKg = Math.max(save.stats.bestKg, f.kg);
  if (sp.rarity === 'legendary') save.stats.legendary += 1;
  const rec = save.journal[sp.id] || { count: 0, bestKg: 0, bestCm: 0 };
  const isNew = rec.count === 0;
  const isRecord = f.kg > rec.bestKg && rec.count > 0;
  rec.count += 1; rec.bestKg = Math.max(rec.bestKg, f.kg); rec.bestCm = Math.max(rec.bestCm, f.cm);
  save.journal[sp.id] = rec;
  if (game.mode === 'tournament') {
    game.tourney.score += total + Math.round(f.kg * 10);
    game.tourney.caught += 1;
  }
  splash(VIEW.anglerX + 130, VIEW.waterY + 30, 34);
  sfx.playSplash(true);
  sfx.playCatchJingle(sp.rarity);
  setTimeout(() => sfx.playCoin(), 420);
  gainXp(f.xp);
  checkQuestsAndAchievements();
  persist();
  // catch card
  const r = RARITIES[sp.rarity];
  $('catchrarity').textContent = `${f.trophy ? '🏆 TROPHY · ' : ''}${r.label}${isNew ? ' · NEW SPECIES!' : ''}${isRecord ? ' · NEW RECORD!' : ''}`;
  $('catchrarity').style.color = r.color;
  $('catchname').textContent = sp.name;
  $('catchnote').textContent = sp.note;
  $('catchstats').innerHTML =
    `<span class="pill">⚖️ ${f.kg.toFixed(2)} kg</span><span class="pill">📏 ${Math.round(f.cm)} cm</span>` +
    `<span class="pill">🪙 +${total}${comboBonus ? ` (combo +${comboBonus})` : ''}${perfectBonus ? ` (perfect +${perfectBonus})` : ''}</span>` +
    `<span class="pill">⭐ +${f.xp} XP</span>`;
  const cc = $('catchcanvas').getContext('2d');
  cc.clearRect(0, 0, 720, 300);
  drawFishPortrait(cc, sp, 360, 150, 470, true);
  $('catchcard').className = 'open';
  refreshHud();
}

function pressAction() {
  sfx.startAmbience(game.weather.id === 'rain');
  if (game.paused || panelOpen() || $('catchcard').classList.contains('open')) return;
  if (game.state === 'idle') startCharge();
  else if (game.state === 'bite') strike();
  game.holding = true;
}
function releaseAction() {
  if (game.state === 'charging') releaseCast();
  game.holding = false;
}

// ------------------------------------------------------------ particles ---
function splash(x, y, n) {
  for (let i = 0; i < n; i++) {
    game.particles.push({ x, y, vx: rand(-90, 90), vy: rand(-190, -40), life: rand(0.35, 0.8), t: 0, kind: 'drop' });
  }
  game.ripples.push({ x, y, r: 6, t: 0 });
}
function sparkle(x, y, n, color = '#ffd98a') {
  for (let i = 0; i < n; i++) {
    game.particles.push({ x: x + rand(-40, 40), y: y + rand(-24, 24), vx: rand(-26, 26), vy: rand(-70, -18),
      life: rand(0.6, 1.3), t: 0, kind: 'spark', color });
  }
}

// -------------------------------------------------------------- shadows ---
function spawnShadows() {
  game.shadows = [];
  const pool = SPECIES.filter(sp => sp.spots.includes(save.location));
  for (let i = 0; i < 8; i++) {
    game.shadows.push({
      species: pool[Math.floor(rng() * pool.length)],
      x: rand(500, 1200), y: VIEW.waterY + rand(56, 218),
      dir: rng() > 0.5 ? 1 : -1, speed: rand(16, 44), size: rand(56, 128), phase: rand(0, 9),
    });
  }
}

// ---------------------------------------------------------------- update --
function update(dt) {
  game.t += dt;
  if (game.bannerTimer > 0) { game.bannerTimer -= dt; if (game.bannerTimer <= 0) $('banner').classList.remove('show'); }
  if (game.toastTimer > 0) { game.toastTimer -= dt; if (game.toastTimer <= 0) $('toast').classList.remove('show'); }
  if (game.paused) return;

  // clock + weather
  game.hour = (game.hour + dt * (SHOT ? 0 : 1 / 26)) % 24; // a game hour ≈ 26 s
  game.weatherTimer -= dt;
  if (game.weatherTimer <= 0 && !SHOT) {
    game.weatherTimer = rand(70, 130);
    game.weather = WEATHERS[Math.floor(rng() * WEATHERS.length)];
    sfx.setAmbienceRain(game.weather.id === 'rain');
    toast(`${game.weather.icon} Weather turns: ${game.weather.label}. ${game.weather.id === 'rain' ? 'Rain wakes the rare ones.' : game.weather.id === 'wind' ? 'Wind stirs the hunters.' : 'Calm water, steady bites.'}`);
  }
  if (game.mode === 'tournament' && game.state !== 'caught') {
    game.tourney.timeLeft -= dt;
    if (game.tourney.timeLeft <= 0) endTournament();
  }

  for (const sh of game.shadows) {
    sh.x += sh.dir * sh.speed * dt;
    sh.y += Math.sin(game.t * 0.9 + sh.phase) * 7 * dt;
    if (sh.x > 1260) sh.dir = -1;
    if (sh.x < 470) sh.dir = 1;
  }
  game.particles = game.particles.filter(p => (p.t += dt) < p.life);
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'drop' ? 520 : -30) * dt; }
  game.ripples = game.ripples.filter(r => (r.t += dt) < 1.4);
  for (const r of game.ripples) r.r += 46 * dt;

  const st = game.state;
  if (st === 'charging') {
    game.charge += game.chargeDir * dt * 0.85;
    if (game.charge >= 1) { game.charge = 1; game.chargeDir = -1; }
    if (game.charge <= 0) { game.charge = 0; game.chargeDir = 1; }
  } else if (st === 'flying') {
    const b = game.bobber;
    b.t += dt * 1.7;
    const t = Math.min(1, b.t);
    b.x = lerp(b.fromX, b.toX, t);
    b.y = lerp(b.fromY, b.toY, t) - Math.sin(t * Math.PI) * 150;
    if (t >= 1) { b.x = b.toX; b.y = b.toY; bobberLanded(); }
  } else if (st === 'waiting') {
    game.biteTimer -= dt;
    game.nibbleTimer -= dt;
    if (game.nibbleTimer <= 0 && game.biteTimer > 0.7) {
      game.nibbleTimer = rand(0.9, 2.0);
      game.ripples.push({ x: game.bobber.x, y: game.bobber.y, r: 4, t: 0 });
      sfx.playNibble();
    }
    if (game.biteTimer <= 0) {
      game.state = 'bite';
      game.biteWindow = 0.85 + gearPower('rod') * 0.14;
      splash(game.bobber.x, game.bobber.y, 18);
      sfx.playBiteAlarm();
      banner('⚡ BITE! ⚡<small>Strike now!</small>', 0.85);
      refreshHud();
    }
  } else if (st === 'bite') {
    game.biteWindow -= dt;
    if (game.biteWindow <= 0) {
      game.state = 'idle'; game.combo = 0;
      banner('🐟 Too slow…<small>It tasted the bait and left</small>', 1.5);
      persist(); refreshHud();
    }
  } else if (st === 'reeling') {
    updateReel(dt);
  } else if (st === 'escaped') {
    game.stateT -= dt;
    if (game.stateT <= 0) { game.state = 'idle'; refreshHud(); }
  }
  if (Math.floor(game.t * 4) !== Math.floor((game.t - dt) * 4)) refreshHud();
}

function updateReel(dt) {
  const r = game.reel, f = game.fish;
  r.surgeT -= dt;
  if (r.surgeT <= 0) {
    if (r.surge === 'calm') { r.surge = 'warn'; r.surgeT = 0.55; }
    else if (r.surge === 'warn') { r.surge = 'surge'; r.surgeT = rand(0.8, 1.4) * f.fight; splash(game.bobber.x, game.bobber.y, 16); }
    else { r.surge = 'calm'; r.surgeT = rand(1.5, 2.7) / f.fight; }
  }
  const surging = r.surge === 'surge';
  if (game.holding) {
    r.progress += dt * 15 * gearPower('reel') / f.fight * (surging ? 0.35 : 1);
    r.tension += dt * (24 + f.fight * 15) / gearPower('line') * (surging ? 2.1 : 1);
    if (rng() < dt * 9) sfx.playReelClick();
    if (r.tension > 78 && rng() < dt * 3) sfx.playLineStrain();
  } else {
    r.tension -= dt * 36;
    r.progress -= dt * (surging ? 6.5 * f.fight : 1.6);
  }
  r.tension = clamp(r.tension, 0, 105);
  r.progress = clamp(r.progress, -2, 102);
  // the fish is dragged toward the dock as progress grows
  game.bobber.x = lerp(game.bobber.toX, VIEW.anglerX + 150, r.progress / 100);
  game.bobber.y = VIEW.waterY + 44 + Math.sin(game.t * 7) * 5;
  if (rng() < dt * (surging ? 22 : 7)) splash(game.bobber.x, game.bobber.y, 3);
  if (r.tension >= 100) fishEscaped('snap');
  else if (r.progress >= 100) landFish();
  else if (r.progress <= 0) fishEscaped('free');
}

function endTournament() {
  const bonus = Math.round(game.tourney.score / 8);
  save.coins += bonus;
  save.stats.bestTourney = Math.max(save.stats.bestTourney || 0, game.tourney.score);
  banner(`🏆 TOURNAMENT OVER!<small>Score ${game.tourney.score} · ${game.tourney.caught} fish · bonus 🪙 ${bonus}</small>`, 3.2);
  game.mode = 'free';
  if (['waiting', 'bite', 'reeling', 'charging', 'flying'].includes(game.state)) game.state = 'idle';
  persist(); refreshHud();
}

// ----------------------------------------------------------------- draw ---
function drawAimMarker() {
  if (game.state !== 'idle' && game.state !== 'charging') return;
  const y = VIEW.waterY + 34 + (game.aimX - 470) * 0.16;
  const zone = depthZoneFor(game.aimX);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,217,138,0.9)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.ellipse(game.aimX, y, 46, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(10,24,40,0.78)';
  const label = zone === 'deep' ? 'DEEP · rare fish' : zone === 'mid' ? 'MID WATER' : 'SHALLOWS · easy fish';
  ctx.font = '700 14px Trebuchet MS, sans-serif';
  const w = ctx.measureText(label).width + 22;
  ctx.beginPath(); ctx.roundRect(game.aimX - w / 2, y - 44, w, 24, 12); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.textAlign = 'center';
  ctx.fillText(label, game.aimX, y - 27);
  ctx.restore();
}

function drawLineAndBobber(rodTip) {
  const st = game.state;
  if (['idle', 'charging'].includes(st)) {
    // lure dangling from the rod tip, swaying
    const lx = rodTip.x + Math.sin(game.t * 1.8) * 7, ly = rodTip.y + 58;
    ctx.strokeStyle = 'rgba(240,246,250,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(rodTip.x, rodTip.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = '#e84f3f';
    ctx.beginPath(); ctx.arc(lx, ly + 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(lx, ly + 1, 6, Math.PI, Math.PI * 2); ctx.fill();
    return;
  }
  if (st === 'caught' || st === 'escaped') return;
  const b = game.bobber;
  const sag = st === 'reeling' ? 4 : 42;
  ctx.strokeStyle = game.reel.tension > 80 && st === 'reeling' ? 'rgba(255,120,100,0.95)' : 'rgba(240,246,250,0.9)';
  ctx.lineWidth = st === 'reeling' ? 2.2 : 1.7;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo((rodTip.x + b.x) / 2, Math.max(rodTip.y, b.y) + sag, b.x, b.y);
  ctx.stroke();
  if (st === 'reeling' && game.fish) {
    const f = game.fish;
    const size = clamp(70 + f.kg * 7, 78, 240);
    const wag = Math.sin(game.t * (game.reel.surge === 'surge' ? 17 : 10));
    drawFish(ctx, f.species, b.x - 26, b.y + 16, size,
      { flip: true, wag, angle: Math.sin(game.t * 5) * 0.16 - 0.08, glow: f.species.rarity === 'legendary' });
  } else {
    const dip = st === 'bite' ? 9 : st === 'waiting' ? Math.sin(game.t * 3.2) * 2.4 : 0;
    ctx.fillStyle = '#e84f3f';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(b.x, b.y + dip - 3, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#26313a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, b.y + dip - 8); ctx.lineTo(b.x, b.y + dip - 17); ctx.stroke();
  }
}

function drawMeters() {
  const cx = VIEW.w / 2;
  if (game.state === 'charging') {
    const w = 460, x = cx - w / 2, y = VIEW.h - 168;
    ctx.fillStyle = 'rgba(10,24,40,0.82)';
    ctx.beginPath(); ctx.roundRect(x - 14, y - 34, w + 28, 66, 16); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.font = '800 16px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CAST POWER — release in the green', cx, y - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 18, 9); ctx.fill();
    const need = neededPower();
    ctx.fillStyle = '#7fd08c';
    ctx.beginPath(); ctx.roundRect(x + (need - 0.07) * w, y, 0.14 * w, 18, 9); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#5aa9e6'); grad.addColorStop(0.6, '#f2b544'); grad.addColorStop(1, '#e84f3f');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(x, y, game.charge * w, 18, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + game.charge * w - 2, y - 4, 4, 26);
  }
  if (game.state === 'reeling' && game.fish) {
    const w = 520, x = cx - w / 2, y = VIEW.h - 158;
    const r = game.reel;
    ctx.fillStyle = 'rgba(10,24,40,0.85)';
    ctx.beginPath(); ctx.roundRect(x - 16, y - 40, w + 32, 104, 18); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '900 19px Trebuchet MS, sans-serif';
    ctx.fillStyle = r.surge === 'surge' ? '#ff8a70' : r.surge === 'warn' ? '#ffd98a' : '#eaf4f8';
    ctx.fillText(r.surge === 'surge' ? '🌊 SURGE! RELEASE!' : r.surge === 'warn' ? '⚠️ It is about to surge…' : '🎣 Steady… hold to reel', cx, y - 14);
    // catch progress
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 17, 9); ctx.fill();
    const pg = ctx.createLinearGradient(x, 0, x + w, 0);
    pg.addColorStop(0, '#5aa9e6'); pg.addColorStop(1, '#7fd08c');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.roundRect(x, y, clamp(r.progress, 0, 100) / 100 * w, 17, 9); ctx.fill();
    ctx.fillStyle = '#dff2f2'; ctx.font = '700 13px Trebuchet MS, sans-serif';
    ctx.fillText(`CATCH ${Math.round(clamp(r.progress, 0, 100))}%`, cx, y + 13);
    // tension
    const ty = y + 28;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, ty, w, 17, 9); ctx.fill();
    ctx.fillStyle = '#7fd08c';
    ctx.beginPath(); ctx.roundRect(x, ty, w * 0.55, 17, 9); ctx.fill();
    ctx.fillStyle = '#f2b544';
    ctx.fillRect(x + w * 0.55, ty, w * 0.25, 17);
    ctx.fillStyle = '#e84f3f';
    ctx.beginPath(); ctx.roundRect(x + w * 0.8, ty, w * 0.2, 17, 9); ctx.fill();
    ctx.fillStyle = '#fff';
    const tx = x + clamp(r.tension, 0, 100) / 100 * w;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 7); ctx.lineTo(tx - 8, ty - 18); ctx.lineTo(tx + 8, ty - 18);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(tx - 2, ty - 4, 4, 25);
    ctx.fillStyle = '#dff2f2';
    ctx.fillText('LINE TENSION', cx, ty + 13);
  }
}

function draw() {
  const loc = spot(), ph = phase();
  const { sunX } = drawSky(ctx, loc, ph, game.t, game.weather);
  drawHills(ctx, loc, ph);
  drawWater(ctx, loc, ph, game.t, game.weather, sunX);
  // fish shadows under the surface
  for (const sh of game.shadows) {
    drawFish(ctx, sh.species, sh.x, sh.y, sh.size,
      { flip: sh.dir < 0, wag: Math.sin(game.t * 3.4 + sh.phase), silhouette: true, alpha: 0.5 });
  }
  // the hooked / approaching fish shadow near the bobber
  if ((game.state === 'waiting' || game.state === 'bite') && game.fish) {
    const f = game.fish;
    const approach = game.state === 'bite' ? 0 : clamp(1 - game.biteTimer / 4, 0, 1);
    const fx = game.bobber.x - 120 + approach * 96 + Math.sin(game.t * 2.2) * 12;
    drawFish(ctx, f.species, fx, game.bobber.y + 34, clamp(64 + f.kg * 6, 70, 210),
      { wag: Math.sin(game.t * 6), silhouette: true, alpha: 0.72 });
  }
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(230,245,250,${0.55 * (1 - r.t / 1.4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const pose = {
    lean: game.state === 'reeling' ? -0.7 : game.state === 'charging' ? 0.35 : 0.1,
    crouch: game.state === 'reeling' ? 0.7 : 0,
    armAngle: game.state === 'charging' ? -1.15 + game.charge * 0.5
      : game.state === 'reeling' ? -0.95 : game.state === 'bite' ? -1.25 : -0.72,
    rodBend: game.state === 'reeling' ? clamp(game.reel.tension / 130, 0.15, 0.85)
      : game.state === 'charging' ? game.charge * 0.3 : 0.06,
  };
  drawDockAndAngler(ctx, loc, ph, game.t, pose);
  game.rodTip = lastRodTip(pose);
  drawAimMarker();
  drawLineAndBobber(game.rodTip);
  for (const p of game.particles) {
    const a = 1 - p.t / p.life;
    ctx.fillStyle = p.kind === 'spark' ? hexA(p.color, a) : `rgba(220,242,250,${a * 0.9})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'spark' ? 3 : 2.6, 0, Math.PI * 2); ctx.fill();
  }
  drawMeters();
  // soft vignette
  const vg = ctx.createRadialGradient(640, 340, 420, 640, 360, 860);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,12,24,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
// drawDockAndAngler draws the angler; recompute the rod tip with the same maths
// so the line starts exactly at the rod end.
function lastRodTip(pose) {
  const groundY = VIEW.waterY + 6;
  const hipY = groundY - 62 + (pose.crouch || 0) * 10;
  const shoulderX = VIEW.anglerX + (pose.lean || 0) * 16;
  const shoulderY = hipY - 52;
  const gripX = shoulderX + 34, gripY = shoulderY + 26;
  const rodLen = 252, bend = pose.rodBend || 0;
  return {
    x: gripX + Math.cos(pose.armAngle) * rodLen - bend * 66,
    y: gripY + Math.sin(pose.armAngle) * rodLen + bend * 88,
  };
}

// ---------------------------------------------------------------- input ---
function canvasX(event) {
  const rect = canvas.getBoundingClientRect();
  return (event.clientX - rect.left) / rect.width * VIEW.w;
}
canvas.addEventListener('pointermove', e => {
  if (game.state === 'idle' || game.state === 'charging') {
    game.aimX = clamp(canvasX(e), 480, 1210);
  }
});
canvas.addEventListener('pointerdown', e => { e.preventDefault(); pressAction(); });
window.addEventListener('pointerup', () => releaseAction());
$('btn-cast').addEventListener('pointerdown', e => { e.preventDefault(); pressAction(); });
$('btn-cast').addEventListener('pointerup', () => releaseAction());
$('catchok').addEventListener('click', () => {
  $('catchcard').className = '';
  game.state = 'idle';
  sparkle(VIEW.anglerX + 120, VIEW.waterY - 40, 18);
  sfx.playUiClick();
  refreshHud();
});
document.querySelectorAll('[data-panel]').forEach(b => {
  b.addEventListener('click', () => { sfx.playUiClick(); PANELS[b.dataset.panel](gameApi); });
});
$('btn-pause').addEventListener('click', () => setPaused(!game.paused));
$('btn-sound').addEventListener('click', () => changeSetting('sound'));

window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); pressAction(); }
  else if (e.key === 'ArrowLeft') game.aimX = clamp(game.aimX - 46, 480, 1210);
  else if (e.key === 'ArrowRight') game.aimX = clamp(game.aimX + 46, 480, 1210);
  else if (e.key >= '1' && e.key <= '4') {
    const loc = LOCATIONS[Number(e.key) - 1];
    if (save.unlocked.includes(loc.id)) travelTo(loc.id);
    else toast(`🔒 ${loc.name} needs Lv ${loc.unlockLevel} + 🪙 ${loc.unlockCoins} (see Spots)`);
  }
  else if (e.key.toLowerCase() === 'b') cycleBait();
  else if (e.key.toLowerCase() === 'j') showJournal(gameApi);
  else if (e.key.toLowerCase() === 'm') changeSetting('sound');
  else if (e.key.toLowerCase() === 'p' || e.key === 'Escape') setPaused(!game.paused);
});
window.addEventListener('keyup', e => { if (e.code === 'Space') releaseAction(); });

function cycleBait() {
  const idx = BAITS.findIndex(b => b.id === save.baitSel);
  for (let i = 1; i <= BAITS.length; i++) {
    const next = BAITS[(idx + i) % BAITS.length];
    if ((save.bait[next.id] || 0) > 0) {
      save.baitSel = next.id;
      toast(`🪱 Bait: ${next.name} ×${save.bait[next.id]}`);
      break;
    }
  }
  persist(); refreshHud();
}
function setPaused(value) {
  game.paused = value;
  if (value) showPause(gameApi); else closePanel();
  refreshHud();
}
function changeSetting(kind) {
  if (kind === 'sound') {
    save.settings.sound = !save.settings.sound;
    sfx.setMuted(!save.settings.sound);
    $('btn-sound').textContent = save.settings.sound ? '🔊' : '🔇';
    if (save.settings.sound) sfx.playUiClick();
  } else if (kind === 'quality') {
    save.settings.quality = save.settings.quality === 'high' ? 'low' : 'high';
    toast(`Quality: ${save.settings.quality}`);
  } else if (kind === 'reset') {
    save = freshSave();
    game.save = save;
    game.state = 'idle'; game.mode = 'free'; game.combo = 0;
    spawnShadows();
    toast('Save reset. Fresh dock, fresh legend.');
  }
  persist(); refreshHud();
}
function travelTo(id) {
  if (game.state !== 'idle') { toast('Finish this cast first!'); return; }
  save.location = id;
  spawnShadows();
  banner(`📍 ${spot().name}<small>${spot().blurb}</small>`, 2.0);
  sfx.playSplash(false);
  persist(); refreshHud();
}

// ------------------------------------------------------------- game API ---
const gameApi = {
  get save() { return save; },
  get mode() { return game.mode; },
  questProgress,
  onPanelClosed() { refreshHud(); },
  travelTo,
  unlockLocation(id) {
    const loc = locationById(id);
    if (save.level < loc.unlockLevel || save.coins < loc.unlockCoins) return;
    save.coins -= loc.unlockCoins;
    save.unlocked.push(id);
    sfx.playCoin();
    toast(`🗺️ Unlocked ${loc.name}!`);
    travelTo(id);
  },
  buyGear(id) {
    const g = GEAR.find(x => x.id === id);
    const next = g.tiers[save.gear[id] + 1];
    if (!next || save.coins < next.cost) return;
    save.coins -= next.cost;
    save.gear[id] += 1;
    sfx.playCoin();
    toast(`${g.icon} ${next.name} equipped!`);
    persist(); refreshHud();
  },
  buyBait(id) {
    const b = BAITS.find(x => x.id === id);
    if (save.coins < b.cost * 5) return;
    save.coins -= b.cost * 5;
    save.bait[id] = (save.bait[id] || 0) + 5;
    sfx.playCoin();
    persist(); refreshHud();
  },
  selectBait(id) { save.baitSel = id; persist(); refreshHud(); },
  setMode(mode) {
    if (mode === 'tournament') {
      game.mode = 'tournament';
      game.tourney = { timeLeft: 90, score: 0, caught: 0 };
      banner('⏱️ TOURNAMENT!<small>90 seconds — land everything that bites</small>', 2.2);
    } else {
      game.mode = 'free';
      banner('🎣 Free Fish<small>No clock. Just you and the water.</small>', 1.8);
    }
    refreshHud();
  },
  setPaused,
  changeSetting,
};

// ------------------------------------------------------- screenshot staging
function stageShot(name) {
  // A believable mid-game save so HUD, journal and shop tell the full story.
  save.coins = 1240; save.level = 7; save.xp = 210;
  save.gear = { rod: 2, reel: 2, line: 2, lure: 1 };
  save.bait = { crumb: 9, worm: 7, shrimp: 5, royal: 2 };
  save.unlocked = ['dock', 'river', 'reef', 'lagoon'];
  save.stats = { caught: 86, earned: 5210, bestKg: 24.6, bestCombo: 7, legendary: 0,
    perfect: 19, casts: 131, snapped: 6, escaped: 11, bestTourney: 1480, totalKg: 214 };
  const caughtIds = ['minnow','perch','mullet','catfish','trout','bass','snapper','mackerel',
    'eel','koi','pike','grouper','ray','wrasse','salmon','puffer','bream','sardine'];
  for (const id of caughtIds) {
    const sp = speciesById(id);
    save.journal[id] = { count: 2 + Math.floor(rng() * 9),
      bestKg: sp.kg[1] * rand(0.45, 0.92), bestCm: sp.cm[1] * rand(0.5, 0.95) };
  }
  save.questsDone = ['q_catch5', 'q_rare2', 'q_heavy', 'q_perfect3', 'q_species8'];
  save.achievements = ['a_first', 'a_25', 'a_rich', 'a_combo', 'a_book'];
  game.combo = 4;

  if (name === 'cover') {
    save.location = 'dock'; save.baitSel = 'shrimp';
    game.hour = 18.35; game.weather = WEATHERS[0];
    game.state = 'waiting';
    game.bobber = { x: 905, y: VIEW.waterY + 102, toX: 905, toY: VIEW.waterY + 102, t: 1 };
    game.fish = rollFish(speciesById('koi'));
    game.biteTimer = 2.6;
  } else if (name === 'reel') {
    save.location = 'reef'; save.baitSel = 'royal';
    game.hour = 9.4; game.weather = WEATHERS[1];
    game.state = 'reeling';
    game.fish = rollFish(speciesById('tuna'));
    game.fish.kg = 18.4;
    game.reel = { progress: 34, tension: 58, surge: 'warn', surgeT: 9, perfect: true };
    game.bobber = { x: 700, y: VIEW.waterY + 48, toX: 1010, toY: VIEW.waterY + 120, t: 1 };
    game.holding = true;
  } else if (name === 'journal') {
    save.location = 'river'; save.baitSel = 'worm';
    game.hour = 7.2; game.weather = WEATHERS[0];
    game.state = 'idle'; game.aimX = 860;
    setTimeout(() => showJournal(gameApi), 60);
  } else if (name === 'night') {
    save.location = 'lagoon'; save.baitSel = 'royal';
    game.hour = 22.6; game.weather = WEATHERS[2]; save.xp = 40;
    game.state = 'idle'; game.aimX = 940;
    game.fish = rollFish(speciesById('leviathan'));
    game.fish.kg = 64.2; game.fish.cm = 312; game.fish.price = 1680; game.fish.xp = 340; game.fish.trophy = true;
    game.reel.perfect = true;
    setTimeout(() => landFish(), 80);
  }
  spawnShadows();
  refreshHud();
}

// ----------------------------------------------------------------- boot ---
sfx.setMuted(!save.settings.sound);
$('btn-sound').textContent = save.settings.sound ? '🔊' : '🔇';
spawnShadows();
if (SHOT) stageShot(SHOT);
refreshHud();
if (!SHOT) {
  setTimeout(() => toast('🎣 Move the mouse to aim at a shadow, then HOLD Space / click to cast. Release in the green!', 5), 600);
}

let last = performance.now();
let frames = 0;
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(SHOT ? dt * 0.35 : dt);
  draw();
  frames += 1;
  if (SHOT && frames === 26) window.__shotReady = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
