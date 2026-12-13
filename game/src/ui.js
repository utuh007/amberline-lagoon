// DOM panels: spots, shop, journal, modes, help and pause.
// Panels are rebuilt from live state each time they open, so prices,
// journal records and quest progress are always current.

import { SPECIES, LOCATIONS, GEAR, BAITS, QUESTS, ACHIEVEMENTS, RARITIES, levelTitle } from './data.js';
import { drawFishPortrait } from './fish-art.js';

const panel = () => document.getElementById('panel');

export function closePanel() { panel().className = ''; panel().innerHTML = ''; }
export function panelOpen() { return panel().classList.contains('open'); }

function openPanel(html) {
  const el = panel();
  el.innerHTML = html;
  el.className = 'open';
  return el;
}

function header(title, sub) {
  return `<div style="display:flex;justify-content:space-between;align-items:start">
    <div><h2>${title}</h2><p>${sub}</p></div>
    <button data-close="1" aria-label="Close panel">✕</button></div>`;
}

export function showSpots(game) {
  const s = game.save;
  const cards = LOCATIONS.map(loc => {
    const unlocked = s.unlocked.includes(loc.id);
    const here = s.location === loc.id;
    const canUnlock = s.level >= loc.unlockLevel && s.coins >= loc.unlockCoins;
    const speciesHere = SPECIES.filter(sp => sp.spots.includes(loc.id)).length;
    const action = here ? '<button disabled>📍 You are here</button>'
      : unlocked ? `<button data-travel="${loc.id}">Travel →</button>`
      : `<button data-unlock="${loc.id}" ${canUnlock ? '' : 'disabled'}>Unlock 🪙 ${loc.unlockCoins} · Lv ${loc.unlockLevel}</button>`;
    return `<div class="card"><div class="head"><span class="name">${loc.name}</span>${action}</div>
      <div class="desc">${loc.blurb}<br><b>${speciesHere} species</b> live here.</div></div>`;
  }).join('');
  const el = openPanel(header('🗺️ Fishing Spots', 'Each spot has its own species, light and mood. Rare fish favour their home water. Time and weather matter too — watch the clock.') + cards);
  wireCommon(el, game);
  el.querySelectorAll('[data-travel]').forEach(b => b.onclick = () => { game.travelTo(b.dataset.travel); showSpots(game); });
  el.querySelectorAll('[data-unlock]').forEach(b => b.onclick = () => { game.unlockLocation(b.dataset.unlock); showSpots(game); });
}

export function showShop(game) {
  const s = game.save;
  const gearCards = GEAR.map(g => {
    const tier = s.gear[g.id];
    const cur = g.tiers[tier];
    const next = g.tiers[tier + 1];
    const pips = '●'.repeat(tier + 1) + '○'.repeat(g.tiers.length - tier - 1);
    const action = next
      ? `<button data-gear="${g.id}" ${s.coins >= next.cost ? '' : 'disabled'}>Upgrade 🪙 ${next.cost}</button>`
      : '<button disabled>MAX ⭐</button>';
    return `<div class="card"><div class="head"><span class="name">${g.icon} ${g.name}: ${cur.name}</span>${action}</div>
      <div class="pips">${pips}</div>
      <div class="desc">${cur.desc}${next ? `<br>Next: <b>${next.name}</b> — ${next.desc}` : ''}</div></div>`;
  }).join('');
  const baitCards = BAITS.map(b => {
    const count = s.bait[b.id] || 0;
    const selected = s.baitSel === b.id;
    return `<div class="card"><div class="head"><span class="name">🪱 ${b.name} ×${count}</span>
      <span class="row"><button data-baitbuy="${b.id}" ${s.coins >= b.cost * 5 ? '' : 'disabled'}>Buy 5 · 🪙 ${b.cost * 5}</button>
      <button data-baituse="${b.id}" ${selected || count === 0 ? 'disabled' : ''}>${selected ? 'In use ✓' : 'Use'}</button></span></div>
      <div class="desc">${b.desc} Rare-fish luck ×${b.luck}.</div></div>`;
  }).join('');
  const el = openPanel(
    header('🛒 Tackle Shop', `You have <b>🪙 ${s.coins}</b>. Gear changes the fight: rods hook faster, reels retrieve quicker, line widens the safe tension zone, lures and bait draw rarer fish.`)
    + '<h3>Gear</h3>' + gearCards + '<h3>Bait (one per cast)</h3>' + baitCards);
  wireCommon(el, game);
  el.querySelectorAll('[data-gear]').forEach(b => b.onclick = () => { game.buyGear(b.dataset.gear); showShop(game); });
  el.querySelectorAll('[data-baitbuy]').forEach(b => b.onclick = () => { game.buyBait(b.dataset.baitbuy); showShop(game); });
  el.querySelectorAll('[data-baituse]').forEach(b => b.onclick = () => { game.selectBait(b.dataset.baituse); showShop(game); });
}

