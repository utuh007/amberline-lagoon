// The angler of Amberline Lagoon: an ordinary man in his thirties out
// fishing for the weekend. Clean-shaven, short dark hair under a plain
// baseball cap, hoodie, jeans and sneakers. Fully procedural — sculpted
// head with eyes that blink and track the bobber, jointed fingers
// wrapped around the rod grip, and a two-bone IK solve so both hands
// stay exactly where the rod puts them. No model files, no image
// assets — geometry and canvas textures only.
import { skinTexture, hairTexture, clothTexture, faceTexture } from './textures.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign(
    { color, roughness: 0.85, metalness: 0.02 }, opts));
}
function ellipsoid(r, material, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
function capsuleBetween(a, b, r, material) {
  const dir = V3(0, 0, 0).subVectors(b, a);
  const len = Math.max(dir.length() - r * 0.6, 0.02);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  return m;
}
function limbMesh(rTop, rBottom, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, 1, 16), material);
  m.castShadow = true;
  return m;
}
function aimLimb(mesh, a, b) {
  const dir = V3(0, 0, 0).subVectors(b, a);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.scale.set(1, dir.length(), 1);
  mesh.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
}
function box(w, h, d, material, x, y, z, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.z = rz;
  m.castShadow = true;
  return m;
}

// One detailed hand. Local +X is the rod axis: four jointed fingers curl
// around the grip as torus arcs, the thumb braces the far side, nails
// sit on the finger backs and the palm pads the cork.
function buildHand(skin, side) {
  const hand = new THREE.Group();
  const palm = ellipsoid(0.098, skin, 0, 0.05, 0, 1.4, 0.78, 1.12);
  hand.add(palm);
  const knuckle = ellipsoid(0.08, skin, 0.015, 0.095, 0, 1.35, 0.66, 1.18);
  hand.add(knuckle);
  const nailMat = std('#e8c8b0', { roughness: 0.35 });
  const fingerLen = [0.052, 0.06, 0.056, 0.044];
  for (let i = 0; i < 4; i++) {
    const fx = -0.055 + i * 0.037;
    const curl = new THREE.Mesh(
      new THREE.TorusGeometry(0.066, 0.024 - i * 0.0014, 9, 18, 4.15), skin);
    curl.position.set(fx, 0, 0);
    curl.rotation.y = Math.PI / 2;
    curl.rotation.x = side > 0 ? 2.25 : 2.25 + Math.PI;
    curl.castShadow = true;
    hand.add(curl);
    // fingertip pad + nail where the curl ends on top of the grip
    const tip = ellipsoid(0.02, skin, fx, 0.062, side * 0.028, 0.9, 0.8, 1.15);
    hand.add(tip);
    const nail = ellipsoid(0.014, nailMat, fx, 0.082, side * 0.03, 0.95, 0.42, 1.25);
    hand.add(nail);
    void fingerLen;
  }
  // thumb: two segments bracing the near side of the grip
  const thumbBase = V3(0.075, 0.03, side * 0.055);
  const thumbMid = V3(0.045, -0.045, side * 0.075);
  const thumbTip = V3(-0.01, -0.07, side * 0.045);
  hand.add(capsuleBetween(thumbBase, thumbMid, 0.024, skin));
  hand.add(capsuleBetween(thumbMid, thumbTip, 0.02, skin));
  hand.add(ellipsoid(0.013, nailMat, thumbTip.x, thumbTip.y + 0.014, thumbTip.z, 1, 0.45, 1.2));
  // wrist blending into the cuff
  const wrist = ellipsoid(0.062, skin, -0.115, 0.06, 0, 1.3, 0.9, 1);
  hand.add(wrist);
  hand.scale.setScalar(1.22); // adult hand, readable at screenshot size
  return hand;
}

