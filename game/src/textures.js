// Procedural canvas textures for Amberline Lagoon. Every surface in the
// realistic scene — dock wood, bark, rock, sand, leaves, cloth, fish
// scales — is painted here at load time, so the game ships no image
// assets and loads nothing from the network.

function makeCanvas(size, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  painter(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 4;
  return texture;
}
// Deterministic pseudo-random so textures look the same on every load.
function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function speckle(g, size, rand, count, colors, minR, maxR, alpha = 1) {
  for (let i = 0; i < count; i++) {
    g.globalAlpha = alpha * (0.35 + rand() * 0.65);
    g.fillStyle = colors[Math.floor(rand() * colors.length)];
    const r = minR + rand() * (maxR - minR);
    g.beginPath();
    g.ellipse(rand() * size, rand() * size, r, r * (0.5 + rand() * 0.8), rand() * 3.2, 0, 6.3);
    g.fill();
  }
  g.globalAlpha = 1;
}

// Weathered dock wood: long grain streaks, knots and sun-bleached bands.
export function woodTexture(base = '#8a6a44', dark = '#5f4228', light = '#a9835a') {
  return makeCanvas(256, (g, s) => {
    const rand = rng(7101);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const y = rand() * s;
      g.strokeStyle = rand() > 0.5 ? dark : light;
      g.globalAlpha = 0.16 + rand() * 0.3;
      g.lineWidth = 0.7 + rand() * 2.4;
      g.beginPath();
      g.moveTo(-8, y);
      for (let x = 0; x <= s; x += 32) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 3.2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { // knots
      const x = rand() * s, y = rand() * s;
      for (let r = 9; r > 1; r -= 2) {
        g.strokeStyle = dark; g.globalAlpha = 0.5;
        g.beginPath(); g.ellipse(x, y, r * 1.5, r, 0.3, 0, 6.3); g.stroke();
      }
    }
    g.globalAlpha = 1;
    speckle(g, s, rand, 260, [dark, light], 0.6, 2.2, 0.35);
  });
}

// Rough bark: vertical fissures over a brown base.
export function barkTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(9202);
    g.fillStyle = '#5a4030'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 130; i++) {
      const x = rand() * s;
      g.strokeStyle = rand() > 0.45 ? '#3c2a1c' : '#7a5a40';
      g.globalAlpha = 0.35 + rand() * 0.45;
      g.lineWidth = 1.5 + rand() * 4;
      g.beginPath();
      g.moveTo(x, -6);
      for (let y = 0; y <= s; y += 28) g.lineTo(x + Math.sin(y * 0.06 + i * 2) * 5, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    speckle(g, s, rand, 200, ['#2e2014', '#8a6a4a', '#4e6e46'], 1, 4, 0.4);
  });
}

// Fractured rock: layered blotches and crack lines, tinted by material.
export function rockTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(3311);
    g.fillStyle = '#8b949c'; g.fillRect(0, 0, s, s);
    speckle(g, s, rand, 150, ['#6e7a82', '#a7b0b6', '#7d8a94', '#5d6a72'], 8, 42, 0.55);
    speckle(g, s, rand, 500, ['#59666e', '#bcc4ca'], 0.7, 3, 0.5);
    g.strokeStyle = '#47525a';
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.3 + rand() * 0.4;
      g.lineWidth = 0.8 + rand() * 1.4;
      let x = rand() * s, y = rand() * s;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rand() - 0.5) * 70; y += rand() * 44; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

export function sandTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(5517);
    g.fillStyle = '#dcc69c'; g.fillRect(0, 0, s, s);
    speckle(g, s, rand, 900, ['#c9ae7e', '#eedcb4', '#b89a6c', '#f6ecd2'], 0.6, 2.4, 0.7);
    g.strokeStyle = '#c4a878';
    for (let i = 0; i < 22; i++) { // wind ripples
      g.globalAlpha = 0.22;
      g.lineWidth = 2.2;
      g.beginPath();
      const y = rand() * s;
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 24) g.lineTo(x, y + Math.sin(x * 0.09 + i) * 4);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

export function grassTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(6641);
    g.fillStyle = '#3f6e46'; g.fillRect(0, 0, s, s);
    speckle(g, s, rand, 130, ['#2e5636', '#4e8454', '#5f9a5e', '#37603e'], 10, 44, 0.6);
    for (let i = 0; i < 1500; i++) { // individual blades
      const x = rand() * s, y = rand() * s;
      g.strokeStyle = ['#5f9a5e', '#2e5636', '#7ab56e', '#477a4c'][Math.floor(rand() * 4)];
      g.globalAlpha = 0.5 + rand() * 0.5;
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 5, y - 4 - rand() * 7);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

