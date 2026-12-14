// The human angler of Amberline Lagoon. A fully procedural adult figure
// at roughly seven-and-a-half heads tall: sculpted head with eyes that
// blink and track the bobber, strand-textured hair and beard, jointed
// fingers wrapped around the rod grip, layered outdoor clothing and a
// two-bone IK solve so both hands stay exactly where the rod puts them.
// No model files, no image assets — geometry and canvas textures only.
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

// Friendly sculpted head turned three-quarter toward the camera: bright
// warm skin, relaxed straight brows, normal brown eyes with visible
// whites, a gentle smile and a short neat brown beard hugging the jaw.
// Deliberately soft and kind — nothing dark, pointed or severe.
function buildHead(mats) {
  const { skin, skinDark, hair, straw, strawBand } = mats;
  // solid warm brown for beard/moustache/sideburns: strand texture blew
  // out white under the face light and read as a pale goatee
  const beardMat = std('#6e5138', { roughness: 0.96 });
  const head = new THREE.Group();
  const skull = ellipsoid(0.168, skin, -0.012, 0.035, 0, 0.98, 1.06, 0.92);
  head.add(skull);
  const face = ellipsoid(0.15, skin, 0.038, -0.012, 0, 0.94, 1.02, 0.9);
  head.add(face);
  const jaw = ellipsoid(0.114, skin, 0.045, -0.128, 0, 1.02, 0.8, 0.88);
  head.add(jaw);
  const chin = ellipsoid(0.042, skin, 0.1, -0.162, 0, 0.95, 0.8, 0.9); // tucked inside the beard
  head.add(chin);
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.058, skin, 0.1, -0.038, side * 0.1, 0.92, 0.82, 0.76)); // soft cheek
    // gentle rosy blush, light and diffuse — healthy, never sunburnt
    head.add(ellipsoid(0.042, std('#e8a184', { roughness: 0.7 }),
      0.126, -0.058, side * 0.09, 0.5, 0.8, 0.9));
    const ear = ellipsoid(0.042, skin, -0.028, -0.01, side * 0.148, 0.55, 1, 0.72);
    head.add(ear);
    const earInner = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 6, 14, 4.2), skinDark);
    earInner.position.set(-0.02, -0.005, side * 0.168);
    earInner.rotation.y = side > 0 ? 0.25 : Math.PI - 0.25;
    head.add(earInner);
    // short neat sideburn, brown, ending above the jaw
    const burn = ellipsoid(0.04, beardMat, 0.005, -0.07, side * 0.134, 0.68, 1.25, 0.46);
    head.add(burn);
  }
  // soft brow area + friendly rounded nose, no sharp bridge or point
  const browRidge = ellipsoid(0.088, skin, 0.126, 0.064, 0, 0.58, 0.44, 1.4);
  head.add(browRidge);
  const bridge = capsuleBetween(V3(0.14, 0.052, 0), V3(0.178, -0.028, 0), 0.027, skin);
  head.add(bridge);
  head.add(ellipsoid(0.036, std('#eab088', { roughness: 0.62 }), 0.186, -0.042, 0, 1.02, 0.88, 0.96));
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.022, skin, 0.162, -0.06, side * 0.03, 0.95, 0.7, 0.85));
    head.add(ellipsoid(0.0075, std('#8a5f42', { roughness: 0.7 }), 0.176, -0.07, side * 0.019, 1, 0.6, 1));
  }
  // natural lips in a gentle resting smile: corners lifted, mouth
  // clearly visible above the short beard, never a tense dark line
  const lipMat = std('#b96a58', { roughness: 0.6 });
  const upperLip = ellipsoid(0.031, lipMat, 0.148, -0.104, 0, 0.72, 0.48, 1.55);
  const lowerLip = ellipsoid(0.03, lipMat, 0.147, -0.129, 0, 0.76, 0.58, 1.38);
  const mouthLine = box(0.011, 0.006, 0.082, std('#8f5540', { roughness: 0.7 }), 0.163, -0.117, 0);
  head.add(upperLip, lowerLip, mouthLine);
  for (const side of [-1, 1]) { // lifted smile corners + soft cheek crease
    head.add(ellipsoid(0.013, lipMat, 0.148, -0.108, side * 0.052, 0.8, 0.7, 1.1));
    head.add(capsuleBetween(V3(0.15, -0.088, side * 0.045), V3(0.142, -0.112, side * 0.062),
      0.006, std('#d99e72', { roughness: 0.75 })));
  }
  // eyes: white, iris, pupil, catch light, blinking upper lid, brow
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(0.148, 0.028, side * 0.062);
    eye.rotation.y = side * 0.34;
    const white = ellipsoid(0.031, std('#fdfaf2', { roughness: 0.22 }), 0, 0, 0, 0.7, 0.9, 1.08);
    eye.add(white);
    // warm brown iris of normal size: plenty of white shows around it,
    // so the eye reads calm and human, never dark or staring
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 18),
      std('#6e4423', { roughness: 0.18 }));
    iris.position.set(0.0215, 0.001, 0);
    iris.rotation.y = Math.PI / 2;
    eye.add(iris);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.006, 14),
      std('#2e1c10', { roughness: 0.16 }));
    pupil.position.set(0.0228, 0.001, 0);
    pupil.rotation.y = Math.PI / 2;
    eye.add(pupil);
    const glint = ellipsoid(0.0042, std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.75 }),
      0.0235, 0.008, 0.006, 0.6, 1, 1);
    eye.add(glint);
    const lid = ellipsoid(0.032, skin, -0.002, 0.019, 0, 0.76, 0.56, 1.05);
    eye.add(lid);
    const lash = box(0.007, 0.0045, 0.05, std('#7a5a3c', { roughness: 0.9 }), 0.017, 0.021, 0);
    eye.add(lash);
    head.add(eye);
    // straight, relaxed, mid-brown brow sitting level — the opposite of
    // an angry slant: inner end no lower than the outer end
    const brow = capsuleBetween(
      V3(0.15, 0.09, side * 0.028), V3(0.142, 0.09, side * 0.102), 0.0125,
      std('#634832', { roughness: 0.95 }));
    head.add(brow);
    eyes.push({ eye, lid, brow, side });
  }
  // neat brown hair at the back and sides, escaping under the hat brim
  const hairBack = ellipsoid(0.17, hair, -0.05, 0.05, 0, 0.92, 1.04, 0.93);
  head.add(hairBack);
  const hairNape = ellipsoid(0.105, hair, -0.1, -0.1, 0, 0.82, 1.05, 0.92);
  head.add(hairNape);
  // short trimmed beard: a thin rounded shell along the jaw only, chin
  // rounded with NO point, mouth and cheeks fully clear above it
  const beard = ellipsoid(0.114, beardMat, 0.058, -0.168, 0, 0.98, 0.86, 0.94);
  head.add(beard);
  const beardChin = ellipsoid(0.07, beardMat, 0.102, -0.222, 0, 1, 0.9, 0.96); // rounded, never pointed
  head.add(beardChin);
  const moustacheMat = beardMat;
  for (const side of [-1, 1]) {
    const moustache = capsuleBetween(
      V3(0.156, -0.094, side * 0.005), V3(0.142, -0.104, side * 0.048), 0.0105, moustacheMat);
    head.add(moustache);
  }
  // woven straw hat: dished brim, domed crown, band and chin cord
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.3, 0.026, 30), straw);
  brim.position.set(0.005, 0.175, 0);
  brim.rotation.z = -0.07;
  brim.castShadow = true;
  head.add(brim);
  const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.012, 7, 34), straw);
  brimEdge.position.copy(brim.position);
  brimEdge.rotation.x = Math.PI / 2;
  brimEdge.rotation.y = 0.07;
  head.add(brimEdge);
  const crown = ellipsoid(0.185, straw, -0.01, 0.2, 0, 1, 0.72, 0.94);
  head.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.196, 0.062, 26), strawBand);
  band.position.set(-0.008, 0.168, 0);
  band.scale.z = 0.94;
  head.add(band);
  for (const side of [-1, 1]) {
    head.add(capsuleBetween(V3(-0.02, 0.14, side * 0.17), V3(0.05, -0.16, side * 0.1),
      0.007, strawBand));
  }
  // gentle warm fill from the camera side, far enough out that it lifts
  // the hat-brim shadow without blowing the mouth and beard to white
  const faceFill = new THREE.PointLight(0xffe0bc, 0.35, 4.5, 2);
  faceFill.position.set(1.15, 0.35, 1.45);
  head.add(faceFill);
  head.userData = { eyes, mouthLine, upperLip, lowerLip };
  return head;
}

