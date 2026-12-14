// Amberline Lagoon realistic 3D scene. A natural-light Three.js lagoon
// in the spirit of a calm open-water fishing morning: procedural PBR
// textures, a custom water shader with fresnel sky reflection, caustics
// and contact foam, layered misty ridges, leaf-cluster trees, a fully
// human angler (angler.js) and wet-sheened scale-textured fish. Gameplay
// and HUD stay in main.js / index.html; this module only renders the
// world and maps the game's 2D playfield coordinates into 3D space.
import {
  woodTexture, barkTexture, rockTexture, sandTexture, grassTexture,
  leafTexture, clothTexture, scaleTexture, glowTexture, cloudTexture,
} from './textures.js';
import { buildHumanAngler, poseHumanAngler } from './angler.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function seeded(i, salt = 0) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
// Game playfield (1280x720, waterline y=438) -> world (water plane y=0).
export const worldX = sx => -3 + (sx - 470) / 750 * 15;
export const worldZ = sy => 1.6 - (sy - 460) / 190 * 3.4;

const PHASE_LIGHT = {
  dawn:  { sun: '#ffb37a', sunI: 1.5,  hemiI: 0.62, sunPos: [16, 4.5, -9],  fog: '#c98a7a', exposure: 1.12 },
  day:   { sun: '#fff2d8', sunI: 2.0,  hemiI: 0.95, sunPos: [10, 16, -6],   fog: '#a8c8d8', exposure: 1.05 },
  dusk:  { sun: '#ff9a5a', sunI: 1.55, hemiI: 0.58, sunPos: [17, 3.6, -9],  fog: '#b87a72', exposure: 1.14 },
  night: { sun: '#bcd2ff', sunI: 0.62, hemiI: 0.36, sunPos: [12, 11, -10], fog: '#1c2a48', exposure: 1.02 },
};

// Shared procedural textures, created once on first use.
let TEX = null;
function textures() {
  if (!TEX) {
    TEX = {
      wood: woodTexture(), woodDark: woodTexture('#6e4f32', '#46301c', '#8a6a44'),
      bark: barkTexture(), rock: rockTexture(), sand: sandTexture(),
      grass: grassTexture(), leaf: leafTexture(),
      cloth: clothTexture(), clothGray: clothTexture('#d9d9d9'),
      sail: clothTexture('#f2ead6'),
      straw: clothTexture('#e8b85a'), scale: scaleTexture(),
      glow: glowTexture(), cloud: cloudTexture(),
    };
    TEX.wood.repeat.set(1, 2); TEX.rock.repeat.set(2, 2);
    TEX.grass.repeat.set(4, 4); TEX.sand.repeat.set(3, 3);
    TEX.leaf.repeat.set(2, 2); TEX.scale.repeat.set(3, 2);
  }
  return TEX;
}
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign(
    { color, roughness: 0.82, metalness: 0.02 }, opts));
}
function box(w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 15), mat(color, opts));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
// Stretch a unit cylinder between two points (limbs, branches, whiskers).
function limbBetween(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}
function cylinderBetween(a, b, r, material, seg = 9) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), material);
  m.castShadow = true;
  return limbBetween(m, a, b);
}
function glowSprite(color, scale, opacity = 0.55) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: textures().glow, color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.set(scale, scale, 1);
  return sp;
}
// Push vertices around with seeded noise so cones/spheres stop looking
// like primitives. Keeps the silhouette, breaks the regularity.
function displace(geometry, amount, salt = 0, keepBaseY = null) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = seeded(Math.round((v.x + 9) * 13) + Math.round((v.y + 9) * 29) * 7
      + Math.round((v.z + 9) * 17) * 13, salt) - 0.5;
    const radial = Math.hypot(v.x, v.z);
    if (radial > 0.01 && (keepBaseY === null || v.y > keepBaseY)) {
      const k = 1 + n * amount;
      v.x *= k; v.z *= k;
      v.y += n * amount * 0.55;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ------------------------------------------------------------ fish models
const BODY_PLANS = {
  slim:    { len: 1.0,  h: 0.30, w: 0.20, tail: 0.34 },
  deep:    { len: 0.88, h: 0.52, w: 0.24, tail: 0.36 },
  torpedo: { len: 1.12, h: 0.34, w: 0.26, tail: 0.42 },
  eel:     { len: 1.5,  h: 0.24, w: 0.20, tail: 0.30 },
  cat:     { len: 1.05, h: 0.40, w: 0.36, tail: 0.38 },
  ray:     { len: 0.95, h: 0.14, w: 0.95, tail: 0.55 },
  round:   { len: 0.72, h: 0.62, w: 0.55, tail: 0.26 },
  bill:    { len: 1.25, h: 0.36, w: 0.26, tail: 0.46 },
};
// A fish body as rings along a tapered profile: pointed snout, deep
// shoulder, narrow tail peduncle — with scale texture and a pale belly
// blended in through vertex colours.
function fishBodyGeometry(plan, backHex, bellyHex, stripeHex) {
  const rings = 22, sides = 16;
  const positions = [], normals = [], uvs = [], colors = [], index = [];
  const back = new THREE.Color(backHex), belly = new THREE.Color(bellyHex);
  const stripe = new THREE.Color(stripeHex), c = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;                       // 0 tail -> 1 snout
    const x = (u - 0.5) * plan.len * 2;
    // profile: narrow at both ends, deepest just behind the head
    const prof = Math.pow(Math.sin(Math.PI * clamp(0.06 + u * 0.9, 0, 1)), 0.62);
    const headTaper = u > 0.86 ? 1 - (u - 0.86) * 3.4 : 1;
    const ry = plan.h * prof * Math.max(0.25, headTaper) + 0.012;
    const rz = plan.w * prof * Math.max(0.3, headTaper) + 0.01;
    for (let sIdx = 0; sIdx <= sides; sIdx++) {
      const a = (sIdx / sides) * Math.PI * 2;
      const y = Math.cos(a) * ry, z = Math.sin(a) * rz;
      positions.push(x, y, z);
      normals.push(0, Math.cos(a), Math.sin(a));
      uvs.push(u * 1.35, (sIdx / sides) * 0.8);
      // back colour on top, belly below, a stripe band along the flank
      const topness = clamp(0.5 + Math.cos(a) * 0.85, 0, 1);
      c.copy(belly).lerp(back, Math.pow(topness, 1.4));
      const flank = Math.exp(-Math.pow((Math.cos(a) - 0.08) * 3.4, 2));
      c.lerp(stripe, flank * 0.55);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let sIdx = 0; sIdx < sides; sIdx++) {
      const a = r * (sides + 1) + sIdx, b = a + sides + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
// Translucent fin membrane from a 2D outline, double-sided.
function finMesh(points, color, opacity = 0.82) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], [px, py] = points[i - 1];
    shape.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
  }
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 6),
    mat(color, { side: THREE.DoubleSide, transparent: true, opacity,
      roughness: 0.35, metalness: 0.1, depthWrite: false }));
  mesh.castShadow = true;
  return mesh;
}
export function buildFishModel(species, length = 1.6) {
  const plan = BODY_PLANS[species.shape] || BODY_PLANS.slim;
  const [back, belly, fin, stripe] = species.colors;
  const tex = textures();
  const fish = new THREE.Group();
  const body = new THREE.Mesh(fishBodyGeometry(plan, back, belly, stripe),
    mat('#ffffff', { map: tex.scale, bumpMap: tex.scale, bumpScale: 0.14,
      vertexColors: true, roughness: 0.16, metalness: 0.34,
      emissive: species.rarity === 'legendary' ? stripe : '#000000',
      emissiveIntensity: species.rarity === 'legendary' ? 0.16 : 0 }));
  body.castShadow = true;
  fish.add(body);
  fish.userData.body = body;
  // forked tail fin on a wagging pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.x = -plan.len * 0.96;
  const tail = finMesh([[0, 0], [-plan.tail * 1.15, plan.tail * 1.05],
    [-plan.tail * 0.82, 0], [-plan.tail * 1.15, -plan.tail * 1.05]], fin);
  tailPivot.add(tail);
  fish.add(tailPivot);
  fish.userData.tail = tailPivot;
  // dorsal fin, anal fin, pectoral fins that flutter
  const dorsal = finMesh([[plan.len * 0.34, plan.h * 0.72], [plan.len * 0.05, plan.h * 1.62],
    [-plan.len * 0.42, plan.h * 1.05], [-plan.len * 0.5, plan.h * 0.6]], fin);
  fish.add(dorsal);
  const anal = finMesh([[-plan.len * 0.12, -plan.h * 0.8], [-plan.len * 0.5, -plan.h * 1.35],
    [-plan.len * 0.66, -plan.h * 0.55]], fin);
  fish.add(anal);
  fish.userData.pecs = [];
  for (const side of [-1, 1]) {
    const pecPivot = new THREE.Group();
    pecPivot.position.set(plan.len * 0.42, -plan.h * 0.42, side * plan.w * 0.82);
    const pec = finMesh([[0, 0], [-plan.h * 1.15, -plan.h * 0.55],
      [-plan.h * 1.3, -plan.h * 1.25], [-plan.h * 0.35, -plan.h * 0.8]], fin, 0.75);
    pecPivot.add(pec);
    pecPivot.rotation.y = side * 0.65;
    fish.add(pecPivot);
    fish.userData.pecs.push(pecPivot);
    // glossy eye with a highlight, gill curve, mouth line
    const eye = ball(0.062, '#10181f', plan.len * 0.74, plan.h * 0.3, side * plan.w * 0.86,
      { roughness: 0.12, metalness: 0.2 });
    fish.add(eye);
    fish.add(ball(0.02, '#ffffff', plan.len * 0.78, plan.h * 0.42, side * plan.w * 0.95,
      { emissive: '#ffffff', emissiveIntensity: 0.7, roughness: 0.2 }));
    const gill = new THREE.Mesh(new THREE.TorusGeometry(plan.h * 0.78, 0.016, 6, 20, 2.1),
      mat(fin, { roughness: 0.5 }));
    gill.position.set(plan.len * 0.52, 0, side * plan.w * 0.55);
    gill.rotation.set(0, side > 0 ? 0.5 : Math.PI - 0.5, 2.25);
    fish.add(gill);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(plan.h * 0.34, 0.018, 6, 18),
    mat('#5a3a32', { roughness: 0.6 }));
  mouth.position.x = plan.len * 0.99;
  mouth.rotation.y = Math.PI / 2;
  mouth.scale.set(1, 0.72, plan.w / plan.h * 0.8);
  fish.add(mouth);
  if (species.shape === 'bill') {
    const bill = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.95, 10),
      mat(stripe, { roughness: 0.3, metalness: 0.25 }));
    bill.rotation.z = -Math.PI / 2;
    bill.position.set(plan.len + 0.46, 0.02, 0);
    bill.castShadow = true;
    fish.add(bill);
    const sailFin = finMesh([[plan.len * 0.3, plan.h * 0.8], [-plan.len * 0.1, plan.h * 2.6],
      [-plan.len * 0.55, plan.h * 0.9]], fin, 0.7);
    fish.add(sailFin);
  }
  if (species.shape === 'cat') {
    const whiskerMat = mat('#e8e2d0', { roughness: 0.5 });
    for (const side of [-1, 1]) {
      for (let wIdx = 0; wIdx < 2; wIdx++) {
        fish.add(cylinderBetween(
          new THREE.Vector3(plan.len * 0.92, -0.04 - wIdx * 0.07, side * plan.w * 0.5),
          new THREE.Vector3(plan.len * 1.5, -0.14 - wIdx * 0.16, side * plan.w * (1.5 + wIdx * 0.4)),
          0.013, whiskerMat, 5));
      }
    }
  }
  if (species.shape === 'ray') {
    const whip = cylinderBetween(new THREE.Vector3(-plan.len * 0.8, 0, 0),
      new THREE.Vector3(-plan.len * 2.2, -0.14, 0.25), 0.028, mat(fin), 6);
    fish.add(whip);
    fish.userData.wings = true;
  }
  if (species.shape === 'round') { // puffer spines
    for (let i = 0; i < 26; i++) {
      const a = seeded(i, 5) * 6.28, b = seeded(i, 6) * 3.14;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.17, 6), mat(stripe));
      spike.position.set(Math.cos(b) * plan.len * 0.85,
        Math.sin(b) * Math.cos(a) * plan.h * 0.95, Math.sin(b) * Math.sin(a) * plan.w * 0.95);
      spike.lookAt(spike.position.clone().multiplyScalar(2));
      spike.rotateX(Math.PI / 2);
      fish.add(spike);
    }
  }
  if (species.rarity === 'legendary' || species.id === 'eel' || species.id === 'ghost') {
    fish.add(glowSprite(species.rarity === 'legendary' ? 0xffb446 : 0x96e6dc, 2.7, 0.38));
  }
  fish.scale.setScalar(length / (plan.len * 2));
  fish.userData.baseScale = fish.scale.x;
  return fish;
}