// Dense leaf-cluster texture for tree canopies (tinted per location).
export function leafTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(8813);
    g.fillStyle = '#33543a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * s, y = rand() * s, r = 2.5 + rand() * 6;
      g.fillStyle = ['#2a4a30', '#3f6e46', '#548554', '#6da368', '#22402a'][Math.floor(rand() * 5)];
      g.globalAlpha = 0.55 + rand() * 0.45;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.45, rand() * 3.2, 0, 6.3);
      g.fill();
    }
    g.globalAlpha = 1;
  });
}

// Woven cloth for the angler's jacket, hat and the boat sail. The grey
// variant lets material colour tint it without multiplying two hues.
export function clothTexture(base = '#c96f3f') {
  return makeCanvas(256, (g, s) => {
    const rand = rng(4419);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 3) {
      g.globalAlpha = 0.06;
      g.fillStyle = i % 6 ? '#000000' : '#ffffff';
      g.fillRect(i, 0, 1.4, s);
      g.fillRect(0, i, s, 1.4);
    }
    g.globalAlpha = 1;
    speckle(g, s, rand, 320, ['#00000022', '#ffffff22'], 1, 5, 0.25);
  });
}

// Overlapping fish scales, near-grayscale so the species palette tints it.
export function scaleTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(1199);
    g.fillStyle = '#c8ccd0'; g.fillRect(0, 0, s, s);
    const rowH = 21, colW = 26;
    for (let row = -1; row < s / rowH + 1; row++) {
      for (let col = -1; col < s / colW + 1; col++) {
        const x = col * colW + (row % 2 ? colW / 2 : 0);
        const y = row * rowH;
        const grad = g.createRadialGradient(x, y, 2, x, y, colW * 0.85);
        grad.addColorStop(0, '#eef1f2');
        grad.addColorStop(0.65, '#ccd1d5');
        grad.addColorStop(1, '#a7aeb4');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, colW * 0.62, 0.15 * Math.PI, 0.85 * Math.PI);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(70,80,88,0.28)';
        g.lineWidth = 1.4;
        g.stroke();
      }
    }
    speckle(g, s, rand, 160, ['#ffffff', '#8b949c'], 0.6, 2, 0.35);
  });
}

// Soft radial sprite used for sun/moon glow, lanterns and legendary fish.
export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Bright healthy human skin: warm and light, gentle rosy mottling and
// only the faintest freckles, so the angler reads friendly in any light
// and never sunburnt, shadowed or severe.
export function skinTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(7301);
    const grad = g.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#e6b088'); grad.addColorStop(0.55, '#dda078');
    grad.addColorStop(1, '#d29468');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    speckle(g, s, rand, 90, ['#eec09a', '#d99e72', '#e8b088'], 12, 46, 0.22);
    speckle(g, s, rand, 1800, ['#c98a5c', '#f2cda6', '#dda078'], 0.5, 1.4, 0.32);
    speckle(g, s, rand, 50, ['#c98a5c'], 0.7, 1.5, 0.3); // faint freckles
    g.strokeStyle = 'rgba(180,120,80,0.14)';
    for (let i = 0; i < 42; i++) { // fine creases
      g.lineWidth = 0.8; g.beginPath();
      const x = rand() * s, y = rand() * s;
      g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + 4, x + 30, y + (rand() - 0.5) * 12);
      g.stroke();
    }
  });
}

// Hair and short beard strands: warm mid-brown strokes with sunlit
// tips and a few grey flecks — neat and friendly, never a dark mass.
export function hairTexture() {
  return makeCanvas(256, (g, s) => {
    const rand = rng(8602);
    g.fillStyle = '#6e5138'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const x = rand() * s, y = rand() * s, len = 14 + rand() * 30;
      const grey = rand() > 0.9;
      g.strokeStyle = grey ? '#cbb9a4' : ['#543e2a', '#7a5a3c', '#8a6a48', '#634832'][Math.floor(rand() * 4)];
      g.globalAlpha = 0.5 + rand() * 0.5;
      g.lineWidth = 0.9 + rand() * 1.1;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + (rand() - 0.5) * 7, y + len * 0.55, x + (rand() - 0.5) * 10, y + len);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
}

// Puffy alpha cloud billboard, tinted by time of day and weather.
export function cloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const g = canvas.getContext('2d');
  const rand = rng(2027);
  for (let i = 0; i < 46; i++) {
    const x = 34 + rand() * 188;
    const y = 46 + rand() * 42 - Math.abs(x - 128) * 0.16;
    const r = 15 + rand() * 30;
    const grad = g.createRadialGradient(x, y - r * 0.3, 1, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.34)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
  }
  // shaded belly so clouds read as volume, not stickers
  const belly = g.createLinearGradient(0, 62, 0, 118);
  belly.addColorStop(0, 'rgba(90,105,135,0)');
  belly.addColorStop(1, 'rgba(90,105,135,0.30)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = belly;
  g.fillRect(0, 0, 256, 128);
  return new THREE.CanvasTexture(canvas);
}