export function showJournal(game) {
  const s = game.save;
  const known = Object.keys(s.journal).length;
  const cells = SPECIES.map(sp => {
    const rec = s.journal[sp.id];
    const r = RARITIES[sp.rarity];
    const meta = rec
      ? `×${rec.count} caught<br>Best ${rec.bestKg.toFixed(2)} kg · ${Math.round(rec.bestCm)} cm<br>${sp.spots.join(' · ')} · ${sp.time} · ${sp.weather}`
      : `???<br>Lives in ${sp.spots.join(' · ')}<br>Bites at ${sp.time}, ${sp.weather} weather`;
    return `<div class="fishcell"><canvas width="220" height="104" data-fish="${sp.id}"></canvas>
      <div class="fname" style="color:${r.color}">${rec ? sp.name : 'Unknown fish'}</div>
      <div class="fmeta"><b style="color:${r.color}">${r.label}</b><br>${meta}</div></div>`;
  }).join('');
  const ach = ACHIEVEMENTS.map(a => {
    const got = s.achievements.includes(a.id);
    return `<span class="pill" style="margin:2px;${got ? '' : 'opacity:.45'}">${got ? '🏅' : '🔒'} ${a.name}</span>`;
  }).join('');
  const el = openPanel(
    header('📖 Catch Journal', `<b>${known} / ${SPECIES.length} species</b> recorded · ${s.stats.caught} fish landed · best ${s.stats.bestKg.toFixed(2)} kg · 🪙 ${s.stats.earned} earned all-time.`)
    + `<div class="grid">${cells}</div><h3>Achievements</h3><div>${ach}</div>`);
  wireCommon(el, game);
  el.querySelectorAll('canvas[data-fish]').forEach(cv => {
    const sp = SPECIES.find(x => x.id === cv.dataset.fish);
    const c = cv.getContext('2d');
    drawFishPortrait(c, sp, 110, 52, 150, Boolean(s.journal[sp.id]));
  });
}

export function showModes(game) {
  const s = game.save;
  const questCards = QUESTS.map(q => {
    const done = s.questsDone.includes(q.id);
    const prog = Math.min(q.goal, game.questProgress(q));
    const pct = Math.round((prog / q.goal) * 100);
    return `<div class="card"><div class="head"><span class="name">${done ? '✅' : '🎯'} ${q.name}</span>
      <span><b>🪙 ${q.reward}</b></span></div>
      <div class="desc">${q.desc} — ${prog} / ${q.goal}</div>
      <div class="bar"><div style="width:${pct}%"></div></div></div>`;
  }).join('');
  const el = openPanel(
    header('🏆 Modes & Quests', `Level ${s.level} ${levelTitle(s.level)}. Quests pay out automatically the moment you finish them.`)
    + `<div class="card"><div class="head"><span class="name">🎣 Free Fish</span>
       <button data-mode="free" ${game.mode === 'free' ? 'disabled' : ''}>${game.mode === 'free' ? 'Playing ✓' : 'Play'}</button></div>
       <div class="desc">No clock. Follow the light, chase the journal, land the legend.</div></div>
       <div class="card"><div class="head"><span class="name">⏱️ Timed Tournament</span>
       <button data-mode="tournament">Start 90s</button></div>
       <div class="desc">90 seconds, faster bites. Score = fish value + weight. Best: <b>${s.stats.bestTourney || 0}</b>. Bonus coins at the whistle.</div></div>`
    + '<h3>Quests</h3>' + questCards);
  wireCommon(el, game);
  el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { game.setMode(b.dataset.mode); closePanel(); });
}