// ---- painted human head ----------------------------------------------
// A slim UV-mapped ellipsoid carrying a procedurally painted face
// texture (see faceTexture): almond eyes, brows, nose shading and lips
// are paint, not geometry, so nothing bulges, stretches sideways or
// turns into a snout. The geometry only shapes the skull — forehead,
// cheekbones, a jaw narrowing to the chin and the faintest nose bump
// under the painted shading. Blink, focus and smile swap the texture.
const gauss = (v, w) => Math.exp(-(v * v) / (w * w));
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function headGeometry() {
  const geo = new THREE.SphereGeometry(1, 72, 54);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    // slimmer than a ball: depth, height, then a narrower width
    let x = px * 0.156;
    let y = py * 0.204;
    let z = pz * 0.131;
    // jaw and chin narrow below the cheekbones, cranium stays full
    const jaw = smooth(-0.05, -0.85, py);
    z *= 1 - jaw * 0.17;
    x -= jaw * Math.max(px, 0) * 0.01; // chin tucks back a touch
    const front = smooth(-0.05, 0.72, px);
    const az = Math.abs(z);
    // gentle forehead slope, cheekbones, and a very small nose bump
    // (the painted shading does the rest — no snout)
    x -= front * gauss(y - 0.13, 0.075) * 0.008;
    x += front * gauss(y + 0.01, 0.042) * gauss(az - 0.088, 0.045) * 0.005;
    x += front * gauss(z, 0.02) * (gauss(y - 0.04, 0.05) * 0.003
      + gauss(y + 0.04, 0.026) * 0.011);
    // flatten the back of the skull a touch
    x += smooth(0.3, 1, -px) * 0.01;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildNaturalHead(mats) {
  const { hair } = mats;
  const head = new THREE.Group();
  const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const skinPlain = std(srgb('#d99e72'), { roughness: 0.62 });
  // one painted face per mood; pose swaps the map for blink/smile
  const faceMaps = {
    calm: faceTexture('calm'),
    blink: faceTexture('blink'),
    focus: faceTexture('focus'),
    smile: faceTexture('smile'),
  };
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceMaps.calm, roughness: 0.58, metalness: 0,
  });
  const skull = new THREE.Mesh(headGeometry(), faceMat);
  skull.castShadow = true;
  head.add(skull);
  // neck tapering into the hoodie collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.074, 0.15, 24), skinPlain);
  neck.position.set(-0.012, -0.235, 0);
  neck.castShadow = true;
  head.add(neck);
  head.add(ellipsoid(0.066, skinPlain, -0.01, -0.185, 0, 0.95, 0.72, 1.0));
  // small ears close to the skull, level with eyes-to-nose
  for (const side of [-1, 1]) {
    const ear = ellipsoid(0.027, skinPlain, -0.014, -0.014, side * 0.124, 0.42, 1.0, 0.4);
    ear.rotation.x = side * 0.1;
    head.add(ear);
  }
  // short hair following the skull under the cap: shell, nape and
  // sideburns, hairline clear of the forehead
  const hairMat = std(srgb('#4c3524'),
    { roughness: 0.95, bumpMap: hair.bumpMap, bumpScale: 0.01, side: THREE.DoubleSide });
  const hairShell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 36, 0, Math.PI * 2, 0, 1.55), hairMat);
  hairShell.scale.set(0.155, 0.21, 0.137);
  hairShell.position.set(-0.016, 0.026, 0);
  hairShell.rotation.z = 0.3; // edge drops at the back, rises at the front
  hairShell.castShadow = true;
  head.add(hairShell);
  head.add(ellipsoid(0.09, hairMat, -0.098, -0.045, 0, 0.72, 0.92, 0.86));
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.016, hairMat, -0.008, 0.01, side * 0.124, 0.42, 0.8, 0.3));
  }
  // baseball cap sitting on the hair, peak clear of the eyes so its
  // shadow never darkens them
  const capMat = std(srgb('#33465e'), { roughness: 0.92 });
  const brimMat = std(srgb('#2a3a4f'), { roughness: 0.94 });
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 26, 0, Math.PI * 2, 0, 1.5), capMat);
  capDome.scale.set(0.166, 0.142, 0.15);
  capDome.position.set(-0.012, 0.084, 0);
  capDome.castShadow = true;
  head.add(capDome);
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(
    0.104, 0.104, 0.009, 28, 1, false, Math.PI / 2 - 0.9, 1.8), brimMat);
  peak.position.set(0.144, 0.096, 0);
  peak.scale.set(1.26, 1, 1);
  peak.rotation.z = -0.08;
  peak.castShadow = true;
  head.add(peak);
  head.add(ellipsoid(0.019, brimMat, -0.012, 0.222, 0, 1, 0.55, 1));
  for (const a of [-0.85, -0.28, 0.28, 0.85]) {
    head.add(capsuleBetween(
      V3(-0.012 + Math.cos(a) * 0.15, 0.1, Math.sin(a) * 0.14),
      V3(-0.012, 0.214, 0), 0.0035, brimMat));
  }
  const faceFill = new THREE.PointLight(0xffe4c4, 0.1, 4.5, 2);
  faceFill.position.set(1.2, 0.3, 1.5);
  head.add(faceFill);
  head.userData = { faceMat, faceMaps, mood: 'calm' };
  return head;
}

