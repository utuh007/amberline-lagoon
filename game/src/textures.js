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

// Painted human face for the angler's head. The head is a UV-mapped
// ellipsoid whose face points at u=0.5, so this 1024px equirect canvas
// carries every facial feature as paint — almond eyes, brows, nose
// shading, lips — instead of geometry stuck onto the skull. Feature
// placement follows anatomy: eyes at mid-head height, nose base near
// 60% of the face, mouth near 72%, with real chin below it. Three
// moods share the painting: calm, blink and a caught-fish smile.
export function faceTexture(mood = 'calm') {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  const rand = rng(4711);
  const cx = S / 2;
  // warm skin with a gentle vertical falloff into the jaw shadow
  const skin = g.createLinearGradient(0, 0, 0, S);
  skin.addColorStop(0, '#d99a68');
  skin.addColorStop(0.42, '#e0a474');
  skin.addColorStop(0.72, '#d69564');
  skin.addColorStop(1, '#c98a5e');
  g.fillStyle = skin;
  g.fillRect(0, 0, S, S);
  // soft modelling: forehead and cheek highlights, temple and jaw shade
  const glow = (x, y, r, color, alpha) => {
    const grad = g.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    g.globalAlpha = 1;
  };
  glow(cx, 360, 210, '#f6cf9f', 0.5); // forehead light
  glow(cx - 118, 585, 105, '#f2c493', 0.42); // cheekbones
  glow(cx + 118, 585, 105, '#f2c493', 0.42);
  glow(cx - 128, 618, 74, '#e2906a', 0.2); // faint healthy colour
  glow(cx + 128, 618, 74, '#e2906a', 0.2);
  glow(cx - 215, 470, 120, '#b97a4e', 0.34); // temples
  glow(cx + 215, 470, 120, '#b97a4e', 0.34);
  glow(cx, 905, 230, '#a96f45', 0.42); // under-jaw shade
  speckle(g, S, rand, 2600, ['#d99e72', '#f2cda6', '#c98a5c'], 0.5, 1.5, 0.16);
  // hair mass at the back and sides (u far from the face centre) with a
  // soft hairline; the cap covers most of the crown
  for (let i = 0; i < 5200; i++) {
    const x = rand() * S;
    const du = Math.abs(x - cx) / S; // 0 at face centre, 0.5 at the back
    const hairline = 255 + Math.max(0, du - 0.1) * 1500;
    const y = rand() * S;
    if (y > hairline && du < 0.21) continue; // keep the face clear
    if (y > 430 && du < 0.27) continue; // cheeks and jaw stay clean skin
    if (y > 760 && du < 0.34) continue; // neck stays skin at the sides
    g.strokeStyle = ['#4c3524', '#5f4330', '#6e5138', '#3e2b1d'][Math.floor(rand() * 4)];
    g.globalAlpha = 0.55 + rand() * 0.45;
    g.lineWidth = 1.1 + rand() * 1.3;
    const len = 16 + rand() * 30;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (rand() - 0.5) * 6, y + len * 0.55, x + (rand() - 0.5) * 9, y + len);
    g.stroke();
  }
  g.globalAlpha = 1;
  // ears painted at the head's sides (u=0.25 / 0.75), level with the nose
  for (const side of [-1, 1]) {
    const ex = cx + side * 256;
    glow(ex, 545, 52, '#d99e72', 0.85);
    g.strokeStyle = 'rgba(150,95,60,0.65)';
    g.lineWidth = 5;
    g.beginPath(); g.ellipse(ex, 545, 26, 44, 0, 0, 6.3); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.ellipse(ex + side * 3, 548, 12, 24, 0, 0, 6.3); g.stroke();
  }
  const eyeY = 484, eyeDX = 76;
  // eye sockets: the faintest warm shadow so the eyes sit *in* the face
  glow(cx - eyeDX, eyeY, 56, '#c98a5e', 0.3);
  glow(cx + eyeDX, eyeY, 56, '#c98a5e', 0.3);
  // brows: individual hairs along a relaxed, gently arched line
  for (const side of [-1, 1]) {
    const bx = cx + side * eyeDX;
    const browY = mood === 'focus' ? 442 : 436;
    for (let i = 0; i < 130; i++) {
      const t = rand();
      const x = bx + side * (t - 0.42) * 88;
      const y = browY - Math.sin(t * Math.PI) * 9 + (rand() - 0.5) * 5;
      g.strokeStyle = ['#4c3524', '#5f4330', '#3e2b1d'][Math.floor(rand() * 3)];
      g.globalAlpha = 0.55 + rand() * 0.45;
      g.lineWidth = 2.3;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + side * (5 + rand() * 5), y - 2.5 + rand() * 3);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  // eyes: almond whites, brown iris, upper lash line, soft lower lid.
  // Sized like a person's — one eye width between the eyes.
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeDX;
    if (mood === 'blink') {
      g.strokeStyle = '#6e4a30';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(ex - 25, eyeY - 2);
      g.quadraticCurveTo(ex, eyeY + 9, ex + 25, eyeY - 3);
      g.stroke();
      continue;
    }
    g.beginPath(); // almond outline
    g.moveTo(ex - 42, eyeY);
    g.quadraticCurveTo(ex - 12, eyeY - 20, ex + 16, eyeY - 17);
    g.quadraticCurveTo(ex + 35, eyeY - 11, ex + 42, eyeY - 1);
    g.quadraticCurveTo(ex + 16, eyeY + 15, ex - 12, eyeY + 15);
    g.quadraticCurveTo(ex - 32, eyeY + 12, ex - 42, eyeY);
    g.closePath();
    const white = g.createLinearGradient(0, eyeY - 13, 0, eyeY + 11);
    white.addColorStop(0, '#e9ded0');
    white.addColorStop(0.45, '#f7f1e6');
    white.addColorStop(1, '#e3d3c0');
    g.fillStyle = white;
    g.fill();
    g.save();
    g.clip();
    const iris = g.createRadialGradient(ex + 2, eyeY - 2, 1, ex + 2, eyeY - 1, 11);
    iris.addColorStop(0, '#7a4b26');
    iris.addColorStop(0.65, '#54331a');
    iris.addColorStop(1, '#33200f');
    g.fillStyle = iris;
    g.beginPath(); g.arc(ex + 2, eyeY - 1, 16, 0, 6.3); g.fill();
    g.fillStyle = '#140c06';
    g.beginPath(); g.arc(ex + 2, eyeY - 1, 7.2, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.arc(ex + 7, eyeY - 6, 3, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(190,120,80,0.35)'; // inner corner warmth
    g.beginPath(); g.arc(ex - side * 24, eyeY + 1, 4, 0, 6.3); g.fill();
    g.restore();
    g.strokeStyle = '#4a3020'; // upper lash line
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - 42, eyeY);
    g.quadraticCurveTo(ex - 8, eyeY - 18, ex + 15, eyeY - 14);
    g.quadraticCurveTo(ex + 35, eyeY - 11, ex + 42, eyeY - 1);
    g.stroke();
    g.strokeStyle = 'rgba(150,100,66,0.55)'; // lower lid + crease
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ex - 20, eyeY + 8);
    g.quadraticCurveTo(ex, eyeY + 13, ex + 20, eyeY + 6);
    g.stroke();
    g.strokeStyle = 'rgba(160,108,72,0.4)';
    g.beginPath();
    g.moveTo(ex - 22, eyeY - 17);
    g.quadraticCurveTo(ex, eyeY - 24, ex + 22, eyeY - 16);
    g.stroke();
  }
  // nose: bridge shading, a soft tip highlight, nostril wings and base
  // shadow — paint only, the geometry bump underneath is tiny
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.strokeStyle = 'rgba(150,92,54,0.42)';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(cx + side * 13, 508);
    g.quadraticCurveTo(cx + side * 15, 542, cx + side * 19, 578);
    g.stroke();
    g.strokeStyle = 'rgba(125,74,44,0.7)'; // nostril wing curve
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(cx + side * 8, 596);
    g.quadraticCurveTo(cx + side * 24, 602, cx + side * 27, 588);
    g.stroke();
    g.fillStyle = 'rgba(96,58,38,0.8)'; // nostril
    g.beginPath();
    g.ellipse(cx + side * 13, 600, 6.5, 3.6, side * 0.35, 0, 6.3);
    g.fill();
  }
  glow(cx, 578, 26, '#f6cf9f', 0.55); // tip light
  glow(cx, 614, 34, '#b97a4e', 0.35); // shadow under the nose
  // mouth: natural lips with volume and a gentle resting smile
  const mouthY = 664;
  const smile = mood === 'smile' ? 13 : mood === 'focus' ? 2 : 7;
  const halfW = mood === 'smile' ? 64 : 57;
  glow(cx, mouthY + 26, 44, '#c98a5e', 0.28); // chin crease shade below
  g.beginPath(); // upper lip
  g.moveTo(cx - halfW, mouthY - smile * 0.55);
  g.quadraticCurveTo(cx - 18, mouthY - 13, cx - 5, mouthY - 8);
  g.quadraticCurveTo(cx, mouthY - 11, cx + 5, mouthY - 8);
  g.quadraticCurveTo(cx + 18, mouthY - 13, cx + halfW, mouthY - smile * 0.55);
  g.quadraticCurveTo(cx + 16, mouthY + 1, cx, mouthY + 1);
  g.quadraticCurveTo(cx - 16, mouthY + 1, cx - halfW, mouthY - smile * 0.55);
  g.closePath();
  g.fillStyle = '#9c5540';
  g.fill();
  g.beginPath(); // fuller lower lip catching the light
  g.moveTo(cx - halfW + 3, mouthY - smile * 0.45);
  g.quadraticCurveTo(cx, mouthY + 4, cx + halfW - 3, mouthY - smile * 0.45);
  g.quadraticCurveTo(cx + 22, mouthY + 19, cx, mouthY + 20);
  g.quadraticCurveTo(cx - 22, mouthY + 19, cx - halfW + 3, mouthY - smile * 0.45);
  g.closePath();
  const lower = g.createLinearGradient(0, mouthY, 0, mouthY + 21);
  lower.addColorStop(0, '#b56a4e');
  lower.addColorStop(1, '#93503a');
  g.fillStyle = lower;
  g.fill();
  g.strokeStyle = 'rgba(92,44,32,0.95)'; // mouth line, corners lifted
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(cx - halfW, mouthY - smile * 0.55);
  g.quadraticCurveTo(cx, mouthY + 3, cx + halfW, mouthY - smile * 0.55);
  g.stroke();
  glow(cx, mouthY + 11, 20, '#e8a583', 0.4); // lower-lip sheen
  // faint smile creases from nose wings to mouth corners
  for (const side of [-1, 1]) {
    g.strokeStyle = 'rgba(169,111,69,0.32)';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(cx + side * 30, 600);
    g.quadraticCurveTo(cx + side * 46, 632, cx + side * (halfW + 4), mouthY - smile * 0.4);
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 8;
  return texture;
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