export function showHelp(game) {
  const el = openPanel(
    header('❓ How to Play', 'Read the water: shadows show where fish cruise, the clock and weather decide who bites, and every species fights with its own rhythm.')
    + `<div class="card"><div class="name">1 · Aim & cast</div><div class="desc">
       Move the mouse to aim at a shadow. <b>Hold</b> <kbd>Space</kbd> / click / the CAST button to charge,
       release in the <b style="color:#7fd08c">green zone</b> to land on your mark. Deeper water holds rarer fish.</div></div>
       <div class="card"><div class="name">2 · Watch the bobber</div><div class="desc">
       Small dips are nibbles — ignore them. When it plunges and <b>BITE!</b> flashes, strike instantly
       (<kbd>Space</kbd> / click). A strike in the first blink is a <b>perfect hook</b>: bonus coins and a head start.</div></div>
       <div class="card"><div class="name">3 · Reel with feel</div><div class="desc">
       <b>Hold</b> to reel, <b>release</b> to ease tension. Keep the needle out of the red.
       When the fish shakes and <b>SURGE!</b> warns, let go — reeling through a surge snaps the line.
       Fill the catch bar before the fish shakes free.</div></div>
       <div class="card"><div class="name">Keys</div><div class="desc">
       <kbd>Space</kbd> cast / strike / reel · <kbd>←</kbd><kbd>→</kbd> aim · <kbd>1–4</kbd> travel ·
       <kbd>B</kbd> cycle bait · <kbd>J</kbd> journal · <kbd>P</kbd>/<kbd>Esc</kbd> pause · <kbd>M</kbd> mute</div></div>
       <div class="card"><div class="name">Settings</div><div class="desc">
       <button data-setting="sound">Sound: ${game.save.settings.sound ? 'ON 🔊' : 'OFF 🔇'}</button>
       <button data-setting="quality">Quality: ${game.save.settings.quality}</button>
       <button data-setting="reset">Reset save</button></div></div>`);
  wireCommon(el, game);
  el.querySelectorAll('[data-setting]').forEach(b => b.onclick = () => { game.changeSetting(b.dataset.setting); showHelp(game); });
}

export function showPause(game) {
  const el = openPanel(
    header('⏸️ Paused', 'The lagoon waits. Your progress is saved on this device automatically.')
    + `<div class="card"><div class="desc">
       <button data-resume="1" class="primary" style="font-size:16px;padding:10px 26px">▶ Resume</button>
       <button data-setting="sound">Sound: ${game.save.settings.sound ? 'ON 🔊' : 'OFF 🔇'}</button>
       <button data-setting="reset">Reset save</button></div></div>`);
  wireCommon(el, game);
  el.querySelector('[data-resume]').onclick = () => game.setPaused(false);
  el.querySelectorAll('[data-setting]').forEach(b => b.onclick = () => { game.changeSetting(b.dataset.setting); showPause(game); });
}

function wireCommon(el, game) {
  el.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { closePanel(); game.onPanelClosed(); });
}

export const PANELS = { spots: showSpots, shop: showShop, journal: showJournal, modes: showModes, help: showHelp };