// Full figure. Feet at local y=0, facing +X, camera side is +Z. The
// torso group pivots at the hips so lean/cast swing read through the
// spine; arms are separate IK chains re-aimed every frame.
export function buildHumanAngler() {
  const skinTex = skinTexture(); skinTex.repeat.set(2, 2);
  const hairTex = hairTexture(); hairTex.repeat.set(2, 2);
  // weekend-casual clothes: slate-blue hoodie over a white tee, faded
  // jeans, grey sneakers and a plain navy baseball cap
  const jacketTex = clothTexture('#4a6b7c'); jacketTex.repeat.set(5, 5);
  const pantsTex = clothTexture('#41536e'); pantsTex.repeat.set(4, 4);
  const grayTex = clothTexture('#d9d9d9'); grayTex.repeat.set(4, 4);
  const mats = {
    skin: std('#ffffff', { map: skinTex, bumpMap: skinTex, bumpScale: 0.08, roughness: 0.78 }),
    skinDark: std('#e8c0a0', { map: skinTex, roughness: 0.62 }),
    hair: std('#4a3826', { map: hairTex, bumpMap: hairTex, bumpScale: 0.25, roughness: 0.94 }),
    cap: std('#2e4057', { map: grayTex, bumpMap: grayTex, bumpScale: 0.08, roughness: 0.9 }),
    capBrim: std('#24344a', { map: grayTex, roughness: 0.92 }),
    jacket: std('#ffffff', { map: jacketTex, bumpMap: jacketTex, bumpScale: 0.1, roughness: 0.9 }),
    jacketDark: std('#37505f', { map: grayTex, bumpMap: grayTex, bumpScale: 0.14, roughness: 0.92 }),
    shirt: std('#f2efe6', { map: grayTex, roughness: 0.92 }),
    pants: std('#ffffff', { map: pantsTex, bumpMap: pantsTex, bumpScale: 0.1, roughness: 0.92 }),
    pantsDark: std('#31415a', { map: grayTex, bumpMap: grayTex, bumpScale: 0.1, roughness: 0.94 }),
    boot: std('#8b8f94', { map: grayTex, roughness: 0.85 }), // grey sneaker upper
    bootSole: std('#f0ede4', { roughness: 0.7 }), // white sneaker sole
    leather: std('#5f4228', { roughness: 0.62 }),
    metal: std('#c9ccd1', { metalness: 0.85, roughness: 0.28 }),
    buff: std('#d8d2c2', { map: grayTex, roughness: 0.95 }), // hoodie drawstrings
  };
  mats.skin.color.setRGB(1.06, 0.98, 0.9); // warm healthy skin, features still readable
  const angler = new THREE.Group();

  // ---- legs: jeans thigh and calf with knees, sneakers at the ankle
  function leg(side, hip, knee, ankle, toeYaw) {
    const g = new THREE.Group();
    g.add(capsuleBetween(hip, knee, 0.148, mats.pants)); // jeans thigh
    g.add(ellipsoid(0.124, mats.pants, knee.x, knee.y, knee.z, 1.02, 0.95, 0.98));
    g.add(capsuleBetween(knee, ankle, 0.108, mats.pants)); // calf in jeans leg
    // jeans front pocket stitching on the outer hip
    const pocket = box(0.2, 0.16, 0.045, mats.pantsDark,
      hip.x + 0.08, hip.y - 0.1, side * 0.24);
    g.add(pocket);
    // knee crease shading + rolled jeans cuff above the sneaker
    g.add(ellipsoid(0.07, mats.pantsDark, knee.x - 0.07, knee.y - 0.06, knee.z, 0.8, 0.6, 1));
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.132, 0.09, 16), mats.pantsDark);
    cuff.position.set(ankle.x, ankle.y + 0.1, ankle.z);
    cuff.castShadow = true;
    g.add(cuff);
    // sneaker: ankle collar, upper, toe cap, white sole, laces
    const boot = new THREE.Group();
    boot.position.copy(ankle);
    boot.rotation.y = toeYaw;
    const collarShoe = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.16, 16), mats.boot);
    collarShoe.position.y = 0.02;
    collarShoe.castShadow = true;
    boot.add(collarShoe);
    const foot = ellipsoid(0.14, mats.boot, 0.09, -0.055, 0, 1.8, 0.62, 0.86);
    boot.add(foot);
    boot.add(ellipsoid(0.09, mats.bootSole, 0.29, -0.075, 0, 1.15, 0.6, 0.92)); // toe cap
    boot.add(box(0.48, 0.07, 0.21, mats.bootSole, 0.1, -0.135, 0)); // white sole
    for (let i = 0; i < 4; i++) {
      boot.add(capsuleBetween(V3(0.0 + i * 0.055, 0.03 - i * 0.014, -0.05),
        V3(0.025 + i * 0.055, 0.04 - i * 0.014, 0.05), 0.011, mats.bootSole));
    }
    g.add(boot);
    return g;
  }
  // staggered athletic stance: front knee bent and braced, weight
  // settled into the back leg, hips turned slightly toward the water
  angler.add(leg(1, V3(-0.02, 1.0, 0.15), V3(0.23, 0.55, 0.2), V3(0.32, 0.17, 0.25), -0.16));
  angler.add(leg(-1, V3(-0.05, 1.0, -0.15), V3(-0.27, 0.54, -0.21), V3(-0.39, 0.17, -0.28), 0.22));

  // ---- torso pivoting at the hips
  const torso = new THREE.Group();
  torso.position.y = 0.98;
  const pelvis = ellipsoid(0.24, mats.pants, -0.02, 0.05, 0, 0.94, 0.8, 1.24);
  torso.add(pelvis);
  const abdomen = ellipsoid(0.238, mats.jacket, 0.01, 0.3, 0, 0.96, 1.06, 1.18);
  torso.add(abdomen);
  const chest = ellipsoid(0.262, mats.jacket, 0.03, 0.58, 0, 0.97, 1.03, 1.3);
  torso.add(chest);
  // hood resting behind the neck and shoulders
  const hood = ellipsoid(0.2, mats.jacketDark, -0.16, 0.78, 0, 0.72, 0.85, 1.25);
  torso.add(hood);
  for (const side of [-1, 1]) { // pectorals + broad deltoid shoulder caps
    torso.add(ellipsoid(0.125, mats.jacket, 0.19, 0.6, side * 0.15, 0.72, 0.98, 1.02));
    torso.add(ellipsoid(0.145, mats.jacketDark, 0.01, 0.77, side * 0.325, 1.02, 0.98, 1.02));
    // side seam stitching running down the jacket flank
    torso.add(capsuleBetween(V3(0.1, 0.72, side * 0.315), V3(0.08, 0.14, side * 0.29),
      0.013, mats.jacketDark));
  }
  const back = ellipsoid(0.23, mats.jacketDark, -0.12, 0.52, 0, 0.66, 1.22, 1.16);
  torso.add(back);
  // white tee showing at the neckline of the hoodie
  const shirtV = ellipsoid(0.13, mats.shirt, 0.2, 0.72, 0, 0.6, 0.9, 0.78);
  torso.add(shirtV);
  // kangaroo pocket across the belly, the everyday hoodie giveaway
  const kangaroo = box(0.09, 0.24, 0.4, mats.jacketDark, 0.235, 0.2, 0);
  torso.add(kangaroo);
  for (const side of [-1, 1]) {
    const opening = box(0.05, 0.2, 0.07, mats.jacket, 0.26, 0.24, side * 0.19, side * 0.5);
    torso.add(opening);
    // drawstrings hanging from the hood neckline
    torso.add(capsuleBetween(V3(0.24, 0.8, side * 0.06), V3(0.275, 0.58, side * 0.075),
      0.013, mats.buff));
    torso.add(ellipsoid(0.02, mats.metal, 0.275, 0.56, side * 0.075, 0.8, 1.2, 0.8));
  }
  // soft hoodie neckline ribbing around the tee
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.045, 9, 22), mats.jacketDark);
  collar.position.set(0.02, 0.86, 0);
  collar.rotation.x = Math.PI / 2 - 0.32;
  collar.scale.set(1, 1.15, 1);
  collar.castShadow = true;
  torso.add(collar);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.272, 0.13, 22), mats.jacketDark);
  hem.position.y = 0.06;
  hem.scale.z = 1.18;
  hem.castShadow = true;
  torso.add(hem);
  // jeans waistband with a plain belt and buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.268, 0.075, 22), mats.leather);
  belt.position.y = -0.03;
  belt.scale.z = 1.18;
  torso.add(belt);
  torso.add(box(0.04, 0.07, 0.12, mats.metal, 0.255, -0.03, 0));
  // neck and trapezius into the hoodie shoulders
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.2, 16),
    std(new THREE.Color('#c98f66').convertSRGBToLinear(), { roughness: 0.62 }));
  neck.position.set(0.035, 0.9, 0);
  neck.castShadow = true;
  torso.add(neck);
  for (const side of [-1, 1]) {
    torso.add(capsuleBetween(V3(0.02, 0.98, side * 0.05), V3(-0.02, 0.78, side * 0.31),
      0.082, mats.jacket)); // trapezius into the broad shoulders
  }
  const head = buildNaturalHead(mats);
  head.position.set(0.055, 1.13, 0);
  head.rotation.y = -0.78; // friendly three-quarter turn toward the camera
  head.scale.set(1.04, 1.02, 1.04); // natural head size, still readable
  torso.add(head);
  angler.add(torso);

  // ---- arms: IK chains with deltoid, sleeve, cuff, detailed hands
  const arms = {};
  for (const side of [-1, 1]) {
    // hoodie sleeves: only the hand itself is skin
    const upper = limbMesh(0.1, 0.132, mats.jacket);
    const fore = limbMesh(0.072, 0.098, mats.jacket);
    const elbowPad = ellipsoid(0.1, mats.jacketDark, 0, 0, 0, 1, 1, 1);
    const cuff = limbMesh(0.088, 0.1, mats.jacketDark);
    const hand = buildHand(mats.skin, side);
    angler.add(upper, fore, elbowPad, cuff, hand);
    arms[side > 0 ? 'near' : 'far'] = { upper, fore, elbowPad, cuff, hand, side };
  }
  angler.userData = { torso, head, chest, abdomen, arms, mats };
  return angler;
}

