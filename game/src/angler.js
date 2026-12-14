// The angler of Amberline Lagoon: an ordinary man in his thirties out
// fishing for the weekend. Clean-shaven, short dark hair under a plain
// baseball cap, hoodie, jeans and sneakers. Fully procedural — sculpted
// head with eyes that blink and track the bobber, jointed fingers
// wrapped around the rod grip, and a two-bone IK solve so both hands
// stay exactly where the rod puts them. No model files, no image
// assets — geometry and canvas textures only.
import { skinTexture, hairTexture, clothTexture } from './textures.js';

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

// ---- sculpted human head, built from scratch ------------------------
// One subdivided sphere displaced by smooth anatomical fields: cranium,
// sloping forehead, brow ridge, eye sockets, cheekbones, cheek hollows,
// a nose that grows out of the face (bridge, tip, wings), lips, a jaw
// narrowing to a rounded chin. Eyes are small balls sunk into the
// sockets under wrapping lids, brows ride the brow ridge, ears sit
// level with eyes-to-nose. Nothing is painted flat and nothing is
// stuck on: profile reads forehead-brow-nose-lips-chin like a person.
const gauss = (v, w) => Math.exp(-(v * v) / (w * w));
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function headGeometry() {
  const geo = new THREE.SphereGeometry(1, 96, 72);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(1.02, 0.99, 0.96);
  const rosy = new THREE.Color(1.08, 0.82, 0.74);
  const shade = new THREE.Color(0.86, 0.8, 0.78);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    // human proportions: taller than wide, deeper than wide
    let x = px * 0.152;
    let y = py * 0.162;
    let z = pz * 0.12;
    const az = Math.abs(z);
    const front = smooth(-0.1, 0.65, px);
    // jaw narrows below the cheekbones, chin tucks slightly back
    const jaw = smooth(-0.02, -0.8, py);
    z *= 1 - jaw * 0.18;
    x -= jaw * Math.max(px, 0) * 0.012;
    // temples pinch in a little, cranium stays full and round
    z *= 1 - gauss(y - 0.1, 0.05) * smooth(0.55, 0.95, Math.abs(pz)) * 0.07;
    // ---- profile fields, front of the face only ----
    let d = 0;
    d -= gauss(y - 0.13, 0.055) * 0.008;                    // forehead slope
    d += gauss(y - 0.075, 0.024) * gauss(az, 0.085) * 0.006; // brow ridge
    d -= gauss(y - 0.035, 0.028) * gauss(az - 0.052, 0.03) * 0.01; // eye sockets
    d += gauss(y - 0.0, 0.045) * gauss(az - 0.09, 0.038) * 0.004; // cheekbones
    d -= gauss(y + 0.055, 0.035) * gauss(az - 0.072, 0.04) * 0.005; // cheek hollows
    // nose: narrow bridge rising to a rounded tip, wings at the base
    d += gauss(z, 0.012) * (gauss(y - 0.045, 0.04) * 0.003
      + gauss(y + 0.018, 0.016) * 0.013);
    d += gauss(az - 0.023, 0.013) * gauss(y + 0.038, 0.016) * 0.01; // wings
    d -= gauss(z, 0.028) * gauss(y + 0.055, 0.012) * 0.006; // under the nose
    // lips and the groove above the chin
    d += gauss(z, 0.042) * gauss(y + 0.078, 0.018) * 0.007;
    d -= gauss(z, 0.038) * gauss(y + 0.1, 0.011) * 0.005;
    d += gauss(z, 0.048) * gauss(y + 0.118, 0.026) * 0.011; // chin
    d -= gauss(y + 0.02, 0.09) * gauss(az, 0.075) * 0.011; // flatter face plane
    z *= 1 + gauss(y + 0.095, 0.032) * smooth(0.45, 0.9, Math.abs(pz)) * 0.09; // jaw angles
    x += front * d;
    x += smooth(0.25, 1, -px) * 0.008; // flatter back of skull
    pos.setXYZ(i, x, y, z);
    // ---- skin tinting: warm base, faint rose on cheeks/nose/ears,
    // soft shadow in sockets, beside the nose and under the lip ----
    tmp.copy(base);
    const roseAmt = front * (gauss(y + 0.03, 0.05) * gauss(az - 0.075, 0.04) * 0.55
      + gauss(z, 0.025) * gauss(y + 0.045, 0.035) * 0.4);
    tmp.lerp(rosy, Math.min(roseAmt, 0.6));
    const shadeAmt = front * (gauss(y - 0.022, 0.032) * gauss(az - 0.052, 0.032) * 0.5
      + gauss(az - 0.032, 0.012) * gauss(y + 0.05, 0.04) * 0.35
      + gauss(z, 0.045) * gauss(y + 0.132, 0.014) * 0.4);
    tmp.lerp(shade, Math.min(shadeAmt, 0.55));
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// One eye sunk into its socket: white ball, brown iris, pupil, catch
// light, upper/lower lids wrapping the ball and a lash line. The lids
// are returned so the pose can blink by sliding the upper lid down.
function buildEye(skinMat, side) {
  const eye = new THREE.Group();
  eye.position.set(0.124, 0.035, side * 0.048);
  eye.rotation.y = side * 0.22; // gaze angled slightly outward, human
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 24, 18),
    std('#f7f2ea', { roughness: 0.32 }));
  white.scale.set(0.55, 0.62, 1.05); // almond: wider than tall
  eye.add(white);
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0094, 24),
    std('#5a3a22', { roughness: 0.25 }));
  iris.position.set(0.0092, 0.0008, 0);
  iris.rotation.y = Math.PI / 2;
  eye.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0039, 18),
    std('#17100b', { roughness: 0.2 }));
  pupil.position.set(0.0097, 0.0008, 0);
  pupil.rotation.y = Math.PI / 2;
  eye.add(pupil);
  const spark = ellipsoid(0.0016, std('#ffffff', { roughness: 0.1 }),
    0.0102, 0.0042, 0.0028, 0.5, 1, 1);
  eye.add(spark);
  // skin lids wrapping the top and bottom of the ball so only an
  // almond of white shows, never a hanging white sphere
  const lidTop = ellipsoid(0.016, skinMat, 0.003, 0.014, 0, 0.42, 0.38, 1.08);
  const lidBot = ellipsoid(0.015, skinMat, 0.0, -0.012, 0, 0.36, 0.26, 1.02);
  eye.add(lidTop);
  // lids are the skin above/below the socket plus the lash line;
  // blinking squashes the whole eye group vertically (see pose)
  const upperLid = new THREE.Group();
  eye.add(upperLid);
  // lash line along the upper lid edge
  const lashPts = [];
  for (let i = 0; i <= 10; i++) {
    const a = -1.05 + (i / 10) * 2.1;
    lashPts.push(V3(0.0125 - Math.abs(Math.sin(a)) * 0.0035,
      0.0075 - Math.abs(a) * 0.0032, Math.sin(a) * 0.0165));
  }
  const lash = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lashPts), 20, 0.0016, 6),
    std('#3a2a1e', { roughness: 0.8 }));
  eye.add(lash);
  eye.userData = { upperLid };
  return eye;
}

