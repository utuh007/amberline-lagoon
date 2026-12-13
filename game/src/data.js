// Amberline Lagoon data: every species, spot, gear item, quest and title in the game.
// All names are original. Rarity drives price, fight strength and how the fish is drawn.

export const RARITIES = {
  common:    { label: 'Common',    color: '#b8c7cc', weight: 100, priceMul: 1,   fight: 0.75 },
  uncommon:  { label: 'Uncommon',  color: '#7fd08c', weight: 46,  priceMul: 1.8, fight: 0.95 },
  rare:      { label: 'Rare',      color: '#5aa9e6', weight: 18,  priceMul: 3.4, fight: 1.2 },
  epic:      { label: 'Epic',      color: '#b07fe8', weight: 6,   priceMul: 6.5, fight: 1.45 },
  legendary: { label: 'Legendary', color: '#f2b544', weight: 1.6, priceMul: 14,  fight: 1.75 },
};

// spots: which locations the species lives in. time/weather: when it bites best.
// shape: body plan used by fish-art.js. colors: [back, belly, fin, stripe].
export const SPECIES = [
  { id:'minnow',    name:'Pale Minnow',      rarity:'common',    spots:['dock','river'],        time:'day',   weather:'clear', kg:[0.05,0.3],  cm:[8,16],   price:4,   xp:4,  shape:'slim',  colors:['#9fb6bd','#e8f0ee','#7d99a3','#c7d6d2'], note:'Darts in silver ribbons under the dock.' },
  { id:'perch',     name:'Brass Perch',      rarity:'common',    spots:['dock','river'],        time:'dawn',  weather:'clear', kg:[0.2,0.9],   cm:[16,32],  price:9,   xp:7,  shape:'deep',  colors:['#b98a3c','#f2ddae','#8a6428','#6e4f1e'], note:'Stripes like old dock planks.' },
  { id:'mullet',    name:'Harbour Mullet',   rarity:'common',    spots:['dock','reef'],         time:'day',   weather:'wind',  kg:[0.4,1.6],   cm:[24,46],  price:12,  xp:9,  shape:'slim',  colors:['#6d8a96','#dfe9e6','#4d6a76','#a9c0c4'], note:'Leaps clear of the water for no reason anyone knows.' },
  { id:'catfish',   name:'Mudwhisker',       rarity:'common',    spots:['river','dock'],        time:'night', weather:'rain',  kg:[0.8,4.5],   cm:[30,72],  price:16,  xp:12, shape:'cat',   colors:['#5a5a52','#b9b4a0','#3f4038','#8a8570'], note:'Tastes the river with its whiskers first.' },
  { id:'trout',     name:'Cinder Trout',     rarity:'uncommon',  spots:['river'],               time:'dawn',  weather:'clear', kg:[0.3,1.8],   cm:[22,48],  price:22,  xp:16, shape:'slim',  colors:['#7a5a44','#f0d9b8','#c96f3f','#e08a4f'], note:'Freckled like sparks off a campfire.' },
  { id:'bass',      name:'Reed Bass',        rarity:'uncommon',  spots:['river','dock'],        time:'dusk',  weather:'clear', kg:[0.5,3.2],   cm:[28,58],  price:26,  xp:18, shape:'deep',  colors:['#4f7050','#d8e6c0','#38543c','#2e4632'], note:'Ambushes from the reed shadow.' },
  { id:'snapper',   name:'Coral Snapper',    rarity:'uncommon',  spots:['reef'],                time:'day',   weather:'clear', kg:[0.6,3.8],   cm:[30,64],  price:30,  xp:20, shape:'deep',  colors:['#c4553f','#f6cfae','#9c3d2c','#e88a68'], note:'Blushes deeper the longer the fight.' },
  { id:'mackerel',  name:'Swift Mackerel',   rarity:'uncommon',  spots:['reef','dock'],         time:'dawn',  weather:'wind',  kg:[0.4,2.2],   cm:[28,54],  price:24,  xp:17, shape:'torpedo',colors:['#3f6d8a','#dceef2','#2c5068','#7fb2c9'], note:'A thrown knife with fins.' },
  { id:'eel',       name:'Lantern Eel',      rarity:'rare',      spots:['lagoon','river'],      time:'night', weather:'rain',  kg:[0.5,2.8],   cm:[48,110], price:58,  xp:34, shape:'eel',   colors:['#2e4a5a','#9fd8c9','#1e3442','#f2d06b'], note:'Its tail glows amber in the dark water.' },
  { id:'koi',       name:'Ember Koi',        rarity:'rare',      spots:['lagoon'],              time:'dusk',  weather:'clear', kg:[0.8,5.0],   cm:[34,78],  price:74,  xp:40, shape:'deep',  colors:['#e8e2d4','#fff6e6','#d95f33','#d95f33'], note:'Old lagoon families swear it brings luck.' },
  { id:'pike',      name:'Gale Pike',        rarity:'rare',      spots:['river'],               time:'day',   weather:'wind',  kg:[1.2,7.5],   cm:[52,118], price:82,  xp:44, shape:'torpedo',colors:['#5a7050','#e2e8c8','#40543a','#c9d69a'], note:'Strikes faster than the ripple it makes.' },
  { id:'grouper',   name:'Boulder Grouper',   rarity:'rare',      spots:['reef'],                time:'day',   weather:'rain',  kg:[2.0,14],    cm:[46,104], price:96,  xp:48, shape:'deep',  colors:['#7a5a6e','#d9c4cf','#5a4052','#a8879c'], note:'Pulls for the rocks and means it.' },
  { id:'ray',       name:'Velvet Ray',       rarity:'epic',      spots:['lagoon','reef'],       time:'night', weather:'clear', kg:[3.0,18],    cm:[70,160], price:190, xp:85, shape:'ray',   colors:['#4a4468','#b8b0d9','#342e4e','#8f86c2'], note:'Flies slowly under the moonlit surface.' },
  { id:'tuna',      name:'Comet Tuna',       rarity:'epic',      spots:['reef'],                time:'dawn',  weather:'wind',  kg:[4.0,26],    cm:[70,168], price:240, xp:95, shape:'torpedo',colors:['#2c4a7a','#d6e6f2','#1e3458','#f2b544'], note:'The reel sings before you see it.' },
  { id:'sturgeon',  name:'Iron Sturgeon',    rarity:'epic',      spots:['river','lagoon'],      time:'night', weather:'rain',  kg:[5.0,32],    cm:[90,210], price:280, xp:105,shape:'cat',   colors:['#4e5257','#c9ccd1','#363a3f','#8f959c'], note:'Armoured, ancient, unimpressed.' },
  { id:'marlin',    name:'Saffron Marlin',   rarity:'legendary', spots:['reef'],                time:'dusk',  weather:'wind',  kg:[18,85],     cm:[170,320],price:900, xp:260,shape:'bill',  colors:['#8a5a2c','#f6e3bc','#6e451e','#f2b544'], note:'A spear of late sunlight. Few lines survive it.' },
  { id:'leviathan', name:'Amber Leviathan',  rarity:'legendary', spots:['lagoon'],              time:'night', weather:'rain',  kg:[25,120],    cm:[200,380],price:1400,xp:340,shape:'eel',   colors:['#6e451e','#f2d9a0','#4e3012','#ffb544'], note:'The lagoon itself, deciding to bite.' },
  { id:'sardine',   name:'Glass Sardine',    rarity:'common',    spots:['reef','dock'],         time:'dawn',  weather:'clear', kg:[0.04,0.2],  cm:[7,14],   price:3,   xp:3,  shape:'slim',  colors:['#a9c4cc','#f2f7f5','#7d99a3','#d6e6e2'], note:'You can almost read through it.' },
  { id:'bream',     name:'Willow Bream',     rarity:'common',    spots:['river','lagoon'],      time:'day',   weather:'rain',  kg:[0.3,1.4],   cm:[20,42],  price:11,  xp:8,  shape:'deep',  colors:['#8a9a6e','#eef0d4','#68764e','#b9c48f'], note:'Shy, round, and fond of willow shade.' },
  { id:'wrasse',    name:'Paintbox Wrasse',  rarity:'uncommon',  spots:['reef','lagoon'],       time:'day',   weather:'clear', kg:[0.2,1.1],   cm:[16,36],  price:34,  xp:22, shape:'deep',  colors:['#2c7a8a','#f2d06b','#1e5a68','#e86a8a'], note:'Wears every colour the reef owns.' },
  { id:'barracuda', name:'Needle Barracuda', rarity:'rare',      spots:['reef','dock'],         time:'dusk',  weather:'clear', kg:[1.0,9.0],   cm:[60,150], price:110, xp:52, shape:'torpedo',colors:['#5a6e7a','#e6ecec','#40525c','#c94f3f'], note:'Grins with a mouthful of sewing needles.' },
  { id:'ghost',     name:'Moon Ghostfish',   rarity:'epic',      spots:['lagoon'],              time:'night', weather:'clear', kg:[0.6,3.4],   cm:[30,72],  price:320, xp:120,shape:'slim',  colors:['#d9e2ec','#ffffff','#a9bcd1','#cfe8ff'], note:'Only bites when the moon touches the water.' },
  { id:'salmon',    name:'Copper Salmon',    rarity:'uncommon',  spots:['river'],               time:'dawn',  weather:'rain',  kg:[0.8,5.5],   cm:[42,92],  price:44,  xp:28, shape:'torpedo',colors:['#9c6a4a','#f2ddc4','#7a4e32','#c9855a'], note:'Runs upstream like it owes the sea money.' },
  { id:'puffer',    name:'Puffball Puffer',  rarity:'rare',      spots:['reef','lagoon'],       time:'day',   weather:'clear', kg:[0.3,1.6],   cm:[18,40],  price:66,  xp:36, shape:'round', colors:['#c9a84c','#f6ecc9','#9c7f32','#6e5a2c'], note:'Inflates when offended. Easily offended.' },
  { id:'kingfish',  name:'Tide Kingfish',    rarity:'legendary', spots:['dock','reef'],         time:'dawn',  weather:'rain',  kg:[12,60],     cm:[140,260],price:1100,xp:300,shape:'bill',  colors:['#2c5a6e','#d9eef2','#1e4050','#f2b544'], note:'Crowned by the first tide of the day.' },
];

