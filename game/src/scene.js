// Scene painting: sky, water, shore and the angler, all drawn in canvas.
// The palette follows the location and the time of day, so dawn on the dock
// and midnight on the lagoon read as different places, not recolourings.

export const VIEW = { w: 1280, h: 720, waterY: 438, dockEndX: 372, anglerX: 306 };

function seeded(i, salt = 0) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function mixColor(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function drawSky(ctx, location, phase, t, weather) {
  const { w, waterY } = VIEW;
  const sky = phase.sky.map((c, i) => mixColor(c, location.sky[i], 0.35));
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, sky[0]);
  grad.addColorStop(0.55, sky[1]);
  grad.addColorStop(1, sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, waterY + 2);

  const night = phase.id === 'night';
  const duskDawn = phase.id === 'dusk' || phase.id === 'dawn';
  if (night || duskDawn) {
    for (let i = 0; i < 90; i++) {
      const sx = seeded(i, 1) * w, sy = seeded(i, 2) * waterY * 0.62;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.fillStyle = `rgba(255,250,230,${(night ? 0.85 : 0.35) * tw})`;
      const r = seeded(i, 3) * 1.7 + 0.5;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // sun or moon, low and golden at dawn/dusk, high at noon, moon at night
  const sunX = phase.id === 'dawn' ? 980 : phase.id === 'dusk' ? 1010 : 1020;
  const sunY = night ? 108 : waterY - 60 - phase.sun * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, night ? 90 : 190);
  glow.addColorStop(0, night ? 'rgba(230,240,255,0.75)' : 'rgba(255,214,140,0.9)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = night ? '#eef3ff' : '#ffd98a';
  ctx.beginPath(); ctx.arc(sunX, sunY, night ? 30 : 40, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = sky[0];
    ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 26, 0, Math.PI * 2); ctx.fill();
  }

  // clouds drifting with the weather
  const drift = weather.id === 'wind' ? 26 : 9;
  const cloudTint = night ? 'rgba(44,56,90,0.8)'
    : weather.id === 'rain' ? 'rgba(96,110,126,0.85)'
    : duskDawn ? 'rgba(246,205,190,0.82)' : 'rgba(255,252,246,0.85)';
  for (let i = 0; i < 7; i++) {
    const cx = ((seeded(i, 4) * 1500 + t * drift * (0.6 + seeded(i, 5))) % 1560) - 140;
    const cy = 40 + seeded(i, 6) * 132;
    const s = 0.5 + seeded(i, 7) * 0.62;
    ctx.fillStyle = cloudTint;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 66 * s, 19 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 40 * s, cy + 7 * s, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 42 * s, cy + 6 * s, 48 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 8 * s, cy - 13 * s, 38 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = night ? 'rgba(20,30,54,0.35)' : 'rgba(120,140,165,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 4 * s, cy + 13 * s, 58 * s, 10 * s, 0, 0, Math.PI);
    ctx.fill();
  }
  // birds
  if (!night && weather.id !== 'rain') {
    ctx.strokeStyle = 'rgba(30,45,60,0.75)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const bx = ((seeded(i, 8) * 1400 + t * 34) % 1460) - 90;
      const by = 92 + seeded(i, 9) * 120 + Math.sin(t * 2 + i * 2) * 7;
      const flap = Math.sin(t * 9 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by - flap);
      ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 13, by - flap);
      ctx.stroke();
    }
  }
  return { sunX, sunY, night };
}

