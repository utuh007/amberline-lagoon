// Fish illustration: every species is drawn from its own body plan and palette,
// so a marlin never looks like a minnow. Used in the water, on the line,
// on the catch card and in the journal.

function bodyPath(ctx, shape, L, H) {
  ctx.beginPath();
  if (shape === 'eel') {
    ctx.moveTo(-L * 0.5, 0);
    ctx.bezierCurveTo(-L * 0.2, -H * 0.55, L * 0.15, -H * 0.5, L * 0.42, -H * 0.18);
    ctx.quadraticCurveTo(L * 0.55, 0, L * 0.42, H * 0.18);
    ctx.bezierCurveTo(L * 0.15, H * 0.5, -L * 0.2, H * 0.55, -L * 0.5, 0);
  } else if (shape === 'ray') {
    ctx.moveTo(-L * 0.5, 0);
    ctx.bezierCurveTo(-L * 0.25, -H * 0.9, L * 0.25, -H * 0.75, L * 0.48, 0);
    ctx.bezierCurveTo(L * 0.25, H * 0.75, -L * 0.25, H * 0.9, -L * 0.5, 0);
  } else if (shape === 'round') {
    ctx.ellipse(0, 0, L * 0.42, H * 0.52, 0, 0, Math.PI * 2);
  } else if (shape === 'deep') {
    ctx.moveTo(-L * 0.46, 0);
    ctx.bezierCurveTo(-L * 0.3, -H * 0.62, L * 0.18, -H * 0.6, L * 0.44, -H * 0.1);
    ctx.quadraticCurveTo(L * 0.52, 0, L * 0.44, H * 0.12);
    ctx.bezierCurveTo(L * 0.18, H * 0.62, -L * 0.3, H * 0.62, -L * 0.46, 0);
  } else if (shape === 'torpedo' || shape === 'bill') {
    ctx.moveTo(-L * 0.48, 0);
    ctx.bezierCurveTo(-L * 0.25, -H * 0.42, L * 0.25, -H * 0.38, L * 0.46, -H * 0.06);
    ctx.quadraticCurveTo(L * 0.52, 0, L * 0.46, H * 0.08);
    ctx.bezierCurveTo(L * 0.25, H * 0.4, -L * 0.25, H * 0.44, -L * 0.48, 0);
  } else { // slim / cat
    ctx.moveTo(-L * 0.48, 0);
    ctx.bezierCurveTo(-L * 0.2, -H * 0.5, L * 0.25, -H * 0.42, L * 0.46, -H * 0.08);
    ctx.quadraticCurveTo(L * 0.53, 0, L * 0.46, H * 0.1);
    ctx.bezierCurveTo(L * 0.25, H * 0.44, -L * 0.2, H * 0.52, -L * 0.48, 0);
  }
  ctx.closePath();
}

function drawTail(ctx, shape, L, H, color, wag) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const tx = -L * 0.44, sway = wag * H * 0.22;
  if (shape === 'eel') {
    ctx.moveTo(tx + L * 0.06, -H * 0.16);
    ctx.quadraticCurveTo(-L * 0.72, sway, tx + L * 0.06, H * 0.16);
  } else if (shape === 'ray') {
    ctx.moveTo(tx, -H * 0.08);
    ctx.quadraticCurveTo(-L * 0.95, sway * 1.6, -L * 1.05, sway * 2.2);
    ctx.quadraticCurveTo(-L * 0.8, sway, tx, H * 0.08);
  } else if (shape === 'round') {
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx - L * 0.2, -H * 0.3 + sway);
    ctx.lineTo(tx - L * 0.16, sway);
    ctx.lineTo(tx - L * 0.2, H * 0.3 + sway);
  } else {
    const spread = shape === 'bill' ? 0.62 : 0.48;
    ctx.moveTo(tx, 0);
    ctx.quadraticCurveTo(tx - L * 0.16, -H * spread + sway, tx - L * 0.26, -H * (spread + 0.12) + sway);
    ctx.quadraticCurveTo(tx - L * 0.14, sway, tx - L * 0.26, H * (spread + 0.12) + sway);
    ctx.quadraticCurveTo(tx - L * 0.16, H * spread + sway, tx, 0);
  }
  ctx.closePath(); ctx.fill();
}