export const LOCATIONS = [
  { id:'dock',   name:'Amberline Dock',   unlockLevel:1, unlockCoins:0,   blurb:'Lanterns, planks and patient perch. Where every legend starts.',
    sky:['#2c4a6e','#7fb2c9','#f2c98a'], water:['#2e6e8a','#174a63'], accent:'#f2b544' },
  { id:'river',  name:'Cinder River',     unlockLevel:2, unlockCoins:120, blurb:'Fast green water under willows. Trout at dawn, pike in the wind.',
    sky:['#3a6e5a','#9fd0a9','#f6e3bc'], water:['#2e7a63','#17503f'], accent:'#7fd08c' },
  { id:'reef',   name:'Paintbox Reef',    unlockLevel:4, unlockCoins:450, blurb:'Coral gardens and open-sea hunters. Bring a strong line.',
    sky:['#2c6e9c','#8ad0e8','#eaf7f2'], water:['#1e8aa9','#0f5a7a'], accent:'#5ad0e8' },
  { id:'lagoon', name:'Moonlit Lagoon',   unlockLevel:6, unlockCoins:1000,blurb:'Still black water, glowing tails, and something very old below.',
    sky:['#141c3a','#3a4470','#8a7fb8'], water:['#1e3458','#0d1c33'], accent:'#cfe8ff' },
];