// Full figure. Feet at local y=0, facing +X, camera side is +Z. The
// torso group pivots at the hips so lean/cast swing read through the
// spine; arms are separate IK chains re-aimed every frame.
export function buildHumanAngler() {
  const skinTex = skinTexture(); skinTex.repeat.set(2, 2);
  const hairTex = hairTexture(); hairTex.repeat.set(2, 2);
  // olive field jacket: unmistakably clothing against warm skin, with
  // dark shoulder panels, rust buff and khaki cargo trousers below
  const jacketTex = clothTexture('#5f6b38'); jacketTex.repeat.set(5, 5);
  const pantsTex = clothTexture('#6a6747'); pantsTex.repeat.set(4, 4);
  const grayTex = clothTexture('#d9d9d9'); grayTex.repeat.set(4, 4);
  const mats = {
    skin: std('#ffffff', { map: skinTex, bumpMap: skinTex, bumpScale: 0.08, roughness: 0.78 }),
    skinDark: std('#e8c0a0', { map: skinTex, roughness: 0.62 }),
    hair: std('#ffffff', { map: hairTex, bumpMap: hairTex, bumpScale: 0.25, roughness: 0.94 }),
    straw: std('#e8c078', { map: clothTexture('#e8b85a'), bumpMap: grayTex, bumpScale: 0.5, roughness: 0.9 }),
    strawBand: std('#7a3a2c', { map: grayTex, roughness: 0.88 }),
    jacket: std('#ffffff', { map: jacketTex, bumpMap: jacketTex, bumpScale: 0.1, roughness: 0.88 }),
    jacketDark: std('#2c351f', { map: grayTex, bumpMap: grayTex, bumpScale: 0.14, roughness: 0.92 }),
    shirt: std('#e8e0cc', { map: grayTex, roughness: 0.92 }),
    pants: std('#ffffff', { map: pantsTex, bumpMap: pantsTex, bumpScale: 0.1, roughness: 0.92 }),
    pantsDark: std('#4c4a33', { map: grayTex, bumpMap: grayTex, bumpScale: 0.1, roughness: 0.94 }),
    boot: std('#1c2b20', { roughness: 0.58 }), // dark green wader rubber
    bootSole: std('#241a12', { roughness: 0.8 }),
    leather: std('#5f4228', { roughness: 0.62 }),
    metal: std('#c9ccd1', { metalness: 0.85, roughness: 0.28 }),
    buff: std('#a84e2e', { map: grayTex, roughness: 0.95 }),
  };
  mats.skin.color.setRGB(1.06, 0.98, 0.9); // warm healthy skin, features still readable
  const angler = new THREE.Group();

  // ---- legs: thigh and calf with knees, cargo pockets, wader boots
  function leg(side, hip, knee, ankle, toeYaw) {
    const g = new THREE.Group();
    g.add(capsuleBetween(hip, knee, 0.152, mats.pants)); // thick cargo thigh
    g.add(ellipsoid(0.128, mats.pants, knee.x, knee.y, knee.z, 1.02, 0.95, 0.98));
    g.add(capsuleBetween(knee, ankle, 0.118, mats.pants)); // calf in trouser leg
    // cargo pocket with flap and button on the outer thigh
    const pocket = box(0.23, 0.27, 0.07, mats.pantsDark,
      (hip.x + knee.x) / 2 + 0.02, (hip.y + knee.y) / 2, side * 0.285);
    g.add(pocket);
    g.add(box(0.24, 0.08, 0.075, mats.pants, pocket.position.x, pocket.position.y + 0.15, side * 0.288));
    g.add(ellipsoid(0.022, mats.metal, pocket.position.x, pocket.position.y + 0.15,
      side * 0.33, 1, 1, 0.55));
    // knee crease shading
    g.add(ellipsoid(0.07, mats.pantsDark, knee.x - 0.07, knee.y - 0.06, knee.z, 0.8, 0.6, 1));
    // boot: shaft, foot, toe cap, heel, tread sole, laces
    const boot = new THREE.Group();
    boot.position.copy(ankle);
    boot.rotation.y = toeYaw;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.148, 0.42, 16), mats.boot);
    shaft.position.y = 0.14; // wader boot reaching up the calf
    shaft.castShadow = true;
    boot.add(shaft);
    const shaftTop = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.024, 7, 20), mats.leather);
    shaftTop.position.y = 0.35;
    shaftTop.rotation.x = Math.PI / 2;
    boot.add(shaftTop);
    const foot = ellipsoid(0.145, mats.boot, 0.09, -0.05, 0, 1.8, 0.66, 0.88);
    boot.add(foot);
    boot.add(ellipsoid(0.095, mats.boot, 0.29, -0.065, 0, 1.15, 0.66, 0.95));
    boot.add(box(0.48, 0.075, 0.22, mats.bootSole, 0.1, -0.13, 0)); // thick tread sole
    boot.add(box(0.14, 0.11, 0.21, mats.bootSole, -0.11, -0.105, 0));
    for (let i = 0; i < 4; i++) {
      boot.add(capsuleBetween(V3(0.02 + i * 0.055, 0.035 - i * 0.012, -0.055),
        V3(0.045 + i * 0.055, 0.045 - i * 0.012, 0.055), 0.011, mats.leather));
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
  // dark shoulder yoke panel across the upper chest and back
  const yoke = ellipsoid(0.258, mats.jacketDark, 0.015, 0.74, 0, 0.94, 0.52, 1.28);
  torso.add(yoke);
  for (const side of [-1, 1]) { // pectorals + broad deltoid shoulder caps
    torso.add(ellipsoid(0.125, mats.jacket, 0.19, 0.6, side * 0.15, 0.72, 0.98, 1.02));
    torso.add(ellipsoid(0.145, mats.jacketDark, 0.01, 0.77, side * 0.325, 1.02, 0.98, 1.02));
    // side seam stitching running down the jacket flank
    torso.add(capsuleBetween(V3(0.1, 0.72, side * 0.315), V3(0.08, 0.14, side * 0.29),
      0.013, mats.jacketDark));
  }
  const back = ellipsoid(0.23, mats.jacketDark, -0.12, 0.52, 0, 0.66, 1.22, 1.16);
  torso.add(back);
  // open jacket front: shirt V, zipper teeth, collar, storm flap
  const shirtV = ellipsoid(0.14, mats.shirt, 0.205, 0.6, 0, 0.62, 1.45, 0.8);
  torso.add(shirtV);
  for (const side of [-1, 1]) {
    const lapel = box(0.045, 0.56, 0.13, mats.jacketDark, 0.245, 0.56, side * 0.11, side * 0.05);
    lapel.rotation.y = side * -0.32;
    torso.add(lapel);
    // bellows chest + hip pockets: proud of the jacket, flaps and
    // metal snap buttons readable from the side at screenshot size
    const chestPocket = box(0.07, 0.19, 0.21, mats.jacketDark, 0.25, 0.5, side * 0.21);
    torso.add(chestPocket);
    torso.add(box(0.075, 0.065, 0.22, mats.jacket, 0.255, 0.62, side * 0.21));
    const hipPocket = box(0.07, 0.22, 0.24, mats.jacketDark, 0.23, 0.15, side * 0.22);
    torso.add(hipPocket);
    torso.add(box(0.075, 0.07, 0.25, mats.jacket, 0.235, 0.285, side * 0.22));
    torso.add(ellipsoid(0.026, mats.metal, 0.295, 0.62, side * 0.21, 0.55, 1, 1));
    torso.add(ellipsoid(0.026, mats.metal, 0.275, 0.285, side * 0.22, 0.55, 1, 1));
  }
  // full-length dark zipper tape with metal teeth and a pull tab
  torso.add(box(0.03, 0.62, 0.055, mats.jacketDark, 0.272, 0.42, 0));
  for (let i = 0; i < 11; i++) {
    torso.add(box(0.02, 0.03, 0.032, mats.metal, 0.29 - i * 0.003, 0.68 - i * 0.052, 0));
  }
  torso.add(box(0.016, 0.075, 0.04, mats.metal, 0.3, 0.72, 0));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.065, 9, 22), mats.jacketDark);
  collar.position.set(0.02, 0.86, 0); // standing collar around the buff
  collar.rotation.x = Math.PI / 2 - 0.32;
  collar.scale.set(1, 1.15, 1);
  collar.castShadow = true;
  torso.add(collar);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.272, 0.13, 22), mats.jacketDark);
  hem.position.y = 0.06;
  hem.scale.z = 1.18;
  hem.castShadow = true;
  torso.add(hem);
  // belt with buckle over the pelvis
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.268, 0.085, 22), mats.leather);
  belt.position.y = -0.03;
  belt.scale.z = 1.18;
  torso.add(belt);
  torso.add(box(0.04, 0.08, 0.13, mats.metal, 0.255, -0.03, 0));
  // neck, trapezius, buff scarf with a knot
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.095, 0.2, 16), mats.skin);
  neck.position.set(0.035, 0.9, 0);
  neck.castShadow = true;
  torso.add(neck);
  for (const side of [-1, 1]) {
    torso.add(capsuleBetween(V3(0.02, 0.98, side * 0.05), V3(-0.02, 0.78, side * 0.31),
      0.082, mats.jacket)); // trapezius into the broad shoulders
  }
  const buff = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.052, 10, 24), mats.buff);
  buff.position.set(0.03, 0.83, 0); // sits low so jaw and beard stay clear
  buff.rotation.x = Math.PI / 2 - 0.22;
  buff.castShadow = true;
  torso.add(buff);
  torso.add(ellipsoid(0.055, mats.buff, 0.15, 0.8, 0.09, 1, 1.25, 0.85));
  const head = buildHead(mats);
  head.position.set(0.055, 1.14, 0);
  head.rotation.y = -0.82; // friendly three-quarter turn toward the camera
  head.scale.setScalar(1.27); // face readable at screenshot size
  torso.add(head);
  angler.add(torso);

  // ---- arms: IK chains with deltoid, sleeve, cuff, detailed hands
  const arms = {};
  for (const side of [-1, 1]) {
    // thick jacket sleeves: only the hand itself is skin
    const upper = limbMesh(0.108, 0.142, mats.jacket);
    const fore = limbMesh(0.078, 0.104, mats.jacket);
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
  head.rotation.y = -0.82 + Math.sin(t * 0.7) * 0.07 + (reeling ? 0.18 : 0);
  head.rotation.z = -lookDown + (tense ? Math.sin(t * 26) * 0.012 : 0);
  head.rotation.x = Math.sin(t * 0.9) * 0.03;
  // blink every few seconds; under tension he looks focused, never
  // angry: brows stay level, mouth keeps its gentle line, and a catch
  // widens the smile
  const blinkPhase = (t % 3.7) / 3.7;
  const blink = blinkPhase > 0.955 ? Math.sin((blinkPhase - 0.955) / 0.045 * Math.PI) : 0;
  for (const { lid, brow, side } of head.userData.eyes) {
    lid.scale.y = 0.56 + blink * 1.5;
    lid.position.y = 0.016 - blink * 0.02;
    brow.position.y = tense ? 0.004 : 0;
    brow.rotation.x = side * 0.02;
  }
  head.userData.mouthLine.scale.z = view.state === 'caught' ? 1.4 : tense ? 0.95 : 1.08;
  head.userData.lowerLip.position.y = view.state === 'caught' ? -0.145 : -0.132;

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