function drawFins(ctx, shape, L, H, color, wag) {
  ctx.fillStyle = color;
  // dorsal fin
  ctx.beginPath();
  if (shape === 'bill') {
    ctx.moveTo(-L * 0.05, -H * 0.34);
    ctx.quadraticCurveTo(L * 0.12, -H * 1.05, L * 0.3, -H * 0.3);
    ctx.quadraticCurveTo(L * 0.1, -H * 0.42, -L * 0.05, -H * 0.34);
  } else if (shape !== 'eel' && shape !== 'ray') {
    ctx.moveTo(-L * 0.18, -H * 0.42);
    ctx.quadraticCurveTo(L * 0.02, -H * 0.78, L * 0.2, -H * 0.4);
    ctx.quadraticCurveTo(0, -H * 0.5, -L * 0.18, -H * 0.42);
  }
  ctx.closePath(); ctx.fill();
  // pectoral fin
  ctx.save();
  ctx.translate(L * 0.14, H * 0.16);
  ctx.rotate(0.6 + wag * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, H * 0.14, L * 0.07, H * 0.2, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMarkings(ctx, species, L, H) {
  const [, , , stripe] = species.colors;
  ctx.save();
  bodyPath(ctx, species.shape, L, H);
  ctx.clip();
  ctx.fillStyle = stripe;
  ctx.globalAlpha = 0.55;
  if (species.id === 'perch' || species.id === 'bass' || species.id === 'wrasse') {
    for (let i = 0; i < 5; i++) {
      const x = -L * 0.3 + i * L * 0.15;
      ctx.beginPath();
      ctx.ellipse(x, 0, L * 0.035, H * 0.55, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.id === 'koi' || species.id === 'puffer' || species.id === 'trout' || species.id === 'grouper') {
    const spots = [[-0.25,-0.15,0.1],[0.02,0.12,0.13],[0.24,-0.1,0.09],[-0.05,-0.28,0.07],[0.14,0.26,0.06]];
    for (const [fx, fy, fr] of spots) {
      ctx.beginPath();
      ctx.ellipse(fx * L, fy * H, fr * L, fr * H * 1.4, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.id === 'eel' || species.id === 'leviathan' || species.id === 'ghost') {
    ctx.globalAlpha = 0.9;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.36 + i * L * 0.14, Math.sin(i * 1.4) * H * 0.16, Math.max(1.6, H * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -H * 0.05, L * 0.48, H * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Draw a fish centred at (x, y), facing right when flip=false.
// size is body length in px. wag is -1..1 tail animation. silhouette draws a shadow fish.
export function drawFish(ctx, species, x, y, size, options = {}) {
  const { flip = false, wag = 0, angle = 0, silhouette = false, alpha = 1, glow = false } = options;
  const L = size;
  const H = size * (species.shape === 'deep' || species.shape === 'round' ? 0.52
    : species.shape === 'ray' ? 0.44
    : species.shape === 'eel' ? 0.24 : 0.34);
  const [back, belly, fin] = species.colors;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  if (glow && !silhouette) {
    ctx.shadowColor = species.colors[3];
    ctx.shadowBlur = 26;
  }
  const bodyColor = silhouette ? 'rgba(10,32,48,0.82)' : back;
  const finColor = silhouette ? 'rgba(10,32,48,0.82)' : fin;
  drawTail(ctx, species.shape, L, H, finColor, wag);
  drawFins(ctx, species.shape, L, H, finColor, wag);
  bodyPath(ctx, species.shape, L, H);
  if (silhouette) {
    ctx.fillStyle = bodyColor;
  } else {
    const grad = ctx.createLinearGradient(0, -H * 0.55, 0, H * 0.55);
    grad.addColorStop(0, back);
    grad.addColorStop(0.55, belly);
    grad.addColorStop(1, belly);
    ctx.fillStyle = grad;
  }
  ctx.fill();
  if (!silhouette) {
    drawMarkings(ctx, species, L, H);
    // gill curve
    ctx.strokeStyle = 'rgba(20,40,50,0.35)';
    ctx.lineWidth = Math.max(1, size * 0.012);
    ctx.beginPath();
    ctx.arc(L * 0.26, 0, H * 0.34, -1.1, 1.1);
    ctx.stroke();
    // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.13, Math.max(2, size * 0.035), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16232b';
    ctx.beginPath(); ctx.arc(L * 0.375, -H * 0.13, Math.max(1.2, size * 0.02), 0, Math.PI * 2); ctx.fill();
    // mouth
    ctx.strokeStyle = 'rgba(20,40,50,0.5)';
    ctx.beginPath();
    ctx.arc(L * 0.47, H * 0.05, size * 0.03, 0.4, 2.2);
    ctx.stroke();
    if (species.shape === 'bill') {
      ctx.fillStyle = fin;
      ctx.beginPath();
      ctx.moveTo(L * 0.48, -H * 0.05);
      ctx.lineTo(L * 0.86, -H * 0.01);
      ctx.lineTo(L * 0.48, H * 0.06);
      ctx.closePath(); ctx.fill();
    }
    if (species.shape === 'cat') {
      ctx.strokeStyle = 'rgba(240,240,230,0.85)';
      ctx.lineWidth = Math.max(1, size * 0.01);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.46, H * 0.08 * s);
        ctx.quadraticCurveTo(L * 0.66, H * 0.3 * s, L * 0.8, H * 0.22 * s);
        ctx.stroke();
      }
    }
    if (species.shape === 'round') {
      ctx.strokeStyle = fin;
      ctx.lineWidth = Math.max(1, size * 0.012);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * L * 0.4, Math.sin(a) * H * 0.5);
        ctx.lineTo(Math.cos(a) * L * 0.47, Math.sin(a) * H * 0.6);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// Small journal portrait on a soft disc; unknown species render as a shadow.
export function drawFishPortrait(ctx, species, x, y, size, known = true) {
  ctx.save();
  const disc = ctx.createRadialGradient(x, y, 4, x, y, size * 0.62);
  disc.addColorStop(0, known ? 'rgba(90,169,230,0.35)' : 'rgba(60,80,95,0.3)');
  disc.addColorStop(1, 'rgba(20,50,70,0.05)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(x, y, size * 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawFish(ctx, species, x, y, size, { silhouette: !known, wag: 0.3, alpha: known ? 1 : 0.55 });
}