export const GEAR = [
  { id:'rod',  name:'Rod',  icon:'🎣', tiers:[
    { name:'Bamboo Rod', cost:0,    power:1.0, desc:'Trusty and bendy.' },
    { name:'Cedar Rod', cost:150,  power:1.25, desc:'Casts farther, steadier aim.' },
    { name:'Carbon Rod', cost:500, power:1.55, desc:'Feather-light, lightning hook-sets.' },
    { name:'Amberline Rod', cost:1500, power:1.95, desc:'The lagoon master’s own blank.' } ] },
  { id:'reel', name:'Reel', icon:'🧵', tiers:[
    { name:'Tin Reel', cost:0,    power:1.0, desc:'Squeaks, but works.' },
    { name:'Brass Reel', cost:180, power:1.3, desc:'Smooth drag, faster retrieve.' },
    { name:'Tempest Reel', cost:650, power:1.65, desc:'Sealed bearings, zero stutter.' },
    { name:'Leviathan Reel', cost:1900, power:2.1, desc:'Built for fish with opinions.' } ] },
  { id:'line', name:'Line', icon:'〰️', tiers:[
    { name:'Twine Line', cost:0,    power:1.0, desc:'Snaps if you bully it.' },
    { name:'Silk Line', cost:120,  power:1.35, desc:'Forgiving tension zone.' },
    { name:'Spider Line', cost:480, power:1.7, desc:'Nearly invisible, very strong.' },
    { name:'Moonwire Line', cost:1400, power:2.2, desc:'Holds a legend. Probably.' } ] },
  { id:'lure', name:'Lure', icon:'✨', tiers:[
    { name:'Plain Hook', cost:0,   power:1.0, desc:'Honest and bare.' },
    { name:'Copper Spoon', cost:200, power:1.3, desc:'Flashes like a fleeing sardine.' },
    { name:'Firefly Lure', cost:700, power:1.65, desc:'Glows. Night fish cannot resist.' },
    { name:'Comet Lure', cost:2100, power:2.15, desc:'Rare fish turn to look at it.' } ] },
];