// Brow following the brow ridge: a tapered strand tube, thicker at
// the inner end, arching gently and tapering out toward the temple.
function buildBrow(side) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const z = side * (0.018 + t * 0.058);
    const y = 0.082 + Math.sin(t * Math.PI * 0.72) * 0.008 - t * t * 0.005;
    const x = 0.141 - t * t * 0.026 - Math.abs(z) * 0.05;
    pts.push(V3(x, y, z));
  }
  const brow = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0068, 7),
    std('#3c2817', { roughness: 0.95 }));
  brow.scale.y = 0.62; // flattened against the ridge, not a worm
  brow.position.y = 0.024;
  return brow;
}

function buildNaturalHead(mats) {
  const { hair } = mats;
  const head = new THREE.Group();
  const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const skinTex = skinTexture(); skinTex.repeat.set(3, 3);
  const skinMat = new THREE.MeshStandardMaterial({
    color: srgb('#dda077'),
    roughness: 0.74, metalness: 0, vertexColors: true,
  });
  const skinPlain = std(srgb('#d99e72'), { roughness: 0.6 });
  const skull = new THREE.Mesh(headGeometry(), skinMat);
  skull.castShadow = true;
  head.add(skull);
  // nostrils: two soft shadow dots tucked under the nose tip
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.0045, std(srgb('#8a5a3c'), { roughness: 0.8 }),
      0.144, -0.042, side * 0.012, 0.7, 0.55, 1));
  }
  // lips: thin volume, muted rose, mouth line with a very slight smile
  const lipMat = std(srgb('#b06a58'), { roughness: 0.5 });
  const upperLip = ellipsoid(0.018, lipMat, 0.126, -0.06, 0, 0.34, 0.26, 1.5);
  const lowerLip = ellipsoid(0.018, lipMat, 0.125, -0.073, 0, 0.36, 0.32, 1.38);
  head.add(upperLip, lowerLip);
  const mouthPts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, z = -0.031 + t * 0.062;
    mouthPts.push(V3(0.134 - Math.abs(z) * 0.16,
      -0.0665 + Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.0035, z));
  }
  const mouth = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouthPts), 20, 0.0017, 6),
    std(srgb('#7c4636'), { roughness: 0.7 }));
  head.add(mouth);
  // eyes and brows
  const eyes = [buildEye(skinPlain, -1), buildEye(skinPlain, 1)];
  for (const eye of eyes) head.add(eye);
  head.add(buildBrow(-1), buildBrow(1));
  // ears level with eyes-to-nose, inner ear shadow
  for (const side of [-1, 1]) {
    const ear = ellipsoid(0.028, skinPlain, -0.03, 0.0, side * 0.12, 0.42, 1.0, 0.36);
    ear.rotation.x = side * 0.08;
    head.add(ear);
  }
  // neck + trapezius flowing into the hoodie collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.072, 0.16, 24), skinPlain);
  neck.position.set(-0.014, -0.2, 0);
  neck.castShadow = true;
  head.add(neck);
  head.add(ellipsoid(0.07, skinPlain, -0.012, -0.19, 0, 0.95, 0.7, 1.05));
  // short hair following the skull under the cap
  const hairMat = std(srgb('#4c3524'),
    { roughness: 0.95, bumpMap: hair.bumpMap, bumpScale: 0.012, side: THREE.DoubleSide });
  const hairShell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 36, 0, Math.PI * 2, 0, 1.62), hairMat);
  hairShell.scale.set(0.146, 0.178, 0.118);
  hairShell.position.set(-0.02, 0.014, 0);
  hairShell.rotation.z = 0.34;
  hairShell.castShadow = true;
  head.add(hairShell);
  // baseball cap: dome seated on the hair plus a real front peak that
  // reads from the front and the side, tilted gently down
  const capMat = std(srgb('#33465e'), { roughness: 0.92 });
  const brimMat = std(srgb('#2a3a4f'), { roughness: 0.94 });
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 26, 0, Math.PI * 2, 0, 1.52), capMat);
  capDome.scale.set(0.156, 0.112, 0.138);
  capDome.position.set(-0.014, 0.098, 0);
  capDome.castShadow = true;
  head.add(capDome);
  const capBand = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1.02, 0.02, 48, 1, true), brimMat);
  capBand.scale.set(0.158, 1, 0.14);
  capBand.position.set(-0.014, 0.102, 0);
  head.add(capBand);
  const peak = ellipsoid(0.1, brimMat, 0.132, 0.1, 0, 0.98, 0.16, 0.98);
  peak.rotation.z = -0.14;
  head.add(peak);
  const peakEdge = ellipsoid(0.1, capMat, 0.134, 0.108, 0, 0.96, 0.1, 0.96);
  peakEdge.rotation.z = -0.14;
  head.add(peakEdge);
  head.add(ellipsoid(0.018, brimMat, -0.014, 0.2, 0, 1, 0.55, 1));
  for (const a of [-0.85, -0.28, 0.28, 0.85]) {
    head.add(capsuleBetween(
      V3(-0.014 + Math.cos(a) * 0.146, 0.104, Math.sin(a) * 0.138),
      V3(-0.014, 0.194, 0), 0.0032, brimMat));
  }
  // soft face fill so the cap shadow never blacks out the eyes
  const faceFill = new THREE.PointLight(0xffe4c4, 0.12, 4.5, 2);
  faceFill.position.set(1.2, 0.25, 1.4);
  head.add(faceFill);
  head.userData = { eyes, upperLip, lowerLip, mouth };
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
  head.position.set(0.055, 1.085, 0);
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
  // blink every few seconds by sliding the upper lids down over the
  // eyes; a catch lifts the mouth corners a touch, a hard fight only
  // narrows the lids — brows stay level, never angry
  const blinkPhase = (t % 3.7) / 3.7;
  const blinkAmt = blinkPhase > 0.955
    ? Math.sin((blinkPhase - 0.955) / 0.045 * Math.PI) : 0;
  const lidAmt = Math.max(blinkAmt, tense ? 0.28 : 0);
  for (const eye of head.userData.eyes) {
    eye.scale.y = 1 - lidAmt * 0.88;
  }
  const smileAmt = view.state === 'caught' ? 1 : 0;
  head.userData.mouth.position.y = smileAmt * 0.0022;
  head.userData.mouth.scale.z = 1 + smileAmt * 0.14;
  head.userData.lowerLip.position.y = -0.073 - smileAmt * 0.0015;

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