// ------------------------------------------------------------- environment
// Pine with a bark trunk, branches and layered leaf-cluster canopy.
function buildPine(scale = 1, tint = '#3f6e46', salt = 0, simple = false) {
  const tex = textures();
  const tree = new THREE.Group();
  const trunkMat = mat('#ffffff', { map: tex.bark, bumpMap: tex.bark, bumpScale: 1.4, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 1.6, 9), trunkMat);
  trunk.position.y = 0.8; trunk.castShadow = !simple;
  tree.add(trunk);
  // Leaf texture is already green, so lighten the tint before multiplying.
  const leafTint = new THREE.Color(tint).lerp(new THREE.Color('#e8f2e2'), 0.52);
  const leafMat = mat(leafTint, { map: tex.leaf, bumpMap: tex.leaf, bumpScale: 0.9, roughness: 0.92 });
  if (simple) { // far-shore pines: three displaced canopy cones, 4 meshes
    [[1.25, 1.9, 1.9], [0.95, 2.9, 1.65], [0.62, 3.8, 1.4]].forEach(([r, y, h], i) => {
      const canopy = new THREE.Mesh(
        displace(new THREE.ConeGeometry(r, h, 11, 3), 0.3, salt + i), leafMat);
      canopy.position.y = y;
      tree.add(canopy);
    });
    tree.scale.setScalar(scale);
    tree.rotation.y = seeded(scale * 97, salt) * 6.28;
    return tree;
  }
  const layers = [[1.15, 1.65, 5], [0.92, 2.45, 5], [0.66, 3.2, 4], [0.4, 3.85, 3]];
  layers.forEach(([radius, y, count], layer) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seeded(i + layer * 9, salt) * 0.7;
      const r = radius * (0.55 + seeded(i, salt + layer) * 0.4);
      const cluster = new THREE.Mesh(
        displace(new THREE.SphereGeometry(0.52, 12, 9), 0.34, salt + i), leafMat);
      cluster.position.set(Math.cos(a) * r, y + (seeded(i, salt + 3) - 0.5) * 0.35, Math.sin(a) * r);
      cluster.scale.set(1.15, 0.62, 1.15);
      cluster.castShadow = true;
      tree.add(cluster);
      if (layer < 2) { // branch reaching into the cluster
        tree.add(cylinderBetween(new THREE.Vector3(0, y - 0.45, 0),
          cluster.position.clone().multiplyScalar(0.85), 0.035, trunkMat, 6));
      }
    }
    const heart = new THREE.Mesh(
      displace(new THREE.SphereGeometry(radius * 0.78, 12, 9), 0.3, salt + layer), leafMat);
    heart.position.y = y;
    heart.scale.y = 0.66;
    heart.castShadow = true;
    tree.add(heart);
  });
  tree.scale.setScalar(scale);
  tree.rotation.y = seeded(scale * 97, salt) * 6.28;
  return tree;
}
// Curved palm with strip fronds that droop under their own weight.
function buildPalm(scale = 1, salt = 0) {
  const tex = textures();
  const palm = new THREE.Group();
  const trunkMat = mat('#ffffff', { map: tex.bark, bumpMap: tex.bark, bumpScale: 1.2, roughness: 0.95 });
  let p = new THREE.Vector3(0, 0, 0);
  const lean = 0.32 + seeded(salt, 4) * 0.3;
  for (let i = 0; i < 6; i++) {
    const next = new THREE.Vector3(p.x + lean * (i / 6) * 0.55, p.y + 0.52, p.z);
    palm.add(cylinderBetween(p, next, 0.13 - i * 0.013, trunkMat, 8));
    p = next;
  }
  const leafMat = mat('#3f8a52', { map: tex.leaf, side: THREE.DoubleSide, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seeded(i, salt) * 0.4;
    // frond as a bent ribbon of segments
    const frond = new THREE.Group();
    let fp = new THREE.Vector3(0, 0, 0);
    let pitch = 0.55;
    for (let seg = 0; seg < 5; seg++) {
      const len = 0.52;
      const next = new THREE.Vector3(fp.x + Math.cos(pitch) * len, fp.y + Math.sin(pitch) * len, 0);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.34 - seg * 0.045, 1, 1), leafMat);
      strip.position.copy(fp).add(next).multiplyScalar(0.5);
      strip.rotation.z = pitch;
      strip.castShadow = true;
      frond.add(strip);
      fp = next;
      pitch -= 0.34;
    }
    frond.position.copy(p);
    frond.rotation.y = -a;
    palm.add(frond);
  }
  palm.add(ball(0.17, '#6e4f2c', p.x + 0.2, p.y - 0.14, 0.14, { map: tex.bark }));
  palm.add(ball(0.15, '#6e4f2c', p.x - 0.08, p.y - 0.2, -0.16, { map: tex.bark }));
  palm.scale.setScalar(scale);
  palm.userData.swayPhase = seeded(scale * 91, salt) * 9;
  return palm;
}
function buildRock(scale = 1, color = '#8b949c', salt = 0) {
  const tex = textures();
  const rock = new THREE.Mesh(
    displace(new THREE.DodecahedronGeometry(0.72, 1), 0.42, salt),
    mat(color, { map: tex.rock, bumpMap: tex.rock, bumpScale: 1.6, roughness: 0.94 }));
  rock.scale.set(scale * 1.3, scale * 0.74, scale);
  rock.rotation.set(seeded(salt, 1) * 0.5, seeded(salt, 2) * 3, seeded(salt, 3) * 0.3);
  rock.castShadow = true; rock.receiveShadow = true;
  return rock;
}
// Irregular mountain: displaced cone with vertex-coloured rock, forest
// skirt and a snow cap, so ridges never read as repeated pyramids.
function buildMountain(height, radius, salt, snowLine = 0.72) {
  const geo = new THREE.ConeGeometry(radius, height, 42, 12);
  const pos = geo.attributes.position;
  const colors = [];
  const rockC = new THREE.Color('#4e5e6a'), forestC = new THREE.Color('#2e4c3e');
  const snowC = new THREE.Color('#eef4f6'), screeC = new THREE.Color('#6e7a7e');
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const hFrac = clamp((v.y + height / 2) / height, 0, 1);
    const ang = Math.atan2(v.z, v.x);
    // ridge noise: same angle displaces consistently up the slope
    const ridge = Math.sin(ang * 5 + salt) * 0.24 + Math.sin(ang * 11 + salt * 2.7) * 0.13
      + Math.sin(ang * 23 + salt * 5.1) * 0.045;
    const k = 1 + ridge * (1 - hFrac * 0.55);
    v.x *= k; v.z *= k;
    v.y += Math.sin(ang * 7 + salt) * height * 0.02 * (1 - hFrac);
    pos.setXYZ(i, v.x, v.y, v.z);
    if (hFrac > snowLine) c.copy(snowC).lerp(rockC, clamp((snowLine + 0.16 - hFrac) * 4, 0, 0.55));
    else if (hFrac > 0.42) c.copy(rockC).lerp(screeC, seeded(i, salt) * 0.5);
    else c.copy(forestC).lerp(rockC, clamp(hFrac * 1.7 - 0.25, 0, 1));
    const shade = 0.9 + seeded(i, salt + 9) * 0.2;
    colors.push(c.r * shade, c.g * shade, c.b * shade);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const tex = textures();
  const mesh = new THREE.Mesh(geo, mat('#9fb0ba',
    { map: tex.rock, vertexColors: true, roughness: 0.96 }));
  mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}