// Two-bone IK: elbow placed by the law of cosines, pole pointing down,
// back and out so the arm bends like a human arm, never a hinge doll.
function solveElbow(shoulder, target, upperLen, foreLen, pole) {
  const toTarget = V3(0, 0, 0).subVectors(target, shoulder);
  const dist = Math.min(toTarget.length(), upperLen + foreLen - 0.015);
  const dir = toTarget.normalize();
  const a = (upperLen * upperLen - foreLen * foreLen + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(upperLen * upperLen - a * a, 0.0001));
  const poleDir = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return shoulder.clone().addScaledVector(dir, a).addScaledVector(poleDir, h);
}

// Pose the figure for one frame. gripWorld/buttWorld/crankWorld are world
// points on the rod; rodDir is the rod's world direction. The near hand
// owns the grip, the far hand cranks the reel while reeling and braces
// the butt otherwise. Head tracks the action, eyes blink, chest breathes.
export function poseHumanAngler(angler, view, gripWorld, buttWorld, crankWorld, rodDir) {
  const t = view.t;
  const pose = view.pose;
  const { torso, head, chest, abdomen, arms } = angler.userData;
  const charging = view.state === 'charging';
  const reeling = view.state === 'reeling';
  const tense = reeling && view.reel && view.reel.tension > 68;
  angler.rotation.z = -pose.lean * 0.13;
  angler.rotation.y = charging ? -view.charge * 0.22 : reeling ? 0.06 : Math.sin(t * 0.4) * 0.03;
  angler.position.y = 1.09 - pose.crouch * 0.13 + Math.sin(t * 1.9) * 0.012;
  torso.rotation.z = -pose.lean * 0.19 + (charging ? -view.charge * 0.16 : 0)
    + Math.sin(t * 1.9) * 0.01;
  torso.rotation.y = charging ? -view.charge * 0.34 : reeling ? 0.1 : Math.sin(t * 0.5) * 0.04;
  // breathing chest and a weight shift through the hips
  const breath = 1 + Math.sin(t * 1.9) * 0.022;
  chest.scale.set(0.97 * breath, 1.03, 1.3 * breath);
  abdomen.scale.set(0.96 * breath, 1.06, 1.18 * breath);
  // head: look toward bobber/fish (right and down), snap up on the bite
  const lookDown = view.state === 'waiting' || reeling ? 0.3 : view.state === 'bite' ? -0.05 : 0.12;
  head.rotation.y = -0.78 + Math.sin(t * 0.7) * 0.07 + (reeling ? 0.18 : 0);
  head.rotation.z = -lookDown + (tense ? Math.sin(t * 26) * 0.012 : 0);
  head.rotation.x = Math.sin(t * 0.9) * 0.03;
  // blink every few seconds by swapping the painted face; a catch
  // smiles, a hard fight focuses — brows stay level, never angry
  const blinkPhase = (t % 3.7) / 3.7;
  const blinking = blinkPhase > 0.962;
  const mood = blinking ? 'blink'
    : view.state === 'caught' ? 'smile'
    : tense ? 'focus' : 'calm';
  if (head.userData.mood !== mood) {
    head.userData.mood = mood;
    head.userData.faceMat.map = head.userData.faceMaps[mood];
    head.userData.faceMat.needsUpdate = true;
  }

  angler.updateMatrixWorld(true);
  const cranking = reeling && view.holding;
  const targets = {
    near: gripWorld.clone(),
    far: cranking ? crankWorld.clone() : buttWorld.clone(),
  };
  for (const arm of Object.values(arms)) {
    const shoulderWorld = torso.localToWorld(V3(0.01, 0.77, arm.side * 0.35));
    const target = targets[arm.side > 0 ? 'near' : 'far'];
    const pole = V3(-0.55, -1, arm.side * 0.75);
    const elbowWorld = solveElbow(shoulderWorld, target, 0.44, 0.42, pole);
    const shoulder = angler.worldToLocal(shoulderWorld.clone());
    const elbow = angler.worldToLocal(elbowWorld.clone());
    const wrist = angler.worldToLocal(target.clone());
    aimLimb(arm.upper, shoulder, elbow);
    aimLimb(arm.fore, elbow, wrist.clone().lerp(elbow, 0.14));
    arm.elbowPad.position.copy(elbow);
    aimLimb(arm.cuff, elbow.clone().lerp(wrist, 0.8), wrist.clone().lerp(elbow, 0.1));
    // hand wraps the rod: local +X along the rod, palm over the grip;
    // the cranking hand instead cups the knob and rolls with it
    arm.hand.position.copy(wrist);
    const rodLocal = rodDir.clone().transformDirection(
      new THREE.Matrix4().copy(angler.matrixWorld).invert());
    arm.hand.quaternion.setFromUnitVectors(V3(1, 0, 0), rodLocal.normalize());
    if (cranking && arm.side < 0) arm.hand.rotateX(t * 13);
  }
}