export const BAITS = [
  { id:'crumb',  name:'Bread Crumb', cost:2,  luck:1.0,  desc:'Cheap and cheerful.' },
  { id:'worm',   name:'River Worm',  cost:6,  luck:1.35, desc:'Everything eats worms.' },
  { id:'shrimp', name:'Glow Shrimp', cost:15, luck:1.8,  desc:'Rare fish come sniffing.' },
  { id:'royal',  name:'Royal Roe',   cost:40, luck:2.6,  desc:'Legends have been seen circling it.' },
];

export const QUESTS = [
  { id:'q_catch5',   name:'Morning Haul',    goal:5,   kind:'catch',    reward:60,  desc:'Land 5 fish, any kind.' },
  { id:'q_rare2',    name:'Something Shiny', goal:2,   kind:'rare',     reward:140, desc:'Land 2 rare-or-better fish.' },
  { id:'q_heavy',    name:'Heavy Lifting',   goal:10,  kind:'kg',       reward:160, desc:'Land 10 kg of fish in total.' },
  { id:'q_perfect3', name:'Perfect Hands',   goal:3,   kind:'perfect',  reward:180, desc:'Hook 3 fish with a perfect strike.' },
  { id:'q_species8', name:'Collector',       goal:8,   kind:'species',  reward:300, desc:'Record 8 different species in the journal.' },
  { id:'q_legend',   name:'The Old Story',   goal:1,   kind:'legendary',reward:800, desc:'Land a legendary fish.' },
];

export const ACHIEVEMENTS = [
  { id:'a_first',  name:'First Cast',       test:s=>s.stats.caught>=1 },
  { id:'a_25',     name:'Dock Regular',     test:s=>s.stats.caught>=25 },
  { id:'a_100',    name:'Centurion',        test:s=>s.stats.caught>=100 },
  { id:'a_rich',   name:'Coin Counter',     test:s=>s.stats.earned>=2000 },
  { id:'a_big',    name:'Back Breaker',     test:s=>s.stats.bestKg>=20 },
  { id:'a_combo',  name:'Hot Streak',       test:s=>s.stats.bestCombo>=6 },
  { id:'a_book',   name:'Half the Book',    test:s=>Object.keys(s.journal).length>=13 },
  { id:'a_legend', name:'Legend Tamer',     test:s=>s.stats.legendary>=1 },
];

export const PHASES = [
  { id:'dawn',  label:'Dawn',  from:5,  to:8,  sky:['#3a4470','#c96f5a','#f2c98a'], sun:0.18 },
  { id:'day',   label:'Day',   from:8,  to:17, sky:['#2c6e9c','#7fb2c9','#dff2f2'], sun:0.75 },
  { id:'dusk',  label:'Dusk',  from:17, to:20, sky:['#342e5a','#b85a6e','#f2a65a'], sun:0.12 },
  { id:'night', label:'Night', from:20, to:5,  sky:['#0d1428','#24304e','#3a4470'], sun:-0.2 },
];

export const WEATHERS = [
  { id:'clear', label:'Clear', icon:'☀️', bite:1.0,  rare:1.0 },
  { id:'wind',  label:'Windy', icon:'🌬️', bite:0.9,  rare:1.25 },
  { id:'rain',  label:'Rain',  icon:'🌧️', bite:1.2,  rare:1.45 },
];

export function phaseForHour(hour) {
  for (const p of PHASES) {
    if (p.from < p.to ? (hour >= p.from && hour < p.to) : (hour >= p.from || hour < p.to)) return p;
  }
  return PHASES[1];
}

export function speciesById(id) { return SPECIES.find(s => s.id === id); }
export function locationById(id) { return LOCATIONS.find(l => l.id === id); }
export function xpForLevel(level) { return 60 + (level - 1) * 55; }
export function levelTitle(level) {
  const titles = ['Pond Dabbler','Dock Hand','Reed Watcher','Tide Reader','Reef Runner','Lagoon Keeper','Storm Angler','Legend Whisperer'];
  return titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];
}