function buildBoat() {
  const tex = textures();
  const boat = new THREE.Group();
  const hullWood = mat('#b57e5e', { map: tex.woodDark, bumpMap: tex.woodDark, bumpScale: 0.8, roughness: 0.8 });
  // curved hull from a lathe-like profile swept along the keel
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.5, 0.46);
  hullShape.quadraticCurveTo(-1.55, 0.02, -0.95, -0.34);
  hullShape.quadraticCurveTo(0, -0.52, 0.95, -0.3);
  hullShape.quadraticCurveTo(1.5, 0.05, 1.42, 0.5);
  hullShape.lineTo(1.28, 0.5);
  hullShape.quadraticCurveTo(0, 0.34, -1.34, 0.46);
  hullShape.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hullShape, { depth: 0.98, bevelEnabled: true,
      bevelThickness: 0.09, bevelSize: 0.09, bevelSegments: 2, curveSegments: 14 }), hullWood);
  hull.position.z = -0.49;
  hull.castShadow = true; hull.receiveShadow = true;
  boat.add(hull);
  const trim = box(2.86, 0.09, 1.18, '#c9855a', 0, 0.47, 0, { map: tex.wood, roughness: 0.7 });
  boat.add(trim);
  boat.add(box(2.2, 0.08, 0.86, '#6e4f32', 0, 0.4, 0, { map: tex.woodDark }));
  boat.add(box(0.5, 0.09, 0.8, '#8a6a44', -0.7, 0.48, 0, { map: tex.wood })); // bench
  boat.add(box(0.5, 0.09, 0.8, '#8a6a44', 0.55, 0.48, 0, { map: tex.wood }));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.3, 9),
    mat('#6e4f32', { map: tex.bark, roughness: 0.85 }));
  mast.position.set(-0.18, 1.5, 0); mast.castShadow = true;
  boat.add(mast);
  // cloth sail with a belly curve, seamed texture and rope rigging
  const sailGeo = new THREE.PlaneGeometry(1.45, 1.8, 10, 10);
  const sp = sailGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i);
    const u = (x + 0.725) / 1.45, w = (y + 0.9) / 1.8;
    sp.setX(i, x * (1 - w * 0.82));                    // taper to the masthead
    sp.setZ(i, Math.sin(u * Math.PI) * Math.sin(w * Math.PI) * 0.24); // belly
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, mat('#f6eedc',
    { map: tex.sail, side: THREE.DoubleSide, roughness: 0.94 }));
  sail.position.set(0.52, 1.52, 0);
  sail.castShadow = true;
  boat.add(sail);
  const ropeMat = mat('#c9b18a', { roughness: 0.95 });
  boat.add(cylinderBetween(new THREE.Vector3(-0.18, 2.62, 0),
    new THREE.Vector3(1.38, 0.52, 0), 0.016, ropeMat, 5));
  boat.add(cylinderBetween(new THREE.Vector3(-0.18, 2.62, 0),
    new THREE.Vector3(-1.42, 0.5, 0), 0.016, ropeMat, 5));
  boat.add(ball(0.16, '#e84f3f', 1.08, 0.62, 0.32, { roughness: 0.4 }));
  const oar = cylinderBetween(new THREE.Vector3(-1.1, 0.55, 0.42),
    new THREE.Vector3(0.3, 0.5, 0.5), 0.035, mat('#8a6a44', { map: tex.wood }), 7);
  boat.add(oar);
  return boat;
}
function buildDock() {
  const tex = textures();
  const dock = new THREE.Group();
  const deckY = 1.02;
  const plankMats = [0, 1, 2].map(i => mat(['#a9835a', '#96754e', '#b28c60'][i],
    { map: tex.wood, bumpMap: tex.wood, bumpScale: 0.7, roughness: 0.86 }));
  for (let i = 0; i < 16; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 2.55), plankMats[i % 3]);
    plank.position.set(-9.55 + i * 0.545, deckY + (seeded(i, 2) - 0.5) * 0.018, 0.9);
    plank.rotation.y = (seeded(i, 3) - 0.5) * 0.012;
    plank.castShadow = true; plank.receiveShadow = true;
    dock.add(plank);
    for (const nz of [-0.15, 1.95]) { // nail heads
      const nail = ball(0.028, '#3a3f44', plank.position.x, deckY + 0.075, nz,
        { metalness: 0.7, roughness: 0.4 });
      nail.scale.y = 0.45;
      dock.add(nail);
    }
  }
  const beamMat = mat('#6e4f32', { map: tex.woodDark, roughness: 0.9 });
  for (const bz of [2.05, -0.25]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.18, 0.24), beamMat);
    beam.position.set(-5.45, deckY - 0.17, bz);
    beam.castShadow = true;
    dock.add(beam);
  }
  // posts: dry above the waterline, dark wet band + algae below it
  const postDry = mat('#7a5a3c', { map: tex.bark, roughness: 0.92 });
  const postWet = mat('#33402e', { map: tex.bark, roughness: 0.55 });
  for (const px of [-9.3, -7.5, -5.7, -3.9, -2.3]) {
    for (const pz of [-0.12, 1.92]) {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 1.35, 10), postDry);
      upper.position.set(px, 0.42, pz); upper.castShadow = true;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 1.15, 10), postWet);
      lower.position.set(px, -0.62, pz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 10), beamMat);
      cap.position.set(px, 1.12, pz);
      dock.add(upper, lower, cap);
    }
  }
  // crates with frame battens, banded barrel, bucket, coiled rope
  function crate(size, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    const bodyCrate = new THREE.Mesh(new THREE.BoxGeometry(size, size, size),
      mat('#a9835a', { map: tex.wood, roughness: 0.88 }));
    bodyCrate.castShadow = true; bodyCrate.receiveShadow = true;
    g.add(bodyCrate);
    for (const edge of [-0.5, 0.5]) {
      g.add(box(size * 1.04, size * 0.13, size * 1.04, '#7a5a38', 0, edge * size * 0.92, 0,
        { map: tex.woodDark }));
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    return g;
  }
  dock.add(crate(0.88, -8.35, deckY + 0.51, 0.22, 0.12));
  dock.add(crate(0.62, -8.28, deckY + 1.27, 0.28, -0.2));
  dock.add(crate(0.7, -7.35, deckY + 0.42, 0.12, 0.5));
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.88, 14),
    mat('#8a6a44', { map: tex.woodDark, bumpMap: tex.woodDark, bumpScale: 0.8, roughness: 0.85 }));
  barrel.position.set(-7.15, deckY + 0.51, 1.68); barrel.castShadow = true;
  dock.add(barrel);
  for (const bandY of [0.22, 0.78]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.025, 6, 22),
      mat('#3a3f44', { metalness: 0.75, roughness: 0.38 }));
    band.rotation.x = Math.PI / 2;
    band.position.set(-7.15, deckY + bandY, 1.68);
    dock.add(band);
  }
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.46, 14, 1, true),
    mat('#9c4a3a', { side: THREE.DoubleSide, roughness: 0.55, metalness: 0.25 }));
  bucket.position.set(-5.85, deckY + 0.31, 1.82); bucket.castShadow = true;
  dock.add(bucket);
  const bucketWater = new THREE.Mesh(new THREE.CircleGeometry(0.27, 18),
    mat('#1e5a78', { roughness: 0.12, metalness: 0.1 }));
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.set(-5.85, deckY + 0.48, 1.82);
  dock.add(bucketWater);
  for (let i = 0; i < 3; i++) {
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.36 - i * 0.05, 0.07, 8, 22),
      mat('#b89a6c', { roughness: 0.96 }));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(-3.05, deckY + 0.1 + i * 0.11, 1.78);
    rope.castShadow = true;
    dock.add(rope);
  }
  // lantern post: iron frame, glowing glass, real point light
  const ironMat = mat('#2e3438', { metalness: 0.7, roughness: 0.42 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.55, 9), ironMat);
  post.position.set(-6.9, deckY + 1.27, 0.05); post.castShadow = true;
  dock.add(post);
  dock.add(cylinderBetween(new THREE.Vector3(-6.9, deckY + 2.42, 0.05),
    new THREE.Vector3(-6.55, deckY + 2.62, 0.05), 0.035, ironMat, 7));
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-6.52, deckY + 2.3, 0.05);
  const lampGlass = box(0.27, 0.4, 0.27, '#ffd98a', 0, 0, 0,
    { emissive: '#ffb544', emissiveIntensity: 1.9, roughness: 0.25, transparent: true, opacity: 0.92 });
  lampGroup.add(lampGlass);
  lampGroup.add(box(0.38, 0.07, 0.38, '#2e3438', 0, 0.26, 0, { metalness: 0.7, roughness: 0.42 }));
  lampGroup.add(box(0.34, 0.06, 0.34, '#2e3438', 0, -0.25, 0, { metalness: 0.7, roughness: 0.42 }));
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 4), ironMat);
  lampCap.position.y = 0.4; lampCap.rotation.y = Math.PI / 4;
  lampGroup.add(lampCap);
  for (const [cx, cz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) {
    lampGroup.add(box(0.045, 0.46, 0.045, '#2e3438', cx, 0, cz, { metalness: 0.7, roughness: 0.42 }));
  }
  dock.add(lampGroup);
  const lampLight = new THREE.PointLight(0xffb45e, 0.9, 14, 1.7);
  lampLight.position.set(-6.52, deckY + 2.32, 0.4);
  dock.add(lampLight);
  const lampGlow = glowSprite(0xffbe5a, 2.3, 0.42);
  lampGlow.position.copy(lampLight.position);
  dock.add(lampGlow);
  dock.userData = { lampLight, lampGlow, lampGlass, lampGroup };
  return dock;
}
function buildBird() {
  const bird = new THREE.Group();
  const bodyMat = mat('#33465a', { roughness: 0.85 });
  const body = ball(0.16, '#33465a', 0, 0, 0);
  body.material = bodyMat;
  body.scale.set(2.1, 0.8, 0.85);
  bird.add(body);
  const head = ball(0.11, '#f2f4f4', 0.34, 0.06, 0, { roughness: 0.8 });
  bird.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 7), mat('#e8a03c'));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.52, 0.05, 0);
  bird.add(beak);
  const tail = finMesh([[-0.3, 0], [-0.62, 0.16], [-0.68, 0], [-0.62, -0.16]], '#33465a', 0.95);
  tail.rotation.x = Math.PI / 2;
  bird.add(tail);
  const wingShape = [[0.12, 0], [-0.05, 0.95], [-0.34, 1.05], [-0.42, 0.1]];
  const wingL = finMesh(wingShape, '#42586e', 0.96);
  const wingR = finMesh(wingShape, '#42586e', 0.96);
  wingL.rotation.x = Math.PI / 2;
  wingR.rotation.x = -Math.PI / 2;
  wingR.scale.y = -1;
  const pivotL = new THREE.Group(); pivotL.add(wingL);
  const pivotR = new THREE.Group(); pivotR.add(wingR);
  bird.add(pivotL, pivotR);
  bird.userData = { wingL: pivotL, wingR: pivotR };
  return bird;
}

