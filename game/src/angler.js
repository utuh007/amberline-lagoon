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

// ---- natural sculpted head -------------------------------------------
// One continuous mesh deformed from a sphere: cranium, forehead,
// temples, cheekbones, eye sockets, brow, nose, lips area, jaw and
// chin are displaced into the surface itself, so no feature is a blob
// glued onto a ball. Eyes, lids, brows and lips sit *in* that surface.
const gauss = (v, w) => Math.exp(-(v * v) / (w * w));
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function profileAt(points, y) {
  for (let i = 0; i < points.length - 1; i++) {
    const [y0, v0] = points[i], [y1, v1] = points[i + 1];
    if (y <= y0 && y >= y1) {
      const t = smooth(y1, y0, y);
      return v1 + (v0 - v1) * t;
    }
  }
  return points[points.length - 1][1];
}
function sculptedHeadGeometry() {
  const geo = new THREE.SphereGeometry(1, 110, 84);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const skinBase = new THREE.Color('#c98a5e');
  const skinLight = new THREE.Color('#dda273');
  const skinShade = new THREE.Color('#b2764a');
  const rosy = new THREE.Color('#c97a58');
  const lipTone = new THREE.Color('#a05a44');
  const browTone = new THREE.Color('#4a3423');
  const tmp = new THREE.Color();
  // half-width / depth of the head at each height (unit y, top first):
  // broad cranium, temples, cheekbones, then a jaw that narrows to chin
  const widthProfile = [[1, 0.55], [0.72, 0.88], [0.42, 0.97], [0.12, 1.0],
    [-0.18, 0.95], [-0.48, 0.88], [-0.78, 0.72], [-1, 0.48]];
  const depthProfile = [[1, 0.6], [0.72, 0.92], [0.42, 0.99], [0.1, 1.0],
    [-0.2, 0.96], [-0.5, 0.88], [-0.8, 0.72], [-1, 0.45]];
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    let x = px * 0.162 * profileAt(depthProfile, py);
    let y = py * 0.207;
    let z = pz * 0.146 * profileAt(widthProfile, py);
    const front = smooth(-0.05, 0.72, px); // 1 on the face, 0 at the back
    const az = Math.abs(z);
    // forehead slopes gently back into the hairline
    x -= front * gauss(y - 0.13, 0.075) * 0.012;
    // brow ridge, then eye sockets carved in beneath it
    x += front * gauss(y - 0.072, 0.026) * gauss(az - 0.055, 0.052) * 0.007;
    x -= front * gauss(y - 0.026, 0.034) * gauss(az - 0.057, 0.04) * 0.016;
    // cheekbones and the soft hollow below them
    x += front * gauss(y + 0.012, 0.04) * gauss(az - 0.09, 0.045) * 0.011;
    x -= front * gauss(y + 0.062, 0.032) * gauss(az - 0.078, 0.05) * 0.007;
    // nose grown out of the face: bridge, tip, base and wings
    x += front * gauss(z, 0.022) * (gauss(y - 0.045, 0.045) * 0.006
      + gauss(y + 0.032, 0.024) * 0.029 + gauss(y + 0.062, 0.02) * 0.013);
    x += front * gauss(az - 0.028, 0.015) * gauss(y + 0.064, 0.018) * 0.009;
    // philtrum, mouth mound and chin
    x -= front * gauss(z, 0.02) * gauss(y + 0.092, 0.014) * 0.004;
    x += front * gauss(z, 0.04) * (gauss(y + 0.094, 0.009) * 0.009
      + gauss(y + 0.11, 0.01) * 0.011);
    x -= front * gauss(z, 0.04) * gauss(y + 0.148, 0.012) * 0.005;
    x += front * gauss(z, 0.042) * gauss(y + 0.176, 0.03) * 0.01;
    // jaw angles at the back of the jaw, temples slightly hollow
    x -= smooth(0.2, 0.8, Math.abs(pz)) * gauss(y + 0.1, 0.05) * 0.006;
    z *= 1 - gauss(y - 0.09, 0.05) * smooth(0.55, 1, Math.abs(pz)) * 0.05;
    // flatten the back of the skull a touch
    x += smooth(0.3, 1, -px) * 0.012;
    pos.setXYZ(i, x, y, z);
    // skin colour painted per-vertex: warm base, lighter forehead and
    // nose bridge, rosy cheeks and nose tip, shaded jaw underside
    tmp.copy(skinBase).lerp(skinLight, front * gauss(y - 0.09, 0.09) * 0.55);
    tmp.lerp(rosy, front * gauss(y + 0.045, 0.045) * gauss(az - 0.082, 0.045) * 0.5);
    tmp.lerp(rosy, front * gauss(z, 0.03) * gauss(y + 0.04, 0.03) * 0.35);
    tmp.lerp(skinShade, smooth(-0.12, -0.21, y) * 0.45);
    tmp.lerp(skinShade, front * gauss(y - 0.026, 0.03) * gauss(az - 0.057, 0.038) * 0.28);
    tmp.lerp(skinShade, front * gauss(az - 0.03, 0.014) * gauss(y + 0.052, 0.035) * 0.38);
    const lipMask = front * smooth(0.042, 0.03, az)
      * Math.min(1, gauss(y + 0.094, 0.0075) + gauss(y + 0.11, 0.0085));
    tmp.lerp(lipTone, lipMask * 0.9);
    const browMask = front * gauss(y - 0.063, 0.0085)
      * smooth(0.016, 0.03, az) * smooth(0.108, 0.092, az);
    tmp.lerp(browTone, browMask * 0.95);
    tmp.convertSRGBToLinear();
    const grain = 0.985 + 0.03 * Math.sin(px * 91 + py * 57 + pz * 73);
    colors[i * 3] = tmp.r * grain;
    colors[i * 3 + 1] = tmp.g * grain;
    colors[i * 3 + 2] = tmp.b * grain;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildNaturalHead(mats) {
  const { skin, hair, cap, capBrim } = mats;
  const head = new THREE.Group();
  const faceSkin = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.58, metalness: 0,
    bumpMap: skin.bumpMap, bumpScale: 0.004,
  });
  const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const skinPlain = std(srgb('#c98f66'), { roughness: 0.62 });
  const skull = new THREE.Mesh(sculptedHeadGeometry(), faceSkin);
  skull.castShadow = true;
  head.add(skull);
  // neck tapering into the hoodie collar, jaw shadow above it
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.078, 0.15, 24), skinPlain);
  neck.position.set(-0.012, -0.235, 0);
  neck.castShadow = true;
  head.add(neck);
  head.add(ellipsoid(0.07, skinPlain, -0.01, -0.185, 0, 0.95, 0.72, 1.05));

  // ears level with eyes-to-nose, close to the skull
  for (const side of [-1, 1]) {
    const ear = ellipsoid(0.031, skinPlain, -0.012, -0.012, side * 0.134, 0.48, 1.05, 0.45);
    ear.rotation.x = side * 0.12;
    head.add(ear);
  }

  // nostril shadows tucked under the sculpted nose tip
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.005, std(srgb('#6e4530'), { roughness: 0.85 }),
      0.144, -0.072, side * 0.015, 0.9, 0.5, 1));
  }

  // lips with volume: fuller lower lip, defined upper lip, a soft
  // mouth line that lifts at the corners into a resting smile
  const lipMat = std(srgb('#9c5a44'), { roughness: 0.52 });
  const lipCurve = (lift) => new THREE.CatmullRomCurve3([
    V3(0.138, -0.095 + lift, -0.034), V3(0.148, -0.1 + lift * 0.4, -0.017),
    V3(0.151, -0.101 + lift * 0.25, 0), V3(0.148, -0.1 + lift * 0.4, 0.017),
    V3(0.138, -0.095 + lift, 0.034),
  ]);
  const upperLip = new THREE.Mesh(new THREE.TubeGeometry(lipCurve(0.004), 24, 0.0012, 6), lipMat);
  upperLip.visible = false; // lips are sculpted + painted; helpers keep pose hooks
  const lowerLip = new THREE.Mesh(new THREE.TubeGeometry(lipCurve(-0.002), 24, 0.0012, 6), lipMat);
  lowerLip.visible = false;
  const mouthLine = new THREE.Mesh(new THREE.TubeGeometry(lipCurve(0.002), 24, 0.0016, 8),
    std(srgb('#7e4636'), { roughness: 0.65 }));
  mouthLine.position.set(-0.009, -0.002, 0);
  upperLip.castShadow = lowerLip.castShadow = true;
  head.add(upperLip, lowerLip, mouthLine);

  // eyes seated in the carved sockets: lids wrap the eyeball, lash
  // line along the upper lid edge, brow following the brow bone
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(0.121, 0.03, side * 0.055);
    eye.rotation.y = side * 0.3;
    const white = ellipsoid(0.021, std(srgb('#efe6d8'), { roughness: 0.16 }), 0, 0, 0, 0.68, 0.78, 1.12);
    eye.add(white);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 24),
      std(srgb('#4a2c16'), { roughness: 0.12 }));
    iris.position.set(0.0142, 0.0005, 0.001);
    iris.rotation.y = Math.PI / 2;
    eye.add(iris);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0041, 18),
      std(srgb('#1d120a'), { roughness: 0.1 }));
    pupil.position.set(0.015, 0.0005, 0.001);
    pupil.rotation.y = Math.PI / 2;
    eye.add(pupil);
    eye.add(ellipsoid(0.0026, std('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.9 }),
      0.0158, 0.0048, 0.0042, 0.55, 1, 1));
    const lidMat = skinPlain.clone(); lidMat.side = THREE.DoubleSide;
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.0215, 28, 14, 0, Math.PI * 2, 0, 1.22), lidMat);
    lid.scale.set(0.72, 1, 1.16);
    lid.position.y = 0.004;
    eye.add(lid);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0019, 7, 26, Math.PI),
      std(srgb('#4a3421'), { roughness: 0.9 }));
    lash.rotation.y = Math.PI / 2;
    lash.scale.set(1, 0.8, 1);
    lash.position.set(0.008, 0.001, 0);
    eye.add(lash);
    const lowerLid = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0026, 7, 26, Math.PI), skinPlain);
    lowerLid.rotation.set(Math.PI, Math.PI / 2, 0);
    lowerLid.scale.set(1, 0.72, 1);
    lowerLid.position.set(0.006, -0.001, 0);
    eye.add(lowerLid);
    head.add(eye);
    const browCurve = new THREE.CatmullRomCurve3([
      V3(0.128, 0.07, side * 0.024), V3(0.136, 0.078, side * 0.05),
      V3(0.132, 0.076, side * 0.08), V3(0.121, 0.068, side * 0.103),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 20, 0.0012, 6),
      std(srgb('#43301f'), { roughness: 0.95 }));
    brow.visible = false; // brow is painted into the vertex colours
    brow.position.y = 0.012;
    head.add(brow);
    eyes.push({ eye, lid, brow, side });
  }

  // short hair following the skull under the cap: shell, nape and
  // sideburns, hairline clear of the forehead
  const hairMat = std(srgb('#4a3423'),
    { roughness: 0.95, bumpMap: hair.bumpMap, bumpScale: 0.01, side: THREE.DoubleSide });
  const hairShell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 36, 0, Math.PI * 2, 0, 1.55), hairMat);
  hairShell.scale.set(0.161, 0.212, 0.151);
  hairShell.position.set(-0.016, 0.026, 0);
  hairShell.rotation.z = 0.27; // edge drops at the back, rises at the front
  const nape = ellipsoid(0.105, hairMat, -0.095, -0.06, 0, 0.78, 1.0, 0.92);
  head.add(nape);
  hairShell.castShadow = true;
  head.add(hairShell);
  for (const side of [-1, 1]) {
    head.add(ellipsoid(0.022, hairMat, 0.002, -0.012, side * 0.132, 0.5, 1.0, 0.36));
  }

  // baseball cap sitting on the hair, peak clear of the eyes
  const capMat = std(srgb('#33465e'), { roughness: 0.92 });
  const brimMat = std(srgb('#2a3a4f'), { roughness: 0.94 });
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 26, 0, Math.PI * 2, 0, 1.52), capMat);
  capDome.scale.set(0.172, 0.146, 0.16);
  capDome.position.set(-0.012, 0.098, 0);
  capDome.castShadow = true;
  head.add(capDome);
  const peak = new THREE.Mesh(new THREE.CylinderGeometry(
    0.108, 0.108, 0.009, 28, 1, false, Math.PI / 2 - 0.92, 1.84), brimMat);
  peak.position.set(0.148, 0.11, 0);
  peak.scale.set(1.28, 1, 1);
  peak.rotation.z = -0.09;
  peak.castShadow = true;
  head.add(peak);
  head.add(ellipsoid(0.02, brimMat, -0.012, 0.238, 0, 1, 0.55, 1));
  for (const a of [-0.85, -0.28, 0.28, 0.85]) {
    head.add(capsuleBetween(
      V3(-0.012 + Math.cos(a) * 0.155, 0.115, Math.sin(a) * 0.148),
      V3(-0.012, 0.23, 0), 0.0035, brimMat));
  }
  const faceFill = new THREE.PointLight(0xffe4c4, 0.1, 4.5, 2);
  faceFill.position.set(1.2, 0.3, 1.5);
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
  head.position.set(0.055, 1.15, 0);
  head.rotation.y = -0.52; // friendly three-quarter turn toward the camera
  head.scale.set(1.18, 1.11, 1.18); // face readable at screenshot size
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
  head.rotation.y = -0.52 + Math.sin(t * 0.7) * 0.07 + (reeling ? 0.18 : 0);
  head.rotation.z = -lookDown + (tense ? Math.sin(t * 26) * 0.012 : 0);
  head.rotation.x = Math.sin(t * 0.9) * 0.03;
  // blink every few seconds; under tension he looks focused, never
  // angry: brows stay level, mouth keeps its gentle line, and a catch
  // widens the smile
  const blinkPhase = (t % 3.7) / 3.7;
  const blink = blinkPhase > 0.955 ? Math.sin((blinkPhase - 0.955) / 0.045 * Math.PI) : 0;
  for (const { lid, brow, side } of head.userData.eyes) {
    lid.visible = blink > 0.03; // lid shell only shows mid-blink
    lid.scale.y = 1 + blink * 1.7;
    lid.position.y = 0.004 - blink * 0.017;
    brow.position.y = 0.012 + (tense ? 0.003 : 0);
    brow.rotation.x = side * 0.02;
  }
  head.userData.mouthLine.scale.z = view.state === 'caught' ? 1.3 : tense ? 0.96 : 1.05;
  head.userData.lowerLip.position.y = view.state === 'caught' ? -0.005 : 0;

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