export function drawHills(ctx, location, phase) {
  const { w, waterY } = VIEW;
  const dark = phase.id === 'night';
  const layers = [
    { base: waterY - 118, amp: 66, color: dark ? '#1c2a44' : mixColor(location.sky[1], '#3a5a6e', 0.55), salt: 11 },
    { base: waterY - 58, amp: 44, color: dark ? '#16233a' : mixColor(location.sky[1], '#2c4a52', 0.72), salt: 12 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    for (let x = 0; x <= w; x += 32) {
      const y = layer.base - Math.abs(Math.sin(x * 0.004 + layer.salt)) * layer.amp
        - seeded(Math.floor(x / 32), layer.salt) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, waterY);
    ctx.closePath(); ctx.fill();
  }
  // pine silhouettes on the far shore (river and lagoon feel wooded)
  if (location.id === 'river' || location.id === 'lagoon') {
    ctx.fillStyle = dark ? '#101c2e' : '#22463c';
    for (let i = 0; i < 26; i++) {
      const x = 420 + seeded(i, 13) * 840;
      const hgt = 44 + seeded(i, 14) * 58;
      const baseY = waterY - 26 - seeded(i, 15) * 30;
      ctx.beginPath();
      ctx.moveTo(x, baseY - hgt);
      ctx.lineTo(x - hgt * 0.24, baseY);
      ctx.lineTo(x + hgt * 0.24, baseY);
      ctx.closePath(); ctx.fill();
    }
  }
  if (location.id === 'reef') {
    // distant islets with palms
    for (const [ix, s] of [[880, 1], [1120, 0.7]]) {
      ctx.fillStyle = dark ? '#16233a' : '#3a6e63';
      ctx.beginPath();
      ctx.ellipse(ix, waterY - 8, 110 * s, 26 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark ? '#101c2e' : '#2c544a';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(ix, waterY - 26 * s);
      ctx.quadraticCurveTo(ix + 14 * s, waterY - 78 * s, ix + 30 * s, waterY - 104 * s);
      ctx.stroke();
      ctx.lineWidth = 3.4 * s;
      for (let f = 0; f < 6; f++) {
        const a = -0.4 - f * 0.42;
        ctx.beginPath();
        ctx.moveTo(ix + 30 * s, waterY - 104 * s);
        ctx.quadraticCurveTo(ix + (30 + Math.cos(a) * 44) * s, waterY + (-104 + Math.sin(a) * 30 - 14) * s,
          ix + (30 + Math.cos(a) * 66) * s, waterY + (-104 + Math.sin(a) * 44 + 12) * s);
        ctx.stroke();
      }
    }
  }
}

export function drawWater(ctx, location, phase, t, weather, sunX) {
  const { w, h, waterY } = VIEW;
  const night = phase.id === 'night';
  const top = mixColor(location.water[0], phase.sky[1], night ? 0.12 : 0.3);
  const grad = ctx.createLinearGradient(0, waterY, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(0.35, location.water[0]);
  grad.addColorStop(1, location.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, w, h - waterY);

  // sun / moon glitter path
  const glitter = night ? 'rgba(220,235,255,' : 'rgba(255,205,120,';
  for (let i = 0; i < 70; i++) {
    const gy = waterY + 8 + seeded(i, 21) * (h - waterY - 26);
    const spread = 26 + (gy - waterY) * 0.55;
    const gx = sunX + (seeded(i, 22) - 0.5) * spread * 2 + Math.sin(t * 1.6 + i) * 7;
    const len = 12 + seeded(i, 23) * 42 * (0.4 + (gy - waterY) / (h - waterY));
    ctx.strokeStyle = glitter + (0.12 + 0.3 * Math.abs(Math.sin(t * 2 + i * 1.3))) + ')';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(gx - len / 2, gy); ctx.lineTo(gx + len / 2, gy); ctx.stroke();
  }
  // rolling wave lines
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = waterY + 20 + row * 29;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + row * 0.012})`;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const yy = y + Math.sin(x * 0.02 + t * (1.1 + row * 0.08) + row * 1.7) * 3.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // underwater light shafts on the reef, glow motes on the lagoon
  if (location.id === 'reef' && !night) {
    ctx.fillStyle = 'rgba(190,240,240,0.10)';
    for (let i = 0; i < 5; i++) {
      const x = 560 + i * 150 + Math.sin(t * 0.4 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(x, waterY); ctx.lineTo(x + 52, waterY);
      ctx.lineTo(x + 130, h); ctx.lineTo(x + 40, h);
      ctx.closePath(); ctx.fill();
    }
    // coral silhouettes
    ctx.fillStyle = 'rgba(12,60,80,0.55)';
    for (let i = 0; i < 12; i++) {
      const x = 470 + seeded(i, 31) * 780, ch = 26 + seeded(i, 32) * 54;
      ctx.beginPath();
      ctx.ellipse(x, h - 6, 34 + seeded(i, 33) * 30, ch, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
  if (location.id === 'lagoon') {
    for (let i = 0; i < 46; i++) {
      const x = seeded(i, 41) * w;
      const y = waterY + 16 + seeded(i, 42) * (h - waterY - 40);
      const pulse = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.3 + i * 2.1));
      ctx.fillStyle = `rgba(140,230,210,${pulse * 0.55})`;
      ctx.beginPath(); ctx.arc(x, y, 1.8 + seeded(i, 43) * 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(200,225,245,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 110; i++) {
      const rx = (seeded(i, 51) * 1400 + t * 260) % 1360 - 40;
      const ry = (seeded(i, 52) * 760 + t * 620) % 760;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17); ctx.stroke();
    }
    // rain rings on the surface
    ctx.strokeStyle = 'rgba(220,240,255,0.35)';
    for (let i = 0; i < 26; i++) {
      const rx = seeded(i, 53) * w;
      const ry = waterY + 14 + seeded(i, 54) * (h - waterY - 30);
      const rr = ((t * 26 + i * 13) % 22) + 3;
      ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

export function drawDockAndAngler(ctx, location, phase, t, pose) {
  const { waterY, dockEndX, anglerX } = VIEW;
  const night = phase.id === 'night' || phase.id === 'dusk';
  // shore bank behind the dock
  ctx.fillStyle = phase.id === 'night' ? '#1a2c33' : '#4a6e52';
  ctx.beginPath();
  ctx.moveTo(0, waterY + 44);
  ctx.quadraticCurveTo(120, waterY - 66, 300, waterY - 34);
  ctx.quadraticCurveTo(380, waterY - 18, 430, waterY + 30);
  ctx.lineTo(430, waterY + 90); ctx.lineTo(0, waterY + 90);
  ctx.closePath(); ctx.fill();
  // reeds
  ctx.strokeStyle = phase.id === 'night' ? '#22463c' : '#3f7a4e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const x = 8 + seeded(i, 61) * 400;
    const baseY = waterY + 34 + seeded(i, 62) * 42;
    const sway = Math.sin(t * 1.4 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - 34, x + sway, baseY - 58 - seeded(i, 63) * 26);
    ctx.stroke();
  }
  // dock planks
  const dockY = waterY + 6;
  ctx.fillStyle = '#6e4f32';
  ctx.fillRect(0, dockY, dockEndX, 15);
  ctx.fillStyle = '#8a6a44';
  for (let x = 4; x < dockEndX; x += 34) ctx.fillRect(x, dockY + 2, 28, 5);
  ctx.fillStyle = '#54391f';
  for (const px of [36, 150, 262, 348]) ctx.fillRect(px, dockY + 12, 13, 74);
  // crates, bucket and lantern on the dock
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(52, dockY - 34, 42, 34);
  ctx.strokeStyle = '#54391f'; ctx.lineWidth = 3;
  ctx.strokeRect(52, dockY - 34, 42, 34);
  ctx.beginPath(); ctx.moveTo(52, dockY - 34); ctx.lineTo(94, dockY); ctx.stroke();
  ctx.fillStyle = '#9c4a3a';
  ctx.beginPath();
  ctx.moveTo(196, dockY - 26); ctx.lineTo(228, dockY - 26);
  ctx.lineTo(223, dockY); ctx.lineTo(201, dockY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(160,210,230,0.85)';
  ctx.fillRect(199, dockY - 26, 26, 5);
  // lantern post
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(118, dockY - 108, 7, 108);
  ctx.fillRect(112, dockY - 116, 20, 8);
  const lampGlow = night ? 0.95 : 0.25;
  const lg = ctx.createRadialGradient(122, dockY - 96, 3, 122, dockY - 96, 74);
  lg.addColorStop(0, `rgba(255,196,96,${lampGlow})`);
  lg.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(40, dockY - 180, 170, 170);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(114, dockY - 106, 16, 20);
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2.4;
  ctx.strokeRect(114, dockY - 106, 16, 20);
  // little boat bobbing right of the dock
  const boatY = waterY + 52 + Math.sin(t * 1.15) * 4;
  ctx.save();
  ctx.translate(452, boatY);
  ctx.rotate(Math.sin(t * 1.15 + 0.6) * 0.03);
  ctx.fillStyle = '#8a4a3a';
  ctx.beginPath();
  ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.lineTo(40, 24); ctx.lineTo(-40, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a85f4a';
  ctx.fillRect(-58, -7, 116, 8);
  ctx.fillStyle = '#6e4f32';
  ctx.fillRect(-4, -52, 6, 46);
  ctx.fillStyle = 'rgba(246,238,220,0.95)';
  ctx.beginPath();
  ctx.moveTo(3, -50); ctx.lineTo(3, -12); ctx.lineTo(38, -12);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  drawAngler(ctx, anglerX, dockY, t, pose);
  return { dockY };
}

// pose: { lean, armAngle, rodBend, crouch } — rod tip returned for the line.
export function drawAngler(ctx, x, groundY, t, pose) {
  const bob = Math.sin(t * 2.1) * 1.6;
  const hipY = groundY - 62 + (pose.crouch || 0) * 10 + bob * 0.3;
  const shoulderX = x + (pose.lean || 0) * 16;
  const shoulderY = hipY - 52;
  ctx.lineCap = 'round';
  // legs + boots
  ctx.strokeStyle = '#3a4a5a'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x - 4, hipY); ctx.lineTo(x - 16, groundY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, hipY); ctx.lineTo(x + 24, groundY - 4); ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(x - 26, groundY - 8, 24, 8);
  ctx.fillRect(x + 16, groundY - 8, 26, 8);
  // coat body
  ctx.fillStyle = '#c96f3f';
  ctx.beginPath();
  ctx.moveTo(shoulderX - 17, shoulderY);
  ctx.quadraticCurveTo(shoulderX + 20, shoulderY - 4, shoulderX + 16, hipY + 8);
  ctx.lineTo(x - 14, hipY + 10);
  ctx.quadraticCurveTo(shoulderX - 20, shoulderY + 22, shoulderX - 17, shoulderY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8552c';
  ctx.fillRect(shoulderX - 15, hipY - 6, 32, 7);
  // head + hat
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(shoulderX + 4, shoulderY - 20, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2b544';
  ctx.beginPath();
  ctx.ellipse(shoulderX + 4, shoulderY - 30, 27, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(shoulderX + 2, shoulderY - 38, 16, 11, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26313a';
  ctx.beginPath(); ctx.arc(shoulderX + 12, shoulderY - 20, 2.4, 0, Math.PI * 2); ctx.fill();
  // arms holding the rod grip
  const gripX = shoulderX + 34, gripY = shoulderY + 26;
  ctx.strokeStyle = '#b85f33'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(shoulderX + 8, shoulderY + 8); ctx.lineTo(gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 2, shoulderY + 16); ctx.lineTo(gripX - 14, gripY + 12); ctx.stroke();
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(gripX, gripY, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 14, gripY + 12, 6, 0, Math.PI * 2); ctx.fill();
  // rod: a bending curve from grip to tip
  const rodLen = 252;
  const baseAngle = pose.armAngle ?? -0.72;
  const bend = pose.rodBend || 0;
  const tipX = gripX + Math.cos(baseAngle) * rodLen - bend * 66;
  const tipY = gripY + Math.sin(baseAngle) * rodLen + bend * 88;
  const midX = gripX + Math.cos(baseAngle) * rodLen * 0.55;
  const midY = gripY + Math.sin(baseAngle) * rodLen * 0.55 + bend * 26;
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(gripX - 22, gripY + 16); ctx.lineTo(gripX, gripY); ctx.stroke();
  ctx.strokeStyle = '#7a4e2c'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  // reel
  ctx.fillStyle = '#c9ccd1';
  ctx.beginPath(); ctx.arc(gripX - 8, gripY + 14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6e7a';
  ctx.beginPath(); ctx.arc(gripX - 8, gripY + 14, 4, 0, Math.PI * 2); ctx.fill();
  return { tipX, tipY, gripX, gripY };
}