// ------------------------------------------------------------------ scene
export function createScene3D(canvas) {
  if (typeof THREE === 'undefined') throw new Error('Three.js failed to load');
  const tex = textures();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  let quality = 'high';
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xa8c8d8, 34, 95);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 220);
  camera.position.set(-1.0, 3.55, 12.3);

  // Gradient sky with a sun/moon disc and halo painted in the shader.
  const skyUniforms = {
    top: { value: new THREE.Color('#2c6e9c') },
    mid: { value: new THREE.Color('#7fb2c9') },
    low: { value: new THREE.Color('#dff2f2') },
    sunDir: { value: new THREE.Vector3(0.5, 0.35, -1).normalize() },
    sunColor: { value: new THREE.Color('#ffd98a') },
    sunGlow: { value: 0.85 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunGlow;
      void main(){
        vec3 dir = normalize(vP);
        float h = dir.y;
        vec3 c = h > 0.2 ? mix(mid, top, smoothstep(0.2, 0.72, h))
                         : mix(low, mid, smoothstep(-0.1, 0.2, h));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        c += sunColor * pow(sunAmt, 240.0) * 1.6 * sunGlow;   // disc
        c += sunColor * pow(sunAmt, 18.0) * 0.34 * sunGlow;   // halo
        c += sunColor * pow(sunAmt, 3.0) * 0.1 * sunGlow;     // warm wash
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xcfe4f2, 0x3a5a4a, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.9);
  sun.position.set(10, 16, -6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -19; sun.shadow.camera.right = 19;
  sun.shadow.camera.top = 15; sun.shadow.camera.bottom = -11;
  sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  // warm bounce off the water so shaded sides never go muddy
  const bounce = new THREE.DirectionalLight(0x7fb2c9, 0.32);
  bounce.position.set(-6, 3, 14);
  scene.add(bounce);

  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 650; i++) {
    starPos.push((seeded(i, 1) - 0.5) * 170, 10 + seeded(i, 2) * 55, -42 - seeded(i, 3) * 40);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xfff6dd, size: 0.17, transparent: true, opacity: 0, fog: false,
    map: tex.glow, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(stars);

  // Water: custom shader — deep saturated body colour, moving normal
  // detail, fresnel sky reflection, a glitter path under the sun, foam
  // flecks and shore foam. Transparent so fish read below the surface.
  const waterUniforms = {
    time: { value: 0 },
    deepColor: { value: new THREE.Color('#0f4a63') },
    shallowColor: { value: new THREE.Color('#1e7a94') },
    skyColor: { value: new THREE.Color('#7fb2c9') },
    sunDir: { value: new THREE.Vector3(0.5, 0.4, -1).normalize() },
    sunColor: { value: new THREE.Color('#ffd98a') },
    opacity: { value: 0.8 },
    waveAmp: { value: 1 },
    foamAmt: { value: 0.6 },
  };
  const waterGeo = new THREE.PlaneGeometry(86, 44, 72, 36);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: waterUniforms,
    vertexShader: `
      uniform float time; uniform float waveAmp;
      varying vec3 vWorld; varying vec3 vNormalW;
      float waveH(vec2 p, float t){
        return sin(p.x * 0.52 + t * 1.35) * 0.055
             + cos(p.y * 0.78 + t * 1.05) * 0.045
             + sin((p.x + p.y) * 0.3 + t * 0.62) * 0.04;
      }
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = waveH(wp.xz, time) * waveAmp;
        wp.y += h;
        float e = 0.55;
        float hx = waveH(wp.xz + vec2(e, 0.0), time) * waveAmp;
        float hz = waveH(wp.xz + vec2(0.0, e), time) * waveAmp;
        vNormalW = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float time; uniform vec3 deepColor; uniform vec3 shallowColor;
      uniform vec3 skyColor; uniform vec3 sunDir; uniform vec3 sunColor;
      uniform float opacity; uniform float foamAmt;
      varying vec3 vWorld; varying vec3 vNormalW;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main(){
        vec2 p = vWorld.xz;
        // two scrolling detail-normal layers over the geometric normal
        float n1 = noise(p * 0.85 + vec2(time * 0.22, time * 0.14));
        float n2 = noise(p * 2.1 - vec2(time * 0.34, time * 0.23));
        vec3 nrm = normalize(vNormalW + vec3(n1 - 0.5, 0.0, n2 - 0.5) * 0.34);
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - max(dot(viewDir, nrm), 0.0), 3.0);
        float depthMix = clamp(0.55 + n1 * 0.5 - length(p - vec2(2.0, 0.0)) * 0.012, 0.0, 1.0);
        vec3 body = mix(deepColor, shallowColor, depthMix);
        // fake caustics dancing in the shallows near the bank and reef
        float caustic = pow(noise(p * 3.4 + vec2(time * 0.5, -time * 0.37))
          * noise(p * 2.6 - vec2(time * 0.31, time * 0.44)), 2.0) * 2.4;
        float shallowBand = smoothstep(9.0, -4.0, p.x) * 0.6
          + smoothstep(7.0, 13.0, p.x) * smoothstep(-2.0, -9.0, p.y) * 0.7;
        body += sunColor * caustic * clamp(shallowBand, 0.0, 0.75) * 0.16;
        // drifting cloud shadows darken broad patches of the surface
        float cloudShadow = smoothstep(0.58, 0.85,
          noise(p * 0.055 + vec2(time * 0.012, time * 0.004)));
        body *= 1.0 - cloudShadow * 0.22;
        vec3 col = mix(body, skyColor, clamp(fresnel * 0.66, 0.0, 0.54));
        // sun glitter: tight specular plus sparkle noise in the sun path
        vec3 halfV = normalize(viewDir + sunDir);
        float spec = pow(max(dot(nrm, halfV), 0.0), 280.0);
        float sparkle = smoothstep(0.86, 0.99, noise(p * 5.5 + time * 1.3));
        col += sunColor * (spec * 1.05 + sparkle * spec * 1.7);
        // foam flecks on crests and a soft shore band behind the dock
        float crest = smoothstep(0.8, 0.98, n2 * 0.6 + n1 * 0.55);
        float shore = smoothstep(3.4, 0.4, abs(vWorld.z - 3.6)) * step(vWorld.x, -3.0);
        // contact foam lapping the dock posts and the boat hull
        float dockFoam = smoothstep(1.15, 0.25, abs(vWorld.z - 1.95))
          * smoothstep(-10.5, -8.5, vWorld.x) * smoothstep(-0.8, -2.2, vWorld.x);
        float boatFoam = smoothstep(1.7, 0.5, length((vWorld.xz - vec2(3.6, 4.9)) * vec2(0.62, 1.0)));
        float lap = 0.55 + 0.45 * sin(time * 1.7 + p.x * 2.3 + p.y * 3.1);
        float foam = clamp(crest * 0.5 + shore * (0.35 + 0.4 * sin(time * 1.4 + p.x * 1.8))
          + (dockFoam + boatFoam) * lap * 0.55, 0.0, 1.0);
        col = mix(col, vec3(0.94, 0.98, 0.99), foam * foamAmt * 0.55);
        float alpha = clamp(opacity + fresnel * 0.22 + foam * 0.25, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(2, 0, -4);
  water.renderOrder = 4;
  scene.add(water);
  // sandy-teal lake bed so the shallows glow instead of going black
  const bed = new THREE.Mesh(displace(new THREE.PlaneGeometry(86, 44, 40, 20), 0.05, 7),
    mat('#2e6e74', { map: tex.sand, roughness: 1 }));
  bed.geometry.rotateX(-Math.PI / 2);
  bed.position.set(2, -2.7, -4);
  scene.add(bed);

  // Mountain ranges: two displaced ridges with snow, plus a forested
  // far shore. Irregular heights and spacing — no repeated pyramids.
  const mountains = new THREE.Group();
  const ridgeBack = [[-34, 13, 15], [-19, 17, 18], [-3, 14.5, 16], [13, 18.5, 19], [29, 13.5, 15], [43, 16, 17]];
  ridgeBack.forEach(([x, h, r], i) => {
    const peak = buildMountain(h, r, 3 + i * 7, 0.78);
    peak.position.set(x, h / 2 - 1.2, -44 - seeded(i, 13) * 7);
    peak.rotation.y = seeded(i, 14) * 3;
    mountains.add(peak);
  });
  const ridgeFront = [[-27, 8.5, 11], [-12, 10.5, 13], [4, 8, 10.5], [19, 11, 13.5], [34, 8.8, 11]];
  ridgeFront.forEach(([x, h, r], i) => {
    const peak = buildMountain(h, r, 31 + i * 11, 0.95);
    peak.position.set(x, h / 2 - 0.9, -33 - seeded(i, 15) * 4);
    peak.rotation.y = seeded(i, 16) * 3;
    mountains.add(peak);
  });
  scene.add(mountains);
  const farShore = new THREE.Mesh(displace(new THREE.BoxGeometry(96, 1.6, 6, 36, 2, 3), 0.16, 21),
    mat('#7d9f8a', { map: tex.grass, roughness: 1 }));
  farShore.position.set(2, 0.05, -20.5);
  farShore.receiveShadow = true;
  scene.add(farShore);

  // Near bank: grassy mound + sand apron with a wet edge at the waterline.
  const bank = new THREE.Mesh(displace(new THREE.SphereGeometry(6.8, 26, 18), 0.1, 4),
    mat('#b9d2ae', { map: tex.grass, bumpMap: tex.grass, bumpScale: 0.7, roughness: 1 }));
  bank.scale.set(1.3, 0.36, 0.88);
  bank.position.set(-11.8, -0.55, 0.4);
  bank.receiveShadow = true; bank.castShadow = true;
  scene.add(bank);
  const sand = new THREE.Mesh(displace(new THREE.SphereGeometry(5.6, 24, 14), 0.08, 8),
    mat('#e2cc9e', { map: tex.sand, bumpMap: tex.sand, bumpScale: 0.4, roughness: 0.95 }));
  sand.scale.set(1.35, 0.2, 0.82);
  sand.position.set(-10.8, -0.46, 2.9);
  sand.receiveShadow = true;
  scene.add(sand);
  // instanced grass tufts + reeds + tiny flowers along the bank
  const tuftGeo = new THREE.ConeGeometry(0.09, 0.42, 6);
  tuftGeo.translate(0, 0.21, 0);
  const tufts = new THREE.InstancedMesh(tuftGeo,
    mat('#4e8454', { map: tex.leaf, roughness: 0.95 }), 420);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 420; i++) {
    const a = seeded(i, 41) * 6.28, rr = Math.sqrt(seeded(i, 42));
    dummy.position.set(-11.8 + Math.cos(a) * rr * 7.6,
      0.62 - rr * rr * 0.85 + seeded(i, 43) * 0.14, 0.4 + Math.sin(a) * rr * 4.6);
    dummy.rotation.set((seeded(i, 44) - 0.5) * 0.35, seeded(i, 45) * 3, (seeded(i, 46) - 0.5) * 0.35);
    const s = 0.7 + seeded(i, 47) * 1.15;
    dummy.scale.set(s, s * (0.85 + seeded(i, 48) * 0.7), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
  }
  tufts.castShadow = false; tufts.receiveShadow = true;
  scene.add(tufts);
  const reeds = new THREE.Group();
  const reedMat = mat('#3f7a4e', { map: tex.leaf, roughness: 0.9 });
  const cattailMat = mat('#6e4a2c', { roughness: 0.9 });
  for (let i = 0; i < 54; i++) {
    const h = 1.05 + seeded(i, 21) * 0.95;
    const reed = new THREE.Group();
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.04, h, 6), reedMat);
    stalk.position.y = h / 2;
    reed.add(stalk);
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.09, h * 0.95), reedMat);
    blade.position.set(0.07, h * 0.48, 0);
    blade.rotation.z = -0.14;
    blade.material = reedMat;
    reed.add(blade);
    if (i % 3 === 0) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8), cattailMat);
      head.position.y = h * 0.88;
      reed.add(head);
    }
    reed.position.set(-9.8 + seeded(i, 22) * 6.8, -0.05, 3.0 + seeded(i, 23) * 1.7);
    reed.userData.phase = seeded(i, 24) * 9;
    reeds.add(reed);
  }
  scene.add(reeds);
  const flowerColors = ['#f2d06b', '#e86a8a', '#f6f0e2', '#b07fe8'];
  for (let i = 0; i < 42; i++) {
    const flower = ball(0.055, flowerColors[i % 4],
      -15.5 + seeded(i, 51) * 9, 0.55 + seeded(i, 52) * 0.5, -1.6 + seeded(i, 53) * 4.6,
      { roughness: 0.6, emissive: flowerColors[i % 4], emissiveIntensity: 0.12 });
    flower.castShadow = false;
    scene.add(flower);
  }

  const dock = buildDock();
  scene.add(dock);
  const boat = buildBoat();
  boat.position.set(3.6, 0.2, 4.9);
  boat.scale.setScalar(0.72);
  boat.rotation.y = -0.38;
  scene.add(boat);
  const angler = buildHumanAngler();
  angler.position.set(-4.17, 1.09, 0.95);
  scene.add(angler);

  // Rod: tapered segments with guide rings, cork grip, detailed reel.
  const rodSegs = [];
  const rodMat = mat('#6e4a2c', { map: tex.woodDark, roughness: 0.42, metalness: 0.08 });
  for (let i = 0; i < 12; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03 - i * 0.0017, 0.034 - i * 0.0017, 1, 8), rodMat);
    seg.castShadow = true;
    scene.add(seg);
    rodSegs.push(seg);
  }
  const guideMat = mat('#c9ccd1', { metalness: 0.85, roughness: 0.25 });
  const guides = [];
  for (let i = 0; i < 5; i++) {
    const guide = new THREE.Mesh(new THREE.TorusGeometry(0.055 - i * 0.007, 0.011, 6, 14), guideMat);
    scene.add(guide);
    guides.push(guide);
  }
  const gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.62, 10),
    mat('#c9a876', { map: tex.wood, roughness: 0.85 }));
  gripMesh.castShadow = true;
  scene.add(gripMesh);
  const reelGroup = new THREE.Group();
  const reelBody = ball(0.14, '#3a4a5a', 0, 0, 0, { metalness: 0.55, roughness: 0.35 });
  reelBody.scale.set(1, 1.15, 0.62);
  reelGroup.add(reelBody);
  const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.09, 18),
    mat('#c9ccd1', { metalness: 0.85, roughness: 0.22 }));
  spool.rotation.x = Math.PI / 2;
  spool.position.z = 0.09;
  reelGroup.add(spool);
  const spoolLine = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 20),
    mat('#e8f0ee', { roughness: 0.6 }));
  spoolLine.position.z = 0.09;
  reelGroup.add(spoolLine);
  const crankArm = box(0.2, 0.035, 0.035, '#c9ccd1', 0.1, 0, 0.17, { metalness: 0.85, roughness: 0.25 });
  reelGroup.add(crankArm);
  const crankKnob = ball(0.045, '#2c2118', 0.2, 0, 0.2, { roughness: 0.5 });
  reelGroup.add(crankKnob);
  scene.add(reelGroup);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(26 * 3), 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf2f7fa, transparent: true, opacity: 0.92 });
  const line = new THREE.Line(lineGeo, lineMat);
  line.frustumCulled = false;
  scene.add(line);

  const bobber = new THREE.Group();
  const bobLow = ball(0.17, '#e84f3f', 0, -0.04, 0, { roughness: 0.28, metalness: 0.05 });
  bobLow.scale.y = 0.92;
  bobber.add(bobLow);
  const bobTop = ball(0.168, '#ffffff', 0, 0.06, 0, { roughness: 0.28 });
  bobTop.scale.y = 0.74;
  bobber.add(bobTop);
  const bobBand = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.02, 6, 20),
    mat('#26313a', { roughness: 0.4 }));
  bobBand.rotation.x = Math.PI / 2;
  bobBand.position.y = 0.005;
  bobber.add(bobBand);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.36, 6), mat('#26313a'));
  antenna.position.y = 0.32;
  bobber.add(antenna);
  bobber.add(ball(0.055, '#ffd98a', 0, 0.51, 0,
    { emissive: '#ffb544', emissiveIntensity: 1.1, roughness: 0.3 }));
  bobber.add(glowSprite(0xffbe5a, 0.55, 0.35));
  scene.add(bobber);

  const aimRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 8, 40),
    mat('#ffd98a', { emissive: '#f2b544', emissiveIntensity: 1.0, transparent: true, opacity: 0.95 }));
  aimRing.rotation.x = Math.PI / 2;
  scene.add(aimRing);
  const aimPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.85, 2.6, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.12,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(aimPillar);

  // Per-location dressing, toggled by the active spot.
  const locationGroups = {};
  const swayingPalms = [];
  function scatterTrees(group, count, tint, x0, x1, z, s0, s1, salt, simple = false) {
    for (let i = 0; i < count; i++) {
      const tree = buildPine(s0 + seeded(i, salt) * (s1 - s0), tint, salt + i * 3, simple);
      tree.position.set(x0 + seeded(i, salt + 1) * (x1 - x0),
        0.15, z - seeded(i, salt + 2) * 5.2);
      group.add(tree);
    }
  }
  function scatterRocks(group, count, color, x0, x1, z0, z1, salt) {
    for (let i = 0; i < count; i++) {
      const rock = buildRock(0.45 + seeded(i, salt) * 1.05, color, salt + i * 5);
      rock.position.set(x0 + seeded(i, salt + 1) * (x1 - x0), -0.22,
        z0 + seeded(i, salt + 2) * (z1 - z0));
      group.add(rock);
    }
  }
  { // dock: home shore pines, far-shore forest, shore rocks
    const g = new THREE.Group();
    scatterTrees(g, 8, '#3f6e46', -16, -8.5, -3.5, 0.95, 1.6, 101);
    scatterTrees(g, 26, '#3d6e52', -18, 22, -15.8, 0.62, 1.15, 131, true);
    scatterRocks(g, 7, '#8b949c', -9, -5, 3.4, 5.2, 161);
    locationGroups.dock = g;
  }
  { // river: dense banks, rocks standing in the current with foam collars
    const g = new THREE.Group();
    scatterTrees(g, 8, '#2e6e4a', -17, -7.5, -3, 1.05, 1.9, 201);
    scatterTrees(g, 12, '#2e6e4a', -17, -7, -4.5, 0.9, 1.6, 221, true);
    scatterTrees(g, 30, '#357050', -18, 23, -15.6, 0.7, 1.3, 241, true);
    scatterRocks(g, 11, '#7d8a84', -1, 14, -3.5, 3, 281);
    locationGroups.river = g;
  }
  { // reef: palm islets, coral garden, kelp, light shafts
    const g = new THREE.Group();
    for (const [ix, iz, s] of [[13.5, -8.5, 1.3], [19, -12.5, 1.75], [-13.5, -6.5, 1.05]]) {
      const islet = new THREE.Mesh(displace(new THREE.SphereGeometry(2.7, 22, 14), 0.12, ix),
        mat('#e2cc9e', { map: tex.sand, bumpMap: tex.sand, bumpScale: 0.4, roughness: 0.95 }));
      islet.scale.set(1.4, 0.3, 0.92);
      islet.position.set(ix, -0.28, iz);
      islet.receiveShadow = true; islet.castShadow = true;
      g.add(islet);
      const grassCap = new THREE.Mesh(displace(new THREE.SphereGeometry(1.9, 18, 12), 0.14, ix + 2),
        mat('#4e8454', { map: tex.grass, roughness: 1 }));
      grassCap.scale.set(1.25, 0.26, 0.85);
      grassCap.position.set(ix, 0.02, iz);
      g.add(grassCap);
      const palm = buildPalm(s, ix);
      palm.position.set(ix - 0.55, 0.32, iz);
      g.add(palm); swayingPalms.push(palm);
      const palm2 = buildPalm(s * 0.78, ix + 9);
      palm2.position.set(ix + 1.45, 0.28, iz + 0.7);
      palm2.rotation.y = 2.2;
      g.add(palm2); swayingPalms.push(palm2);
      scatterRocks(g, 3, '#9aa4a8', ix - 2.6, ix + 2.6, iz + 1.6, iz + 2.6, 301 + ix);
    }
    const coralColors = ['#c94f72', '#d96e3f', '#8a5fc0', '#2c9a94', '#d9a83a'];
    for (let i = 0; i < 40; i++) {
      const cx = -1 + seeded(i, 53) * 15.5, cz = -4.8 + seeded(i, 55) * 7.4;
      const color = coralColors[i % coralColors.length];
      if (i % 3 === 0) { // branching staghorn
        const coral = new THREE.Group();
        for (let b = 0; b < 6; b++) {
          const branch = cylinderBetween(new THREE.Vector3(0, 0, 0),
            new THREE.Vector3((seeded(b, i) - 0.5) * 1.1, 0.7 + seeded(b, i + 2) * 0.9,
              (seeded(b, i + 4) - 0.5) * 1.1),
            0.07, mat(color, { roughness: 0.55, emissive: color, emissiveIntensity: 0.14 }), 7);
          coral.add(branch);
        }
        coral.position.set(cx, -2.45, cz);
        g.add(coral);
      } else if (i % 3 === 1) { // brain coral dome
        const dome = new THREE.Mesh(displace(new THREE.SphereGeometry(0.55, 16, 12), 0.22, i),
          mat(color, { map: tex.rock, bumpMap: tex.rock, bumpScale: 1.8, roughness: 0.7,
            emissive: color, emissiveIntensity: 0.1 }));
        dome.scale.y = 0.72;
        dome.position.set(cx, -2.3, cz);
        g.add(dome);
      } else { // sea fan
        const fan = finMesh([[0, 0], [0.75, 0.5], [0.85, 1.25], [0.1, 1.5], [-0.55, 0.8]],
          color, 0.72);
        fan.position.set(cx, -2.5, cz);
        fan.rotation.y = seeded(i, 57) * 3;
        g.add(fan);
      }
    }
    for (let i = 0; i < 16; i++) { // kelp ribbons swaying in the current
      const kelp = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.1, 1, 6),
        mat('#2e7a5a', { map: tex.leaf, side: THREE.DoubleSide, roughness: 0.8,
          transparent: true, opacity: 0.88 }));
      kelp.position.set(-0.5 + seeded(i, 61) * 14, -1.55, -4.2 + seeded(i, 62) * 6.4);
      kelp.userData.phase = seeded(i, 63) * 9;
      kelp.name = 'kelp';
      g.add(kelp);
    }
    for (let i = 0; i < 5; i++) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.1, 7, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xbdf0ee, transparent: true, opacity: 0.02,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      shaft.position.set(1 + i * 3.1, 1.2, -3.2);
      shaft.rotation.z = 0.32;
      g.add(shaft);
    }
    locationGroups.reef = g;
  }
  { // lagoon: dark pines, rocks, lily pads with lotus flowers
    const g = new THREE.Group();
    scatterTrees(g, 8, '#24483a', -17, -7.5, -3.2, 1.05, 2.0, 401);
    scatterTrees(g, 10, '#24483a', -17, -7, -4.8, 0.9, 1.7, 421, true);
    scatterTrees(g, 28, '#2a5442', -17, 22, -15.6, 0.7, 1.3, 441, true);
    scatterRocks(g, 9, '#5d6a72', -2, 14, -4, 2.5, 481);
    for (let i = 0; i < 22; i++) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.34 + seeded(i, 71) * 0.4, 18, 0.5, 5.4),
        mat('#2e6e4a', { map: tex.leaf, side: THREE.DoubleSide, roughness: 0.65 }));
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = seeded(i, 72) * 6.28;
      pad.position.set(-1 + seeded(i, 73) * 14.5, 0.07, -3.6 + seeded(i, 74) * 6.2);
      pad.receiveShadow = true;
      g.add(pad);
      if (i % 5 === 0) {
        const lotus = ball(0.13, '#e8a8c0', pad.position.x, 0.2, pad.position.z,
          { roughness: 0.55, emissive: '#e86a8a', emissiveIntensity: 0.22 });
        lotus.scale.y = 1.25;
        g.add(lotus);
      }
    }
    locationGroups.lagoon = g;
  }
  for (const g of Object.values(locationGroups)) scene.add(g);

  // Layered soft cloud billboards + detailed birds.
  const clouds = [];
  for (let i = 0; i < 10; i++) {
    const material = new THREE.SpriteMaterial({
      map: tex.cloud, transparent: true, opacity: 0.92, depthWrite: false, fog: false });
    const cloud = new THREE.Sprite(material);
    const w = 13 + seeded(i, 71) * 15;
    cloud.scale.set(w, w * 0.42, 1);
    cloud.position.set(-34 + seeded(i, 72) * 72, 10.5 + seeded(i, 73) * 7, -34 - seeded(i, 74) * 18);
    cloud.userData.material = material;
    scene.add(cloud);
    clouds.push(cloud);
  }
  const birds = [];
  for (let i = 0; i < 6; i++) {
    const bird = buildBird();
    bird.scale.setScalar(0.85 + seeded(i, 83) * 0.5);
    bird.userData.offset = seeded(i, 81) * 60;
    bird.userData.height = 7.5 + seeded(i, 82) * 3.5;
    scene.add(bird);
    birds.push(bird);
  }
  // Dragonflies skimming the reeds: iridescent body, four glass wings.
  const dragonflies = [];
  for (let i = 0; i < 9; i++) {
    const fly = new THREE.Group();
    const bodyMat = mat(i % 2 ? '#2c8a9c' : '#3a6ec9', { metalness: 0.55, roughness: 0.25 });
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 0.34, 7), bodyMat);
    abdomen.rotation.z = Math.PI / 2;
    fly.add(abdomen);
    fly.add(ball(0.04, '#26313a', 0.19, 0.01, 0, { roughness: 0.2 }));
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xdff2f8, transparent: true,
      opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
    fly.userData.wings = [];
    for (const side of [-1, 1]) {
      for (const back of [0, 1]) {
        const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.3 - back * 0.05, 0.075), wingMat);
        wing.position.set(0.1 - back * 0.09, 0.035, side * 0.17);
        wing.rotation.x = -Math.PI / 2;
        wing.rotation.z = side * (0.5 + back * 0.35);
        fly.add(wing);
        fly.userData.wings.push(wing);
      }
    }
    fly.userData.seed = i * 1.73;
    scene.add(fly);
    dragonflies.push(fly);
  }

  // Particles: rain streaks, lagoon motes/fireflies, splash droplets,
  // wind-blown leaves.
  function makePoints(count, color, size, opacity, additive = false) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      color, size, transparent: true, opacity, depthWrite: false, map: tex.glow,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    points.frustumCulled = false;
    scene.add(points);
    return points;
  }
  const rain = makePoints(1100, 0xcfe2f2, 0.085, 0.6);
  const rainSeeds = Array.from({ length: 1100 }, (_, i) => [seeded(i, 91), seeded(i, 92), seeded(i, 93)]);
  const motes = makePoints(220, 0x8ce8d2, 0.15, 0.85, true);
  const moteSeeds = Array.from({ length: 220 }, (_, i) => [seeded(i, 95), seeded(i, 96), seeded(i, 97)]);
  const fireflies = makePoints(90, 0xffe89a, 0.17, 0.9, true);
  const fireflySeeds = Array.from({ length: 90 }, (_, i) => [seeded(i, 105), seeded(i, 106), seeded(i, 107)]);
  const leaves = makePoints(130, 0x7ab56e, 0.14, 0.85);
  const leafSeeds = Array.from({ length: 130 }, (_, i) => [seeded(i, 115), seeded(i, 116), seeded(i, 117)]);
  const SPLASH_MAX = 640;
  const splashPoints = makePoints(SPLASH_MAX, 0xe4f4fa, 0.14, 0.95);
  const splashPool = Array.from({ length: SPLASH_MAX },
    () => ({ life: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 }));
  let splashCursor = 0;
  function burst(x, y, z, n, power = 1) {
    for (let i = 0; i < n; i++) {
      const p = splashPool[splashCursor];
      splashCursor = (splashCursor + 1) % SPLASH_MAX;
      p.life = 0.45 + Math.random() * 0.55;
      p.x = x; p.y = y; p.z = z;
      p.vx = (Math.random() - 0.5) * 2.8 * power;
      p.vy = (1.7 + Math.random() * 2.9) * power;
      p.vz = (Math.random() - 0.5) * 2.4 * power;
    }
  }
  // Expanding foam rings: bobber ripples, rain rings, fight splashes.
  const rings = [];
  for (let i = 0; i < 30; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.032, 6, 34),
      new THREE.MeshBasicMaterial({ color: 0xeaf6fa, transparent: true, opacity: 0,
        depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    ring.renderOrder = 5;
    scene.add(ring);
    rings.push({ mesh: ring, t: 99, max: 1 });
  }
  let ringCursor = 0;
  function spawnRing(x, z, max = 1.1) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.t = 0; r.max = max;
    r.mesh.position.x = x; r.mesh.position.z = z;
  }

  // Fish: shadow school + the one on the line.
  const shadowFish = [];
  for (let i = 0; i < 8; i++) { const holder = new THREE.Group(); scene.add(holder); shadowFish.push(holder); }
  const heroHolder = new THREE.Group();
  scene.add(heroHolder);
  let heroSpeciesId = null;
  const shadowSpeciesIds = new Array(8).fill(null);

  const tmpColor = new THREE.Color();
  const camTarget = new THREE.Vector3(0.4, 1.12, -1);
  const camPos = new THREE.Vector3(-1.0, 3.55, 12.3);
  let lastState = 'idle';
  let lastLocation = null;
  let frame = 0;
  let splashTimer = 0;
  let ringTimer = 0;
  let frameMsEma = 16;
  let lastRenderAt = 0;
  let adaptiveDropped = false;

  function setQuality(q) {
    quality = q;
    const dpr = q === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    renderer.setPixelRatio(dpr);
    sun.castShadow = q === 'high';
    resize();
  }
  function resize() {
    const w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function applyAtmosphere(view) {
    const { location, phase, weather } = view;
    const light = PHASE_LIGHT[phase.id];
    const night = phase.id === 'night';
    const raining = weather.id === 'rain';
    skyUniforms.top.value.set(phase.sky[0]).lerp(tmpColor.set(location.sky[0]), 0.3);
    skyUniforms.mid.value.set(phase.sky[1]).lerp(tmpColor.set(location.sky[1]), 0.3);
    skyUniforms.low.value.set(phase.sky[2]).lerp(tmpColor.set(location.sky[2]), 0.3);
    if (raining) {
      skyUniforms.top.value.lerp(tmpColor.set('#46586a'), 0.55);
      skyUniforms.mid.value.lerp(tmpColor.set('#6e8296'), 0.55);
      skyUniforms.low.value.lerp(tmpColor.set('#93a7b4'), 0.5);
    }
    const sunDir = new THREE.Vector3(light.sunPos[0], light.sunPos[1] * 0.82, light.sunPos[2] - 16)
      .normalize();
    skyUniforms.sunDir.value.copy(sunDir);
    skyUniforms.sunColor.value.set(night ? '#dfe9ff' : light.sun);
    skyUniforms.sunGlow.value = raining ? 0.14 : night ? 0.55 : 0.95;
    scene.fog.color.set(light.fog);
    if (raining) scene.fog.color.lerp(tmpColor.set('#7d93a5'), 0.5);
    scene.fog.near = raining ? 24 : 34;
    scene.fog.far = raining ? 72 : 95;
    hemi.intensity = light.hemiI * (raining ? 0.72 : 1);
    hemi.color.set(phase.sky[1]).lerp(tmpColor.set('#ffffff'), 0.45);
    hemi.groundColor.set(location.water[1]);
    sun.intensity = light.sunI * (raining ? 0.42 : 1);
    sun.color.set(light.sun);
    sun.position.set(light.sunPos[0], light.sunPos[1], light.sunPos[2]);
    bounce.intensity = night ? 0.14 : 0.32;
    bounce.color.set(location.water[0]).lerp(tmpColor.set('#ffffff'), 0.35);
    renderer.toneMappingExposure = light.exposure * (raining ? 0.94 : 1);
    stars.material.opacity = night ? 0.95 : phase.id === 'dusk' || phase.id === 'dawn' ? 0.32 : 0;
    // Water body: deep saturated location colour, darkened at night,
    // warmed toward the horizon colour at dawn/dusk. Never pale.
    waterUniforms.deepColor.value.set(location.water[1])
      .offsetHSL(0, 0.12, night ? -0.03 : -0.075);
    waterUniforms.shallowColor.value.set(location.water[0])
      .offsetHSL(0, 0.16, night ? -0.06 : -0.045);
    if (phase.id === 'dusk' || phase.id === 'dawn') {
      waterUniforms.shallowColor.value.lerp(tmpColor.set('#5a4a6e'), 0.13);
      waterUniforms.deepColor.value.lerp(tmpColor.set('#2c3454'), 0.3);
    }
    if (raining) {
      waterUniforms.deepColor.value.lerp(tmpColor.set('#2c4a5a'), 0.45);
      waterUniforms.shallowColor.value.lerp(tmpColor.set('#4a6e7e'), 0.45);
    }
    waterUniforms.skyColor.value.copy(skyUniforms.mid.value)
      .lerp(tmpColor.set(skyUniforms.low.value), 0.45);
    waterUniforms.sunDir.value.copy(sunDir);
    waterUniforms.sunColor.value.set(night ? '#bcd2ff' : light.sun)
      .multiplyScalar(raining ? 0.25 : 1);
    waterUniforms.opacity.value = location.id === 'reef' ? 0.74 : 0.8;
    waterUniforms.waveAmp.value = weather.id === 'wind' ? 1.9 : raining ? 1.25 : 1;
    waterUniforms.foamAmt.value = weather.id === 'wind' ? 0.95 : raining ? 0.8 : 0.6;
    bed.material.color.set(location.water[0]).offsetHSL(0, -0.05, -0.06);
    const lampOn = night || phase.id === 'dusk' || phase.id === 'dawn';
    dock.userData.lampLight.intensity = lampOn ? 1.65 : 0.35;
    dock.userData.lampGlow.material.opacity = lampOn ? 0.46 : 0.14;
    dock.userData.lampGlass.material.emissiveIntensity = lampOn ? 2.4 : 0.7;
    for (const cloud of clouds) {
      cloud.userData.material.color.set(
        night ? '#39466a' : raining ? '#8496a8'
        : phase.id === 'day' ? '#ffffff'
        : phase.id === 'dusk' ? '#f2b49a' : '#f6cdbd');
      cloud.userData.material.opacity = raining ? 0.97 : night ? 0.75 : 0.92;
    }
    for (const bird of birds) bird.visible = !night && !raining;
    for (const fly of dragonflies) fly.visible = !night && !raining;
    rain.visible = raining;
    motes.visible = location.id === 'lagoon';
    fireflies.visible = night || phase.id === 'dusk';
    leaves.visible = weather.id === 'wind';
  }

  function rodTipWorld(view) {
    const pose = view.pose;
    const grip = new THREE.Vector3(-3.5 + pose.lean * 0.22, 2.62 - pose.crouch * 0.22, 0.9);
    const dirAngle = -pose.armAngle; // 2D armAngle is negative-up; flip for 3D pitch
    const len = 3.6;
    const tip = new THREE.Vector3(
      grip.x + Math.cos(dirAngle) * len - pose.rodBend * 0.95,
      grip.y + Math.sin(dirAngle) * len - pose.rodBend * 1.05,
      0.9);
    const mid = new THREE.Vector3(
      grip.x + Math.cos(dirAngle) * len * 0.55,
      grip.y + Math.sin(dirAngle) * len * 0.55 - pose.rodBend * 0.3,
      0.9);
    return { grip, mid, tip, dirAngle };
  }
  function bendRod(view) {
    const { grip, mid, tip, dirAngle } = rodTipWorld(view);
    const butt = new THREE.Vector3(grip.x - Math.cos(dirAngle) * 0.55,
      grip.y - Math.sin(dirAngle) * 0.55, grip.z);
    const curve = new THREE.QuadraticBezierCurve3(butt, mid, tip);
    const pts = curve.getPoints(12);
    for (let i = 0; i < 12; i++) {
      const dir = new THREE.Vector3().subVectors(pts[i + 1], pts[i]);
      rodSegs[i].position.copy(pts[i]).addScaledVector(dir, 0.5);
      rodSegs[i].scale.y = dir.length();
      rodSegs[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    guides.forEach((guide, i) => {
      const p = curve.getPoint(0.38 + i * 0.15);
      guide.position.set(p.x, p.y - 0.055, p.z);
      guide.rotation.y = Math.PI / 2 - dirAngle * 0.4;
    });
    limbBetween(gripMesh, butt, new THREE.Vector3(
      grip.x + Math.cos(dirAngle) * 0.18, grip.y + Math.sin(dirAngle) * 0.18, grip.z));
    reelGroup.position.set(grip.x - 0.1, grip.y - 0.26, grip.z + 0.12);
    const cranking = view.state === 'reeling' && view.holding;
    reelGroup.rotation.z = cranking ? view.t * 13 : 0.4;
    // Human pose: near hand owns the grip, far hand braces the butt or
    // cranks the reel knob in sync with its rotation (angler.js IK).
    const crankWorld = new THREE.Vector3(0.2, 0, 0.2)
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), reelGroup.rotation.z)
      .add(reelGroup.position);
    const rodDir = new THREE.Vector3(Math.cos(dirAngle), Math.sin(dirAngle), 0);
    poseHumanAngler(angler, view, grip, butt, crankWorld, rodDir);
    return tip;
  }
  function updateLine(tip, target, sag, tense) {
    const pos = lineGeo.attributes.position;
    const mid = new THREE.Vector3().addVectors(tip, target).multiplyScalar(0.5);
    mid.y = Math.max(tip.y, target.y) - sag;
    const curve = new THREE.QuadraticBezierCurve3(tip, mid, target);
    const pts = curve.getPoints(25);
    for (let i = 0; i < 26; i++) pos.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
    pos.needsUpdate = true;
    lineMat.color.set(tense ? '#ff8a70' : '#f2f7fa');
    line.visible = true;
  }
  function syncFishModel(holder, species, length, cache, index, silhouette = false) {
    if (cache[index] !== species.id) {
      cache[index] = species.id;
      holder.clear();
      const model = buildFishModel(species, length);
      if (silhouette) {
        model.traverse(part => {
          if (part.material && part.material.color) {
            part.material = part.material.clone();
            part.material.color.multiplyScalar(0.3);
            if (part.material.emissive) part.material.emissiveIntensity = 0;
          }
        });
      }
      holder.add(model);
    }
    return holder.children[0];
  }
  function wagFish(model, t, speed, phase = 0) {
    if (!model) return;
    if (model.userData.tail) {
      model.userData.tail.rotation.y = Math.sin(t * speed + phase) * 0.55;
    }
    if (model.userData.body) {
      model.userData.body.rotation.y = Math.sin(t * speed + phase - 0.7) * 0.1;
    }
    (model.userData.pecs || []).forEach((pec, i) => {
      pec.rotation.x = Math.sin(t * speed * 0.9 + phase + i * 2.4) * 0.4;
    });
  }

  function render(view, dt) {
    frame += 1;
    const t = view.t;
    if (view.location.id !== lastLocation) {
      lastLocation = view.location.id;
      for (const [id, g] of Object.entries(locationGroups)) g.visible = id === lastLocation;
    }
    applyAtmosphere(view);
    waterUniforms.time.value = t;

    const drift = view.weather.id === 'wind' ? 1.5 : view.weather.id === 'rain' ? 0.9 : 0.45;
    for (const cloud of clouds) {
      cloud.position.x += drift * dt;
      if (cloud.position.x > 44) cloud.position.x = -44;
    }
    for (const bird of birds) {
      const bx = ((bird.userData.offset + t * 1.6) % 58) - 29;
      bird.position.set(bx, bird.userData.height + Math.sin(t * 1.6 + bird.userData.offset) * 0.45, -13.5);
      bird.rotation.y = 0.12;
      const flap = Math.sin(t * 7.5 + bird.userData.offset) * 0.6;
      bird.userData.wingL.rotation.x = flap;
      bird.userData.wingR.rotation.x = -flap;
    }
    for (const fly of dragonflies) {
      const s = fly.userData.seed;
      fly.position.set(-5.5 + Math.sin(t * 0.43 + s) * 4.6 + Math.sin(t * 1.7 + s * 3) * 0.5,
        0.75 + Math.sin(t * 1.35 + s * 2) * 0.42, 2.6 + Math.cos(t * 0.37 + s) * 1.7);
      fly.rotation.y = Math.cos(t * 0.43 + s) * 1.2;
      fly.rotation.z = Math.sin(t * 2.1 + s) * 0.18;
      fly.userData.wings.forEach((wing, wi) => {
        wing.rotation.y = Math.sin(t * 46 + wi * 1.6) * 0.55;
      });
    }
    for (const reed of reeds.children) {
      reed.rotation.z = Math.sin(t * 1.5 + reed.userData.phase)
        * (view.weather.id === 'wind' ? 0.17 : 0.07);
      reed.rotation.x = Math.cos(t * 1.2 + reed.userData.phase) * 0.04;
    }
    for (const palm of swayingPalms) {
      palm.rotation.z = Math.sin(t * 0.9 + palm.userData.swayPhase)
        * (view.weather.id === 'wind' ? 0.045 : 0.018);
    }
    if (locationGroups.reef.visible) {
      for (const child of locationGroups.reef.children) {
        if (child.name === 'kelp') {
          child.rotation.z = Math.sin(t * 0.9 + child.userData.phase) * 0.22;
          child.rotation.y = Math.cos(t * 0.6 + child.userData.phase) * 0.4;
        }
      }
    }
    boat.position.y = 0.2 + Math.sin(t * 1.12) * 0.07;
    boat.rotation.z = Math.sin(t * 1.12 + 0.6) * (view.weather.id === 'wind' ? 0.06 : 0.035);
    boat.rotation.x = Math.sin(t * 0.88) * 0.022;
    dock.userData.lampGroup.rotation.z = Math.sin(t * 1.7) * 0.05;
    dock.userData.lampLight.intensity *= 0.94 + Math.sin(t * 11) * 0.04 + Math.sin(t * 23) * 0.02;

    // Angler pose (lean, breath, blink, head tracking, IK arms) is
    // solved inside bendRod via poseHumanAngler in angler.js.
    const rodTip = bendRod(view);

    const st = view.state;
    const bob = view.bobber;
    let bobPos = null;
    if (st === 'flying') {
      bobPos = new THREE.Vector3(worldX(bob.x), 0.25 + Math.max(0, (520 - bob.y)) / 95, worldZ(540));
    } else if (['waiting', 'bite', 'reeling'].includes(st)) {
      const dip = st === 'bite' ? -0.17 : Math.sin(t * 3.1) * 0.05;
      bobPos = new THREE.Vector3(worldX(bob.x), 0.1 + dip, worldZ(bob.y));
    }
    if (bobPos) {
      bobber.visible = true;
      bobber.position.copy(bobPos);
      bobber.rotation.z = Math.sin(t * 2.5) * 0.15;
      bobber.rotation.x = Math.cos(t * 2.1) * 0.1;
    } else bobber.visible = false;

    // Hero fish: approaching under the surface, leaping in the fight,
    // or held up as a trophy after the catch.
    let heroPos = null;
    if (view.fish && ['waiting', 'bite', 'reeling', 'caught'].includes(st)) {
      const sp = view.fish.species;
      const length = clamp(1.15 + view.fish.kg * 0.085, 1.25, 3.5);
      const model = syncFishModel(heroHolder, sp, length, [heroSpeciesId], 0);
      heroSpeciesId = sp.id;
      heroHolder.visible = true;
      if (st === 'waiting' || st === 'bite') {
        const approach = st === 'bite' ? 1 : clamp(1 - view.biteTimer / 4, 0, 1);
        heroPos = new THREE.Vector3(bobPos.x - 2.3 + approach * 1.9 + Math.sin(t * 2.2) * 0.22,
          -0.4 + Math.sin(t * 2.6) * 0.08, bobPos.z + 0.25);
        heroHolder.rotation.set(0, Math.sin(t * 2.2) * 0.18, Math.sin(t * 3) * 0.05);
      } else if (st === 'reeling') {
        const surging = view.reel.surge === 'surge';
        const leap = Math.abs(Math.sin(t * (surging ? 3.1 : 2.2)));
        heroPos = new THREE.Vector3(bobPos.x - 0.35, 0.1 + leap * (surging ? 1.5 : 0.85), bobPos.z);
        heroHolder.rotation.set(Math.sin(t * 4.4) * 0.35, 0.25 + Math.sin(t * 2.8) * 0.3,
          0.55 - leap * 0.95);
        splashTimer -= dt;
        if (splashTimer <= 0) {
          splashTimer = surging ? 0.09 : 0.22;
          burst(heroPos.x, 0.12, heroPos.z, surging ? 11 : 6, surging ? 1.3 : 0.9);
          if (surging) spawnRing(heroPos.x, heroPos.z, 1.6);
        }
      } else {
        heroPos = new THREE.Vector3(-1.35, 1.8 + Math.sin(t * 1.6) * 0.12, 1.65);
        heroHolder.rotation.set(0, Math.sin(t * 0.9) * 0.5, Math.sin(t * 1.3) * 0.12);
        if (frame % 14 === 0) burst(heroPos.x, heroPos.y - 0.55, heroPos.z, 3, 0.5);
      }
      heroHolder.position.copy(heroPos);
      wagFish(model, t, st === 'reeling' ? 15 : st === 'caught' ? 3.2 : 7);
    } else heroHolder.visible = false;

    if (st === 'idle' || st === 'charging') {
      const lure = new THREE.Vector3(rodTip.x + Math.sin(t * 1.8) * 0.14, rodTip.y - 1.05, rodTip.z);
      bobber.visible = true;
      bobber.position.copy(lure);
      bobber.scale.setScalar(0.72);
      updateLine(rodTip, lure, 0.06, false);
    } else {
      bobber.scale.setScalar(1);
      if (bobPos && st !== 'caught' && st !== 'escaped') {
        const target = st === 'reeling' && heroPos
          ? new THREE.Vector3(heroPos.x + 0.55, heroPos.y + 0.12, heroPos.z) : bobPos;
        updateLine(rodTip, target, st === 'reeling' ? 0.1 : 0.85,
          st === 'reeling' && view.reel.tension > 80);
      } else line.visible = false;
    }

    const aiming = st === 'idle' || st === 'charging';
    aimRing.visible = aimPillar.visible = aiming;
    if (aiming) {
      const ax = worldX(view.aimX), az = worldZ(470 + (view.aimX - 470) * 0.16);
      aimRing.position.set(ax, 0.1 + Math.sin(t * 3) * 0.03, az);
      const pulse = 1 + Math.sin(t * 3.4) * 0.1;
      aimRing.scale.set(pulse, pulse, 1);
      aimPillar.position.set(ax, 1.3, az);
    }

    view.shadows.forEach((sh, i) => {
      const holder = shadowFish[i];
      const model = syncFishModel(holder, sh.species, 1.3 + sh.size / 58, shadowSpeciesIds, i, true);
      holder.visible = true;
      holder.position.set(worldX(sh.x), -0.5 - (sh.y - 500) / 260, worldZ(sh.y));
      holder.rotation.y = sh.dir < 0 ? Math.PI : 0;
      holder.rotation.z = Math.sin(t * 2.4 + sh.phase) * 0.06;
      wagFish(model, t, 6.5, sh.phase);
    });

    if (st !== lastState) {
      if (st === 'waiting' && bobPos) { burst(bobPos.x, 0.15, bobPos.z, 30, 1); spawnRing(bobPos.x, bobPos.z, 1.35); }
      if (st === 'bite' && bobPos) { burst(bobPos.x, 0.15, bobPos.z, 34, 1.2); spawnRing(bobPos.x, bobPos.z, 1.55); }
      if (st === 'caught') { burst(-1.35, 0.2, 1.65, 46, 1.45); spawnRing(-1.35, 1.65, 2.1); }
      if (st === 'escaped' && bobPos) burst(bobPos.x, 0.15, bobPos.z, 26, 1.1);
      lastState = st;
    }
    ringTimer -= dt;
    if (ringTimer <= 0) {
      ringTimer = view.weather.id === 'rain' ? 0.13 : 0.65;
      spawnRing(-6 + Math.random() * 17, -2.5 + Math.random() * 6,
        view.weather.id === 'rain' ? 0.55 : 1.0);
      if (bobPos && st === 'waiting') spawnRing(bobPos.x, bobPos.z, 0.85);
    }
    for (const r of rings) {
      if (r.t > 1.5) { r.mesh.material.opacity = 0; continue; }
      r.t += dt;
      const s = 0.25 + r.t * r.max;
      r.mesh.scale.set(s, s, 1);
      r.mesh.material.opacity = 0.52 * Math.max(0, 1 - r.t / 1.5);
    }
    const sp = splashPoints.geometry.attributes.position;
    splashPool.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.vy -= 6.8 * dt;
        if (p.y < 0.02) p.life = Math.min(p.life, 0.05);
      } else p.y = -50;
      sp.setXYZ(i, p.x, p.y, p.z);
    });
    sp.needsUpdate = true;
    if (rain.visible) {
      const rp = rain.geometry.attributes.position;
      rainSeeds.forEach((s, i) => {
        const y = 11.5 - ((s[1] * 11.5 + t * 10.5) % 11.5);
        rp.setXYZ(i, -13 + s[0] * 31 + y * 0.16, y, -7.5 + s[2] * 13.5);
      });
      rp.needsUpdate = true;
    }
    if (motes.visible) {
      const mp = motes.geometry.attributes.position;
      moteSeeds.forEach((s, i) => {
        mp.setXYZ(i, -7 + s[0] * 20 + Math.sin(t * 0.7 + i) * 0.35,
          0.25 + s[1] * 2.6 + Math.sin(t * 1.1 + i * 1.7) * 0.22, -4.5 + s[2] * 8);
      });
      mp.needsUpdate = true;
      motes.material.opacity = 0.55 + Math.sin(t * 1.8) * 0.3;
    }
    if (fireflies.visible) {
      const fp = fireflies.geometry.attributes.position;
      fireflySeeds.forEach((s, i) => {
        fp.setXYZ(i, -12 + s[0] * 22 + Math.sin(t * 0.55 + i * 2.1) * 0.8,
          0.5 + s[1] * 2.8 + Math.sin(t * 0.9 + i * 1.3) * 0.35, -4 + s[2] * 8);
      });
      fp.needsUpdate = true;
      fireflies.material.opacity = 0.45 + Math.abs(Math.sin(t * 1.4)) * 0.5;
    }
    if (leaves.visible) {
      const lp = leaves.geometry.attributes.position;
      leafSeeds.forEach((s, i) => {
        const x = -14 + ((s[0] * 30 + t * 3.4) % 30);
        lp.setXYZ(i, x, 0.4 + s[1] * 4.2 + Math.sin(t * 2.2 + i) * 0.4, -5 + s[2] * 10);
      });
      lp.needsUpdate = true;
    }

    // Cinematic camera: gentle idle drift, lean toward the action.
    const focusX = st === 'reeling' && heroPos ? heroPos.x
      : bobPos ? bobPos.x : aiming ? worldX(view.aimX) : 1.5;
    const desired = new THREE.Vector3(
      clamp(-1.15 + focusX * 0.13 + Math.sin(t * 0.16) * 0.3, -2.1, 2.1),
      st === 'reeling' ? 3.18 : 3.4,
      st === 'reeling' ? 10.7 : 11.35); // closer: angler reads as a man
    camPos.lerp(desired, 1 - Math.pow(0.02, dt));
    camera.position.copy(camPos);
    camTarget.lerp(new THREE.Vector3(clamp(0.05 + focusX * 0.2, -1, 2.9), 1.18, -1),
      1 - Math.pow(0.02, dt));
    camera.lookAt(camTarget);

    renderer.render(scene, camera);
    // Adaptive quality: on a weak GPU, trade resolution + shadows for a
    // playable frame rate instead of a slideshow.
    const nowMs = performance.now();
    if (lastRenderAt) frameMsEma = frameMsEma * 0.94 + (nowMs - lastRenderAt) * 0.06;
    lastRenderAt = nowMs;
    if (!adaptiveDropped && quality === 'high' && frame > 14 && frameMsEma > 40) {
      adaptiveDropped = true;
      renderer.setPixelRatio(0.75);
      sun.castShadow = false;
      resize();
    }
  }

  return { render, setQuality, burst };
}
