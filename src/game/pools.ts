import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIMITS, PALETTE } from './config';

/**
 * Helper to prepare a sub-geometry with flat normals and uniform vertex color
 * so multiple parts can be merged into a single InstancedMesh draw call.
 * Because Three.js multiplies vertexColor * instanceColor, keeping the main body
 * white (0xffffff) lets us tint & flash-white via setColorAt while dark/bright
 * eyes keep strong contrast!
 */
function tintedPart(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function buildSlimeGeometry() {
  // Distinct horned coral-red combat slime (~46 tris, baked vibrant vertex colors -> zero camouflage with grass/loot!)
  const body = new THREE.IcosahedronGeometry(0.56, 0);
  body.scale(1.08, 0.84, 1.08);
  body.translate(0, 0.44, 0);

  const belly = new THREE.BoxGeometry(0.68, 0.16, 0.68);
  belly.translate(0, 0.14, 0);

  // Sharp yellow-bone horns on top so top-down silhouette screams "HOSTILE MOB"
  const hornL = new THREE.ConeGeometry(0.14, 0.38, 4);
  hornL.rotateZ(0.32);
  hornL.translate(-0.28, 0.86, -0.02);
  const hornR = new THREE.ConeGeometry(0.14, 0.38, 4);
  hornR.rotateZ(-0.32);
  hornR.translate(0.28, 0.86, -0.02);

  // High-contrast angry eyes (dark socket + bright white pupils)
  const eyeL = new THREE.BoxGeometry(0.18, 0.17, 0.11);
  eyeL.translate(-0.21, 0.56, 0.52);
  const eyeR = new THREE.BoxGeometry(0.18, 0.17, 0.11);
  eyeR.translate(0.21, 0.56, 0.52);
  const pupilL = new THREE.BoxGeometry(0.08, 0.08, 0.06);
  pupilL.translate(-0.21, 0.56, 0.57);
  const pupilR = new THREE.BoxGeometry(0.08, 0.08, 0.06);
  pupilR.translate(0.21, 0.56, 0.57);

  const parts = [
    tintedPart(body, 0xff5a36),
    tintedPart(belly, 0xb91c1c),
    tintedPart(hornL, 0xfef08a),
    tintedPart(hornR, 0xfef08a),
    tintedPart(eyeL, 0x18090c),
    tintedPart(eyeR, 0x18090c),
    tintedPart(pupilL, 0xffffff),
    tintedPart(pupilR, 0xffffff),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildBatGeometry() {
  // Sharp dark-violet body + wide crimson blade wings + neon-yellow eyes (distinct from Epic purple loot!)
  const body = new THREE.OctahedronGeometry(0.35, 0);
  body.scale(0.92, 0.82, 1.18);

  const earL = new THREE.ConeGeometry(0.09, 0.26, 3);
  earL.rotateZ(0.24);
  earL.translate(-0.14, 0.32, 0.08);
  const earR = new THREE.ConeGeometry(0.09, 0.26, 3);
  earR.rotateZ(-0.24);
  earR.translate(0.14, 0.32, 0.08);

  const wingL = new THREE.ConeGeometry(0.4, 1.16, 3);
  wingL.rotateZ(Math.PI / 2 - 0.14);
  wingL.scale(1, 0.22, 1.05);
  wingL.translate(-0.68, 0.1, -0.04);

  const wingR = new THREE.ConeGeometry(0.4, 1.16, 3);
  wingR.rotateZ(-Math.PI / 2 + 0.14);
  wingR.scale(1, 0.22, 1.05);
  wingR.translate(0.68, 0.1, -0.04);

  const eyeL = new THREE.BoxGeometry(0.13, 0.12, 0.1);
  eyeL.translate(-0.14, 0.08, 0.34);
  const eyeR = new THREE.BoxGeometry(0.13, 0.12, 0.1);
  eyeR.translate(0.14, 0.08, 0.34);

  const parts = [
    tintedPart(body, 0x3b0764),
    tintedPart(earL, 0x581c87),
    tintedPart(earR, 0x581c87),
    tintedPart(wingL, 0xe11d48),
    tintedPart(wingR, 0xe11d48),
    tintedPart(eyeL, 0xfef08a),
    tintedPart(eyeR, 0xfef08a),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildGolemGeometry() {
  // Obsidian dark-slate armored brute + blazing orange pauldrons + glowing crimson visor & magma core (never blends with arena rocks!)
  const torso = new THREE.DodecahedronGeometry(0.84, 0);
  torso.scale(1.06, 1.06, 0.88);
  torso.translate(0, 0.98, 0);

  const shoulderL = new THREE.BoxGeometry(0.56, 0.76, 0.58);
  shoulderL.translate(-0.96, 1.1, 0.05);
  const shoulderR = new THREE.BoxGeometry(0.56, 0.76, 0.58);
  shoulderR.translate(0.96, 1.1, 0.05);

  const core = new THREE.OctahedronGeometry(0.28, 0);
  core.translate(0, 0.82, 0.68);

  const visor = new THREE.BoxGeometry(0.76, 0.2, 0.18);
  visor.translate(0, 1.32, 0.66);

  const crest = new THREE.ConeGeometry(0.24, 0.52, 4);
  crest.translate(0, 1.92, 0);

  const parts = [
    tintedPart(torso, 0x1e293b),
    tintedPart(shoulderL, 0xea580c),
    tintedPart(shoulderR, 0xea580c),
    tintedPart(core, 0xfbbf24),
    tintedPart(visor, 0xff2a55),
    tintedPart(crest, 0xf97316),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildBossGeometry() {
  const core = new THREE.DodecahedronGeometry(1.38, 0);
  core.scale(1.1, 1.15, 0.95);
  core.translate(0, 1.65, 0);

  const armL = new THREE.BoxGeometry(0.85, 1.3, 0.85);
  armL.rotateZ(0.2);
  armL.translate(-1.55, 1.75, 0.15);
  const armR = new THREE.BoxGeometry(0.85, 1.3, 0.85);
  armR.rotateZ(-0.2);
  armR.translate(1.55, 1.75, 0.15);

  const hornL = new THREE.ConeGeometry(0.32, 1.15, 4);
  hornL.rotateZ(0.45);
  hornL.translate(-0.85, 3.15, 0);
  const hornR = new THREE.ConeGeometry(0.32, 1.15, 4);
  hornR.rotateZ(-0.45);
  hornR.translate(0.85, 3.15, 0);

  const crown = new THREE.OctahedronGeometry(0.46, 0);
  crown.translate(0, 3.65, 0);

  const visor = new THREE.BoxGeometry(1.15, 0.28, 0.24);
  visor.translate(0, 2.05, 1.22);

  const parts = [
    tintedPart(core, 0xffffff),
    tintedPart(armL, 0xc9b5ba),
    tintedPart(armR, 0xc9b5ba),
    tintedPart(hornL, 0x3b2830),
    tintedPart(hornR, 0x3b2830),
    tintedPart(crown, 0xfde047),
    tintedPart(visor, 0xfef08a),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function makeDynamicInstanced(geo, mat, capacity, useColor = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (useColor) {
    // Allocate instanceColor buffer upfront so shaders compile once
    mesh.setColorAt(0, new THREE.Color(0xffffff));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  return mesh;
}

function buildGunGeometries() {
  const merge = (parts) => {
    const m = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return m;
  };

  // M416: sleek tactical assault rifle
  const m4Body = new THREE.BoxGeometry(0.16, 0.19, 0.62);
  m4Body.translate(0, 0, 0.18);
  const m4Barrel = new THREE.CylinderGeometry(0.036, 0.04, 0.56, 5);
  m4Barrel.rotateX(Math.PI / 2);
  m4Barrel.translate(0, 0.02, 0.72);
  const m4Handguard = new THREE.BoxGeometry(0.13, 0.13, 0.34);
  m4Handguard.translate(0, 0.02, 0.52);
  const m4Stock = new THREE.BoxGeometry(0.12, 0.16, 0.28);
  m4Stock.translate(0, -0.02, -0.2);
  const m4Mag = new THREE.BoxGeometry(0.09, 0.24, 0.11);
  m4Mag.rotateX(0.24);
  m4Mag.translate(0, -0.18, 0.28);
  const m416 = merge([
    tintedPart(m4Body, 0x334155),
    tintedPart(m4Barrel, 0x1e293b),
    tintedPart(m4Handguard, 0x475569),
    tintedPart(m4Stock, 0x1e293b),
    tintedPart(m4Mag, 0x64748b),
  ]);

  // Vector: compact rapid-fire SMG with tall vertical mag & cyan accent
  const vBody = new THREE.BoxGeometry(0.18, 0.22, 0.44);
  vBody.translate(0, 0.02, 0.16);
  const vBarrel = new THREE.CylinderGeometry(0.04, 0.04, 0.28, 5);
  vBarrel.rotateX(Math.PI / 2);
  vBarrel.translate(0, 0.05, 0.48);
  const vMag = new THREE.BoxGeometry(0.1, 0.3, 0.12);
  vMag.rotateX(-0.18);
  vMag.translate(0, -0.18, 0.26);
  const vStripe = new THREE.BoxGeometry(0.19, 0.06, 0.36);
  vStripe.translate(0, 0.06, 0.16);
  const vector = merge([
    tintedPart(vBody, 0x1e293b),
    tintedPart(vBarrel, 0x0f172a),
    tintedPart(vMag, 0x475569),
    tintedPart(vStripe, 0x38bdf8),
  ]);

  // S12K: chunky shotgun with warm wood/orange pump grip
  const sBody = new THREE.BoxGeometry(0.19, 0.21, 0.64);
  sBody.translate(0, 0, 0.2);
  const sBarrel = new THREE.CylinderGeometry(0.062, 0.066, 0.44, 6);
  sBarrel.rotateX(Math.PI / 2);
  sBarrel.translate(0, 0.04, 0.68);
  const sPump = new THREE.BoxGeometry(0.17, 0.13, 0.34);
  sPump.translate(0, -0.04, 0.56);
  const sStock = new THREE.BoxGeometry(0.14, 0.18, 0.3);
  sStock.translate(0, -0.04, -0.22);
  const s12k = merge([
    tintedPart(sBody, 0x334155),
    tintedPart(sBarrel, 0x1e293b),
    tintedPart(sPump, 0xd97706),
    tintedPart(sStock, 0x92400e),
  ]);

  // AKM: classic 7.62 rifle with warm wooden stock/handguard & curved banana mag
  const akBody = new THREE.BoxGeometry(0.16, 0.19, 0.56);
  akBody.translate(0, 0, 0.16);
  const akWood = new THREE.BoxGeometry(0.15, 0.15, 0.34);
  akWood.translate(0, 0.01, 0.52);
  const akBarrel = new THREE.CylinderGeometry(0.038, 0.042, 0.5, 5);
  akBarrel.rotateX(Math.PI / 2);
  akBarrel.translate(0, 0.03, 0.8);
  const akStock = new THREE.BoxGeometry(0.13, 0.18, 0.32);
  akStock.rotateX(0.12);
  akStock.translate(0, -0.05, -0.24);
  const akMag = new THREE.BoxGeometry(0.1, 0.32, 0.12);
  akMag.rotateX(0.42);
  akMag.translate(0, -0.22, 0.34);
  const akm = merge([
    tintedPart(akBody, 0x1e293b),
    tintedPart(akWood, 0xb45309),
    tintedPart(akBarrel, 0x0f172a),
    tintedPart(akStock, 0x92400e),
    tintedPart(akMag, 0x78350f),
  ]);

  // UMP45: sleek tactical SMG with light grey upper, suppressor barrel & straight vertical mag
  const uBody = new THREE.BoxGeometry(0.17, 0.21, 0.5);
  uBody.translate(0, 0.01, 0.18);
  const uTop = new THREE.BoxGeometry(0.18, 0.08, 0.48);
  uTop.translate(0, 0.11, 0.18);
  const uSupp = new THREE.CylinderGeometry(0.055, 0.055, 0.38, 6);
  uSupp.rotateX(Math.PI / 2);
  uSupp.translate(0, 0.03, 0.6);
  const uMag = new THREE.BoxGeometry(0.09, 0.28, 0.1);
  uMag.translate(0, -0.19, 0.24);
  const uStock = new THREE.BoxGeometry(0.11, 0.14, 0.24);
  uStock.translate(0, 0.0, -0.16);
  const ump45 = merge([
    tintedPart(uBody, 0x334155),
    tintedPart(uTop, 0xcbd5e1),
    tintedPart(uSupp, 0x0f172a),
    tintedPart(uMag, 0x1e293b),
    tintedPart(uStock, 0x475569),
  ]);

  // DP-28: iconic light machine gun with wide round top pan magazine ("súng đĩa")!
  const dBody = new THREE.BoxGeometry(0.18, 0.18, 0.72);
  dBody.translate(0, 0, 0.22);
  const dPan = new THREE.CylinderGeometry(0.28, 0.28, 0.09, 10);
  dPan.translate(0, 0.14, 0.26);
  const dBarrel = new THREE.CylinderGeometry(0.044, 0.05, 0.68, 6);
  dBarrel.rotateX(Math.PI / 2);
  dBarrel.translate(0, 0.02, 0.88);
  const dStock = new THREE.BoxGeometry(0.14, 0.18, 0.34);
  dStock.translate(0, -0.04, -0.24);
  const dp28 = merge([
    tintedPart(dBody, 0x334155),
    tintedPart(dPan, 0xf59e0b),
    tintedPart(dBarrel, 0x1e293b),
    tintedPart(dStock, 0x92400e),
  ]);

  return {
    geos: { m416, akm, vector, ump45, s12k, dp28 },
    muzzleZ: { m416: 1.04, akm: 1.08, vector: 0.66, ump45: 0.82, s12k: 0.94, dp28: 1.24 },
  };
}

/**
 * Builds an expressive, articulated low-poly PUBG survivor character:
 * - Rounded head with big sparkling eyes, blinking, rosy cheeks, hair tufts & orange headband
 * - Swinging legs & boots, jacket torso, tactical backpack & upgradeable chest vest
 * - Two arms & hands gripping a swappable 3D gun (M416 / Vector / S12K / AWM) with scope, recoil & muzzle flash
 * Kept ultra-light via mergeGeometries (~7 tiny draw calls total).
 */
export function buildPlayerMesh() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const sharedMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  });

  // 1. Torso + orange scarf + tactical PUBG backpack (1 merged mesh)
  const chest = new THREE.BoxGeometry(0.62, 0.58, 0.38);
  chest.translate(0, 0.72, 0);
  const belt = new THREE.BoxGeometry(0.64, 0.1, 0.4);
  belt.translate(0, 0.46, 0);
  const scarf = new THREE.BoxGeometry(0.56, 0.14, 0.42);
  scarf.translate(0, 1.02, 0.01);
  const pack = new THREE.BoxGeometry(0.46, 0.48, 0.24);
  pack.translate(0, 0.74, -0.3);
  const bedroll = new THREE.CylinderGeometry(0.09, 0.09, 0.46, 6);
  bedroll.rotateZ(Math.PI / 2);
  bedroll.translate(0, 1.02, -0.3);
  // Crisp white-cyan shoulder pads so hero silhouette reads instantly from top-down even inside 100+ mobs
  const padL = new THREE.BoxGeometry(0.2, 0.11, 0.34);
  padL.translate(-0.36, 1.02, 0);
  const padR = new THREE.BoxGeometry(0.2, 0.11, 0.34);
  padR.translate(0.36, 1.02, 0);
  const torsoParts = [
    tintedPart(chest, PALETTE.playerBody),
    tintedPart(belt, 0x1e293b),
    tintedPart(scarf, PALETTE.playerCloak),
    tintedPart(pack, 0xa16207),
    tintedPart(bedroll, 0xf8fafc),
    tintedPart(padL, 0xe0f2fe),
    tintedPart(padR, 0xe0f2fe),
  ];
  const torsoMesh = new THREE.Mesh(mergeGeometries(torsoParts, false), sharedMat);
  torsoParts.forEach((p) => p.dispose());
  bodyPivot.add(torsoMesh);

  // Upgradeable tactical chest vest plate (shown once player loots Vest Lv.1+)
  const vestMat = new THREE.MeshLambertMaterial({ color: 0x22c55e, flatShading: true });
  const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.43), vestMat);
  vestMesh.position.set(0, 0.72, 0.01);
  vestMesh.visible = false;
  bodyPivot.add(vestMesh);

  // 2. Expressive Head (rounded face + ears + hair tufts + tactical headband/goggles)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.38, 0.02);
  bodyPivot.add(headPivot);

  const cranium = new THREE.IcosahedronGeometry(0.42, 1);
  cranium.scale(1.04, 0.96, 0.98);
  const earL = new THREE.BoxGeometry(0.11, 0.14, 0.1);
  earL.translate(-0.43, -0.02, 0);
  const earR = new THREE.BoxGeometry(0.11, 0.14, 0.1);
  earR.translate(0.43, -0.02, 0);
  // Stylized brown hair cap + lively spiky front tuft (leaves face fully visible from above!)
  const hairTop = new THREE.IcosahedronGeometry(0.43, 1);
  hairTop.scale(1.06, 0.56, 1.02);
  hairTop.translate(0, 0.24, -0.04);
  const hairTuft = new THREE.ConeGeometry(0.16, 0.28, 4);
  hairTuft.rotateX(0.45);
  hairTuft.rotateZ(-0.2);
  hairTuft.translate(0.06, 0.44, 0.24);
  const hairTuft2 = new THREE.ConeGeometry(0.12, 0.22, 4);
  hairTuft2.rotateX(0.5);
  hairTuft2.rotateZ(0.28);
  hairTuft2.translate(-0.14, 0.42, 0.22);
  // Bright orange headband + tactical goggles resting on forehead
  const band = new THREE.CylinderGeometry(0.44, 0.44, 0.1, 10);
  band.translate(0, 0.16, 0);
  const goggleL = new THREE.CylinderGeometry(0.1, 0.1, 0.09, 6);
  goggleL.rotateX(Math.PI / 2);
  goggleL.translate(-0.15, 0.2, 0.4);
  const goggleR = new THREE.CylinderGeometry(0.1, 0.1, 0.09, 6);
  goggleR.rotateX(Math.PI / 2);
  goggleR.translate(0.15, 0.2, 0.4);
  // Subtle rosy cheeks
  const blushL = new THREE.BoxGeometry(0.11, 0.055, 0.04);
  blushL.translate(-0.24, -0.08, 0.37);
  const blushR = new THREE.BoxGeometry(0.11, 0.055, 0.04);
  blushR.translate(0.24, -0.08, 0.37);

  const headParts = [
    tintedPart(cranium, PALETTE.playerSkin),
    tintedPart(earL, PALETTE.playerSkin),
    tintedPart(earR, PALETTE.playerSkin),
    tintedPart(hairTop, 0x3b2314),
    tintedPart(hairTuft, 0x4a2c1a),
    tintedPart(hairTuft2, 0x4a2c1a),
    tintedPart(band, PALETTE.playerCloak),
    tintedPart(goggleL, 0x38bdf8),
    tintedPart(goggleR, 0x38bdf8),
    tintedPart(blushL, 0xfda4af),
    tintedPart(blushR, 0xfda4af),
  ];
  const headMesh = new THREE.Mesh(mergeGeometries(headParts, false), sharedMat);
  headParts.forEach((p) => p.dispose());
  headPivot.add(headMesh);

  // Separate eyes group so the character blinks naturally!
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.01, 0.38);
  const eyeL = new THREE.BoxGeometry(0.11, 0.14, 0.06);
  eyeL.translate(-0.15, 0, 0);
  const eyeR = new THREE.BoxGeometry(0.11, 0.14, 0.06);
  eyeR.translate(0.15, 0, 0);
  const shineL = new THREE.BoxGeometry(0.042, 0.042, 0.04);
  shineL.translate(-0.17, 0.038, 0.025);
  const shineR = new THREE.BoxGeometry(0.042, 0.042, 0.04);
  shineR.translate(0.13, 0.038, 0.025);
  const eyeParts = [
    tintedPart(eyeL, 0x0f172a),
    tintedPart(eyeR, 0x0f172a),
    tintedPart(shineL, 0xffffff),
    tintedPart(shineR, 0xffffff),
  ];
  const eyesMesh = new THREE.Mesh(mergeGeometries(eyeParts, false), sharedMat);
  eyeParts.forEach((p) => p.dispose());
  eyesGroup.add(eyesMesh);
  headPivot.add(eyesGroup);

  // 3. Articulated Legs & Boots (pivoted at hip y = 0.42)
  const makeLeg = () => {
    const pant = new THREE.BoxGeometry(0.22, 0.28, 0.22);
    pant.translate(0, -0.14, 0);
    const boot = new THREE.BoxGeometry(0.24, 0.15, 0.29);
    boot.translate(0, -0.34, 0.04);
    const parts = [tintedPart(pant, 0x1e293b), tintedPart(boot, 0x78350f)];
    const m = new THREE.Mesh(mergeGeometries(parts, false), sharedMat);
    parts.forEach((p) => p.dispose());
    return m;
  };
  const legL = makeLeg();
  legL.position.set(-0.17, 0.42, 0);
  const legR = makeLeg();
  legR.position.set(0.17, 0.42, 0);
  root.add(legL, legR);

  // 4. Articulated Arms & Hands (pivoted at shoulders y = 0.94)
  const makeArm = () => {
    const sleeve = new THREE.BoxGeometry(0.18, 0.34, 0.18);
    sleeve.translate(0, -0.17, 0);
    const hand = new THREE.BoxGeometry(0.17, 0.15, 0.17);
    hand.translate(0, -0.38, 0);
    const parts = [tintedPart(sleeve, PALETTE.playerBody), tintedPart(hand, PALETTE.playerSkin)];
    const m = new THREE.Mesh(mergeGeometries(parts, false), sharedMat);
    parts.forEach((p) => p.dispose());
    return m;
  };
  const armL = makeArm();
  armL.position.set(-0.37, 0.94, 0.04);
  // Left arm reaches forward & inward to grip the gun's handguard
  armL.rotation.set(-1.18, 0.0, 0.62);
  const armR = makeArm();
  armR.position.set(0.4, 0.94, 0.02);
  // Right arm reaches forward holding the trigger grip
  armR.rotation.set(-1.32, 0.0, -0.14);
  bodyPivot.add(armL, armR);

  // 5. Held 3D Gun (swaps geometry for M416 / Vector / S12K / AWM) + Scope + Muzzle Flash
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.28, 0.78, 0.36);
  bodyPivot.add(gunPivot);

  const gunModels = buildGunGeometries();
  const gunMesh = new THREE.Mesh(gunModels.geos.m416, sharedMat);
  gunPivot.add(gunMesh);

  // Extra looted scope attachment (hidden until Scope 2x+ is equipped)
  const scopeMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, flatShading: true });
  const scopeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.24), scopeMat);
  scopeMesh.position.set(0, 0.15, 0.22);
  scopeMesh.visible = false;
  gunMesh.add(scopeMesh);

  // Bright muzzle flash starburst (visible for 0.045s per shot)
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const muzzleFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flashMat);
  muzzleFlash.position.set(0, 0.04, gunModels.muzzleZ.m416);
  muzzleFlash.visible = false;
  gunMesh.add(muzzleFlash);

  // 6. Hero Tactical Ground Locator Ring + Forward Arrow (1 draw call -> instant eye-lock inside dense crowds!)
  const hrRing = new THREE.RingGeometry(0.72, 0.88, 24);
  hrRing.rotateX(-Math.PI / 2);
  const hrArrow = new THREE.ConeGeometry(0.18, 0.32, 3);
  hrArrow.rotateX(Math.PI / 2);
  hrArrow.scale(1, 0.15, 1);
  hrArrow.translate(0, 0, 1.05);
  const hrParts = [tintedPart(hrRing, 0xffffff), tintedPart(hrArrow, 0xffffff)];
  const heroRingGeo = mergeGeometries(hrParts, false);
  hrParts.forEach((p) => p.dispose());
  const heroRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const heroRing = new THREE.Mesh(heroRingGeo, heroRingMat);
  heroRing.position.y = 0.07;
  heroRing.renderOrder = 3;
  root.add(heroRing);

  root.userData = {
    bodyPivot,
    headPivot,
    eyesGroup,
    legL,
    legR,
    armL,
    armR,
    gunPivot,
    gunMesh,
    gunModels,
    scopeMesh,
    scopeMat,
    vestMesh,
    vestMat,
    muzzleFlash,
    heroRing,
    heroRingMat,
    sharedMat,
    currentGunId: 'm416',
    currentVestTier: -1,
    currentScopeTier: -1,
    dispose() {
      torsoMesh.geometry.dispose();
      headMesh.geometry.dispose();
      eyesMesh.geometry.dispose();
      legL.geometry.dispose();
      legR.geometry.dispose();
      armL.geometry.dispose();
      armR.geometry.dispose();
      vestMesh.geometry.dispose();
      scopeMesh.geometry.dispose();
      muzzleFlash.geometry.dispose();
      heroRingGeo.dispose();
      Object.values(gunModels.geos).forEach((g) => g.dispose());
      sharedMat.dispose();
      vestMat.dispose();
      scopeMat.dispose();
      flashMat.dispose();
      heroRingMat.dispose();
    },
  };
  return root;
}

/**
 * Creates all dynamic InstancedMesh render pools.
 * Total GPU cost: ~12 draw calls for 1,500+ simultaneously moving objects.
 */
export function createRenderPools(scene, textures, gunModels) {
  // All enemy geometries are non-indexed with flat face normals already baked -> skip fragment dFdx/dFdy!
  const enemyMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  });

  const slimeGeo = buildSlimeGeometry();
  const batGeo = buildBatGeometry();
  const golemGeo = buildGolemGeometry();
  const bossGeo = buildBossGeometry();

  const enemies = [
    makeDynamicInstanced(slimeGeo, enemyMat, LIMITS.slime, true),
    makeDynamicInstanced(batGeo, enemyMat, LIMITS.bat, true),
    makeDynamicInstanced(golemGeo, enemyMat, LIMITS.golem, true),
    makeDynamicInstanced(bossGeo, enemyMat, LIMITS.boss, true),
  ];

  // Projectiles (bright elongated tracer rounds colored per gun via setColorAt)
  const bulletGeo = new THREE.OctahedronGeometry(0.22, 0);
  bulletGeo.scale(0.62, 0.62, 2.35);
  const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bullets = makeDynamicInstanced(bulletGeo, bulletMat, LIMITS.bullets, true);

  // Orbiting crystals (bright faceted cyan-white shield shards) + subtle ground orbit ring
  const orbGeo = new THREE.OctahedronGeometry(0.44, 0);
  orbGeo.scale(0.85, 1.35, 0.85);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const orbs = makeDynamicInstanced(orbGeo, orbMat, LIMITS.orbs, false);
  const orbitRingGeo = new THREE.RingGeometry(0.96, 1.0, 48);
  orbitRingGeo.rotateX(-Math.PI / 2);
  const orbitRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
  orbitRing.position.y = 0.08;
  orbitRing.renderOrder = 2;
  orbitRing.visible = false;

  // XP Gems: crisp compact faceted diamond + thin tilted halo (cleaner in late-game crowds!)
  const gemCore = new THREE.OctahedronGeometry(0.24, 0);
  gemCore.scale(0.82, 1.48, 0.82);
  const gemHalo = new THREE.TorusGeometry(0.3, 0.036, 4, 8);
  gemHalo.rotateX(Math.PI / 2 + 0.34);
  const gemParts = [tintedPart(gemCore, 0xffffff), tintedPart(gemHalo, 0xcceeff)];
  const gemGeo = mergeGeometries(gemParts, false);
  for (const part of gemParts) part.dispose();
  const gemMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
  });
  const gems = makeDynamicInstanced(gemGeo, gemMat, LIMITS.gems, true);

  // Healing Cross Pickups: crisp glowing emerald-green "+" with white center -> NEVER confused with red enemy projectiles!
  const hcA = new THREE.BoxGeometry(0.56, 0.2, 0.2);
  const hcB = new THREE.BoxGeometry(0.2, 0.56, 0.2);
  const hcCore = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const hcParts = [tintedPart(hcA, 0x22c55e), tintedPart(hcB, 0x22c55e), tintedPart(hcCore, 0xf0fdf4)];
  const heartGeo = mergeGeometries(hcParts, false);
  hcParts.forEach((p) => p.dispose());
  const heartMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  const hearts = makeDynamicInstanced(heartGeo, heartMat, LIMITS.hearts, false);

  // Hit / death / dash particles
  const particleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particles = makeDynamicInstanced(particleGeo, particleMat, LIMITS.particles, true);

  // Lightning strike columns
  const boltGeo = new THREE.CylinderGeometry(0.18, 0.36, 18, 5, 1, true);
  boltGeo.translate(0, 9, 0);
  const boltMat = new THREE.MeshBasicMaterial({
    color: PALETTE.bolt,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bolts = makeDynamicInstanced(boltGeo, boltMat, LIMITS.bolts, false);
  bolts.renderOrder = 4;

  // Dynamic blob shadows (player + all active enemies)
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.shadow,
    transparent: true,
    depthWrite: false,
  });
  const shadows = makeDynamicInstanced(shadowGeo, shadowMat, LIMITS.dynamicShadows, false);
  shadows.renderOrder = 2;

  // Shockwave nova rings (tiny separate pool of 4 so each has smooth independent opacity fade)
  const novaGeo = new THREE.PlaneGeometry(2, 2);
  novaGeo.rotateX(-Math.PI / 2);
  const novas = [];
  for (let i = 0; i < LIMITS.novas; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: textures.ring,
      color: PALETTE.nova,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(novaGeo, mat);
    m.visible = false;
    m.position.y = 0.12;
    m.renderOrder = 3;
    scene.add(m);
    novas.push(m);
  }

  // Ground loot: REAL 3D spinning guns (reusing player's 4 gun geometries!) + distinct 3D pickups
  const lootGunMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: 0x2a2a2a,
  });
  const lootGuns = {
    m416: makeDynamicInstanced(gunModels.geos.m416, lootGunMat, 24, false),
    akm: makeDynamicInstanced(gunModels.geos.akm, lootGunMat, 24, false),
    vector: makeDynamicInstanced(gunModels.geos.vector, lootGunMat, 24, false),
    ump45: makeDynamicInstanced(gunModels.geos.ump45, lootGunMat, 24, false),
    s12k: makeDynamicInstanced(gunModels.geos.s12k, lootGunMat, 24, false),
    dp28: makeDynamicInstanced(gunModels.geos.dp28, lootGunMat, 24, false),
  };

  // Distinct 3D Medkit (white box + red cross on top & front/back)
  const mkBase = new THREE.BoxGeometry(0.76, 0.44, 0.62);
  const mkCrossA = new THREE.BoxGeometry(0.42, 0.48, 0.14);
  const mkCrossB = new THREE.BoxGeometry(0.14, 0.48, 0.42);
  const mkParts = [tintedPart(mkBase, 0xf8fafc), tintedPart(mkCrossA, 0xef4444), tintedPart(mkCrossB, 0xef4444)];
  const medkitGeo = mergeGeometries(mkParts, false);
  mkParts.forEach((p) => p.dispose());
  const lootMedkits = makeDynamicInstanced(medkitGeo, lootGunMat, 28, false);

  // Distinct 3D Tactical Vest (torso armor plate silhouette tinted by rarity)
  const vPlate = new THREE.BoxGeometry(0.68, 0.64, 0.34);
  const vStrapL = new THREE.BoxGeometry(0.18, 0.22, 0.36);
  vStrapL.translate(-0.22, 0.38, 0);
  const vStrapR = new THREE.BoxGeometry(0.18, 0.22, 0.36);
  vStrapR.translate(0.22, 0.38, 0);
  const vPouch = new THREE.BoxGeometry(0.44, 0.22, 0.42);
  vPouch.translate(0, -0.1, 0);
  const vestParts = [
    tintedPart(vPlate, 0xffffff),
    tintedPart(vStrapL, 0x334155),
    tintedPart(vStrapR, 0x334155),
    tintedPart(vPouch, 0xcbd5e1),
  ];
  const vestLootGeo = mergeGeometries(vestParts, false);
  vestParts.forEach((p) => p.dispose());
  const lootVests = makeDynamicInstanced(vestLootGeo, lootGunMat, 28, true);

  // Distinct 3D Scope (rifle optic tube + bright cyan lens tinted by rarity)
  const scTube = new THREE.CylinderGeometry(0.14, 0.14, 0.68, 8);
  scTube.rotateX(Math.PI / 2);
  const scBell = new THREE.CylinderGeometry(0.2, 0.14, 0.22, 8);
  scBell.rotateX(Math.PI / 2);
  scBell.translate(0, 0, 0.38);
  const scLens = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 8);
  scLens.rotateX(Math.PI / 2);
  scLens.translate(0, 0, 0.48);
  const scParts = [tintedPart(scTube, 0xffffff), tintedPart(scBell, 0x1e293b), tintedPart(scLens, 0x67e8f9)];
  const scopeLootGeo = mergeGeometries(scParts, false);
  scParts.forEach((p) => p.dispose());
  const lootScopes = makeDynamicInstanced(scopeLootGeo, lootGunMat, 28, true);

  // Gun Attachment Module (Tactical Supply Pod with crisp bright white straps & core -> never resembles a mob!)
  const attBody = new THREE.BoxGeometry(0.46, 0.34, 0.34);
  const attBandL = new THREE.BoxGeometry(0.08, 0.38, 0.38);
  attBandL.translate(-0.14, 0, 0);
  const attBandR = new THREE.BoxGeometry(0.08, 0.38, 0.38);
  attBandR.translate(0.14, 0, 0);
  const attTop = new THREE.BoxGeometry(0.22, 0.1, 0.22);
  attTop.translate(0, 0.2, 0);
  const attParts = [
    tintedPart(attBody, 0xffffff),
    tintedPart(attBandL, 0xf8fafc),
    tintedPart(attBandR, 0xf8fafc),
    tintedPart(attTop, 0xfef08a),
  ];
  const attLootGeo = mergeGeometries(attParts, false);
  attParts.forEach((p) => p.dispose());
  const lootAtts = makeDynamicInstanced(attLootGeo, lootGunMat, 56, true);

  // Crisp tactical diamond ground frame beneath loot items (4-sided geometric frame -> zero visual overlap with round mob shadows!)
  const lootRingGeo = new THREE.RingGeometry(0.68, 0.84, 4);
  lootRingGeo.rotateX(-Math.PI / 2);
  const lootRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const lootRings = makeDynamicInstanced(lootRingGeo, lootRingMat, LIMITS.loot, true);
  lootRings.renderOrder = 2;

  // Slim vertical glowing loot beams (1 InstancedMesh, tinted by rarity; slimmer to keep screen clean in late waves)
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.24, 4.4, 6, 1, true);
  beamGeo.translate(0, 2.2, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lootBeams = makeDynamicInstanced(beamGeo, beamMat, LIMITS.loot, true);
  lootBeams.renderOrder = 3;

  // PUBG-style Airdrop Supply Crate (red box + blue tarp top + parachute + crimson smoke flare)
  const airdrops = [];
  const adBoxGeo = new THREE.BoxGeometry(1.7, 1.35, 1.7);
  adBoxGeo.translate(0, 0.68, 0);
  const adLidGeo = new THREE.BoxGeometry(1.82, 0.32, 1.82);
  adLidGeo.translate(0, 1.36, 0);
  const adChuteGeo = new THREE.SphereGeometry(2.1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  adChuteGeo.translate(0, 3.6, 0);
  const adSmokeGeo = new THREE.CylinderGeometry(0.35, 0.95, 22, 6, 1, true);
  adSmokeGeo.translate(0, 11, 0);
  const adRingGeo = new THREE.RingGeometry(1.4, 2.05, 24);
  adRingGeo.rotateX(-Math.PI / 2);

  const adRedMat = new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true });
  const adBlueMat = new THREE.MeshLambertMaterial({ color: 0x1d4ed8, flatShading: true });
  const adChuteMat = new THREE.MeshLambertMaterial({
    color: 0xf8fafc,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const adSmokeMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const adRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });

  for (let i = 0; i < 2; i++) {
    const root = new THREE.Group();
    const crate = new THREE.Group();
    crate.add(new THREE.Mesh(adBoxGeo, adRedMat));
    crate.add(new THREE.Mesh(adLidGeo, adBlueMat));
    const chute = new THREE.Mesh(adChuteGeo, adChuteMat);
    crate.add(chute);
    root.add(crate);

    const smoke = new THREE.Mesh(adSmokeGeo, adSmokeMat);
    smoke.visible = false;
    root.add(smoke);

    const ring = new THREE.Mesh(adRingGeo, adRingMat);
    ring.position.y = 0.06;
    root.add(ring);

    root.visible = false;
    scene.add(root);
    airdrops.push({ root, crate, chute, smoke, ring });
  }

  // Low-poly C-130 Cargo Plane (single merged draw call, visible only during airdrop flyover!)
  const fuselage = new THREE.BoxGeometry(1.75, 1.45, 7.6);
  const nose = new THREE.ConeGeometry(0.95, 2.0, 4);
  nose.rotateY(Math.PI / 4);
  nose.rotateX(Math.PI / 2);
  nose.translate(0, -0.05, 4.75);
  const mainWing = new THREE.BoxGeometry(10.8, 0.24, 2.1);
  mainWing.translate(0, 0.65, 0.35);
  const tailFin = new THREE.BoxGeometry(0.24, 2.35, 1.65);
  tailFin.translate(0, 1.75, -3.15);
  const tailWing = new THREE.BoxGeometry(4.2, 0.2, 1.15);
  tailWing.translate(0, 0.85, -3.25);
  const cockpit = new THREE.BoxGeometry(1.3, 0.45, 1.05);
  cockpit.translate(0, 0.38, 3.65);
  const stripe = new THREE.BoxGeometry(1.82, 0.28, 7.4);
  stripe.translate(0, -0.1, 0);

  const planeParts = [
    tintedPart(fuselage, 0xe2e8f0),
    tintedPart(nose, 0xcbd5e1),
    tintedPart(mainWing, 0x94a3b8),
    tintedPart(tailFin, 0xdc2626),
    tintedPart(tailWing, 0x94a3b8),
    tintedPart(cockpit, 0x0f172a),
    tintedPart(stripe, 0xdc2626),
  ];
  // 4 under-wing engine pods
  for (const ex of [-3.4, -1.85, 1.85, 3.4]) {
    const pod = new THREE.BoxGeometry(0.42, 0.42, 1.35);
    pod.translate(ex, 0.36, 0.85);
    planeParts.push(tintedPart(pod, 0x475569));
  }
  const planeGeo = mergeGeometries(planeParts, false);
  planeParts.forEach((p) => p.dispose());
  const planeMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
  });
  const planeMesh = new THREE.Mesh(planeGeo, planeMat);
  planeMesh.visible = false;
  planeMesh.frustumCulled = false;
  scene.add(planeMesh);

  // Soft ground shadow directly under the flying plane for awesome depth perception
  const planeShadowMat = new THREE.MeshBasicMaterial({
    map: textures.shadow,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const planeShadow = new THREE.Mesh(shadowGeo, planeShadowMat);
  planeShadow.scale.set(11, 1, 10);
  planeShadow.position.y = 0.11;
  planeShadow.renderOrder = 2;
  planeShadow.visible = false;
  scene.add(planeShadow);

  // League-of-Legends-style overhead bar (Level crest + segmented HP + XP bar in 1 single draw call!)
  // Redrawn on its tiny 256x64 CanvasTexture ONLY when level/hp/xp bucket changes.
  const ohCanvas = document.createElement('canvas');
  ohCanvas.width = 256;
  ohCanvas.height = 64;
  const ohCtx = ohCanvas.getContext('2d');
  const ohTex = new THREE.CanvasTexture(ohCanvas);
  ohTex.colorSpace = THREE.SRGBColorSpace;
  ohTex.minFilter = THREE.LinearFilter;
  const ohGeo = new THREE.PlaneGeometry(2.15, 0.54);
  const ohMat = new THREE.MeshBasicMaterial({
    map: ohTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const hpBarGroup = new THREE.Mesh(ohGeo, ohMat);
  hpBarGroup.renderOrder = 11;
  hpBarGroup.visible = false;
  scene.add(hpBarGroup);

  // Per-Boss overhead HP bars (tier label + HP text + segmented fill, redrawn only when bucket changes!)
  const bbGeo = new THREE.PlaneGeometry(3.4, 0.72);
  const fmtHp = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.max(0, Math.ceil(v))));
  const bossBars = Array.from({ length: LIMITS.boss }, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 54;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(bbGeo, mat);
    mesh.renderOrder = 10;
    mesh.visible = false;
    scene.add(mesh);
    let lastKey = '';
    let lastDrawAt = 0;
    return {
      mesh,
      tex,
      mat,
      update(label, hp, maxHp, cssColor, isLegend, isSuper, armored) {
        const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
        const bucket = Math.round(ratio * 48);
        const hpStr = `${fmtHp(hp)}/${fmtHp(maxHp)}`;
        const key = `${label}|${bucket}|${isLegend ? 1 : 0}|${isSuper ? 1 : 0}|${armored ? 1 : 0}`;
        if (key === lastKey) return;
        const now = performance.now();
        if (now - lastDrawAt < 110 && lastKey !== '' && bucket > 0) return;
        lastKey = key;
        lastDrawAt = now;
        ctx.clearRect(0, 0, 256, 54);
        // Dark pill backdrop
        ctx.fillStyle = isSuper ? 'rgba(30, 6, 18, 0.88)' : isLegend ? 'rgba(34, 20, 4, 0.88)' : 'rgba(15, 23, 42, 0.86)';
        ctx.fillRect(4, 3, 248, 46);
        // Outer border
        ctx.strokeStyle = armored ? '#38bdf8' : isLegend ? '#fbbf24' : isSuper ? '#ff0055' : cssColor;
        ctx.lineWidth = isLegend || isSuper || armored ? 3 : 2;
        ctx.strokeRect(5, 4, 246, 44);
        // Top text: boss tag (left) + numeric HP (right)
        ctx.font = '800 14px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isLegend ? '#fde047' : isSuper ? '#ff7aa8' : '#f8fafc';
        ctx.textAlign = 'left';
        ctx.fillText(label, 12, 9);
        ctx.textAlign = 'right';
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(hpStr, 244, 10);
        // HP track
        const bx = 12;
        const by = 29;
        const bw = 232;
        const bh = 13;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(bx, by, bw, bh);
        // HP fill
        const fw = Math.round(bw * ratio);
        if (fw > 0) {
          ctx.fillStyle = armored ? '#38bdf8' : isLegend ? '#f59e0b' : cssColor;
          ctx.fillRect(bx, by, fw, bh);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.fillRect(bx, by, fw, 4);
        }
        // Subtle segment ticks
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        for (let t = 1; t < 4; t++) {
          ctx.fillRect(bx + Math.round((bw * t) / 4), by, 1.5, bh);
        }
        tex.needsUpdate = true;
      },
    };
  });

  let lastOhKey = '';
  let lastOhAt = 0;
  let lastOhLevel = -1;
  const updateOverheadBar = (level, hp, maxHp, xpRatio) => {
    const hpClamped = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const hpBucket = Math.round(hpClamped * 44);
    const xpBucket = Math.round(Math.max(0, Math.min(1, xpRatio)) * 36);
    const key = `${level}|${hpBucket}|${xpBucket}`;
    if (key === lastOhKey) return;
    const now = performance.now();
    if (level === lastOhLevel && now - lastOhAt < 95 && hpBucket > 0) return;
    lastOhKey = key;
    lastOhLevel = level;
    lastOhAt = now;

    const ctx = ohCtx;
    ctx.clearRect(0, 0, 256, 64);

    // Outer dark metallic frame for HP + XP bars (right of level crest)
    const bx = 56;
    const by = 14;
    const bw = 190;
    const bh = 36;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.9)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

    // HP bar (top 20px inside frame)
    const hpX = bx + 4;
    const hpY = by + 4;
    const hpW = bw - 8;
    const hpH = 18;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(hpX, hpY, hpW, hpH);
    const hpColor = hpClamped > 0.55 ? '#22c55e' : hpClamped > 0.25 ? '#f59e0b' : '#ef4444';
    const fillW = Math.max(hpClamped > 0 ? 3 : 0, Math.round(hpW * hpClamped));
    ctx.fillStyle = hpColor;
    ctx.fillRect(hpX, hpY, fillW, hpH);
    // Subtle top gloss stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(hpX, hpY, fillW, 5);
    // LoL-style HP tick segments
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    for (let s = 1; s < 5; s++) {
      ctx.fillRect(hpX + Math.round((hpW * s) / 5), hpY, 2, hpH);
    }

    // XP bar (slim 7px bar right below HP)
    const xpY = hpY + hpH + 3;
    const xpH = 7;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hpX, xpY, hpW, xpH);
    const xpW = Math.round(hpW * Math.max(0, Math.min(1, xpRatio)));
    ctx.fillStyle = xpRatio >= 0.85 ? '#fde047' : '#38bdf8';
    ctx.fillRect(hpX, xpY, xpW, xpH);

    // Golden League-of-Legends Level crest badge on the left
    const lx = 32;
    const ly = 32;
    const lr = 24;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = xpRatio >= 0.85 ? '#fef08a' : '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(lx, ly, lr - 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = level >= 10 ? '900 22px system-ui, sans-serif' : '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(level), lx, ly + 1);

    ohTex.needsUpdate = true;
  };

  // League-of-Legends-style Level-Up Golden Pillar + 2 Ascending Halo Rings (0 draw calls when hidden)
  const levelUpGroup = new THREE.Group();
  const luOuterGeo = new THREE.CylinderGeometry(1.15, 1.65, 24, 12, 1, true);
  luOuterGeo.translate(0, 12, 0);
  const luOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const luOuter = new THREE.Mesh(luOuterGeo, luOuterMat);
  luOuter.renderOrder = 8;

  const luInnerGeo = new THREE.CylinderGeometry(0.32, 0.65, 24, 8, 1, true);
  luInnerGeo.translate(0, 12, 0);
  const luInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const luInner = new THREE.Mesh(luInnerGeo, luInnerMat);
  luInner.renderOrder = 9;

  const luRingGeo = new THREE.RingGeometry(0.95, 1.48, 24);
  luRingGeo.rotateX(-Math.PI / 2);
  const luRingMatA = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const luRingMatB = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const luRingA = new THREE.Mesh(luRingGeo, luRingMatA);
  const luRingB = new THREE.Mesh(luRingGeo, luRingMatB);
  luRingA.renderOrder = 9;
  luRingB.renderOrder = 9;

  levelUpGroup.add(luOuter, luInner, luRingA, luRingB);
  levelUpGroup.visible = false;
  scene.add(levelUpGroup);

  // Hostile Boss & Elite Projectiles: unified single bullet-hell danger palette (neon magenta-crimson + black fins + pure white core)
  const eTip = new THREE.ConeGeometry(0.34, 1.12, 4);
  eTip.rotateX(Math.PI / 2);
  eTip.translate(0, 0, 0.22);
  const eTail = new THREE.ConeGeometry(0.28, 0.56, 4);
  eTail.rotateX(-Math.PI / 2);
  eTail.translate(0, 0, -0.58);
  const eFin = new THREE.BoxGeometry(0.76, 0.1, 0.34);
  eFin.translate(0, 0, -0.22);
  const eCore = new THREE.OctahedronGeometry(0.28, 0);
  eCore.translate(0, 0.06, 0.05);
  const eOrbParts = [
    tintedPart(eTip, 0xff006e),
    tintedPart(eTail, 0x16040b),
    tintedPart(eFin, 0x16040b),
    tintedPart(eCore, 0xffffff),
  ];
  const eOrbGeo = mergeGeometries(eOrbParts, false);
  eOrbParts.forEach((p) => p.dispose());
  const eOrbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
  const enemyOrbs = makeDynamicInstanced(eOrbGeo, eOrbMat, LIMITS.enemyOrbs, false);
  enemyOrbs.renderOrder = 5;

  // Boss ground danger telegraph rings: sharp outer border + bold interior "×" hazard crosshair (instant "DODGE THIS!" readability!)
  const mRing = new THREE.RingGeometry(0.88, 1.0, 28);
  mRing.rotateX(-Math.PI / 2);
  const mCrossA = new THREE.PlaneGeometry(0.54, 0.075);
  mCrossA.rotateX(-Math.PI / 2);
  mCrossA.rotateY(Math.PI / 4);
  const mCrossB = new THREE.PlaneGeometry(0.54, 0.075);
  mCrossB.rotateX(-Math.PI / 2);
  mCrossB.rotateY(-Math.PI / 4);
  const mOuterParts = [tintedPart(mRing, 0xffffff), tintedPart(mCrossA, 0xffffff), tintedPart(mCrossB, 0xffffff)];
  const mOuterGeo = mergeGeometries(mOuterParts, false);
  mOuterParts.forEach((p) => p.dispose());
  const mOuterMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const meteorOuters = makeDynamicInstanced(mOuterGeo, mOuterMat, LIMITS.meteors, true);
  meteorOuters.renderOrder = 3;

  const mInnerGeo = new THREE.CircleGeometry(0.92, 24);
  mInnerGeo.rotateX(-Math.PI / 2);
  const mInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const meteorInners = makeDynamicInstanced(mInnerGeo, mInnerMat, LIMITS.meteors, true);
  meteorInners.renderOrder = 2;

  // Water footstep & splash ripples (1 InstancedMesh, 0 draw calls when off water!)
  const waterRippleGeo = new THREE.PlaneGeometry(2, 2);
  waterRippleGeo.rotateX(-Math.PI / 2);
  const waterRippleMat = new THREE.MeshBasicMaterial({
    map: textures.ring,
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const waterRipples = makeDynamicInstanced(waterRippleGeo, waterRippleMat, 64, true);
  waterRipples.renderOrder = 2;

  // Tactical Companion Drone (single merged low-poly mesh, unlocks Lv.5+ or Engineer class!)
  const drCore = new THREE.OctahedronGeometry(0.32, 0);
  const drRingL = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 6);
  drRingL.translate(-0.42, 0.08, 0);
  const drRingR = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 6);
  drRingR.translate(0.42, 0.08, 0);
  const drEye = new THREE.BoxGeometry(0.26, 0.14, 0.14);
  drEye.translate(0, 0, 0.26);
  const drParts = [
    tintedPart(drCore, 0x0f172a),
    tintedPart(drRingL, 0x38bdf8),
    tintedPart(drRingR, 0x38bdf8),
    tintedPart(drEye, 0xfde047),
  ];
  const droneGeo = mergeGeometries(drParts, false);
  drParts.forEach((p) => p.dispose());
  const droneMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const droneMesh = new THREE.Mesh(droneGeo, droneMat);
  droneMesh.visible = false;
  scene.add(droneMesh);

  // Tactical Frag Grenade (single merged mesh, visible while flying & bouncing!)
  const grBody = new THREE.DodecahedronGeometry(0.28, 0);
  const grPin = new THREE.CylinderGeometry(0.1, 0.12, 0.18, 6);
  grPin.translate(0, 0.28, 0);
  const grParts = [tintedPart(grBody, 0x4d7c0f), tintedPart(grPin, 0xf97316)];
  const grenadeGeo = mergeGeometries(grParts, false);
  grParts.forEach((p) => p.dispose());
  const grenadeMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: 0x7c2d12,
    flatShading: true,
  });
  const grenadeMesh = new THREE.Mesh(grenadeGeo, grenadeMat);
  grenadeMesh.scale.setScalar(1.35);
  grenadeMesh.visible = false;
  scene.add(grenadeMesh);

  // Crisp orange target blast ring showing exact grenade landing & explosion zone!
  const grRingGeo = new THREE.RingGeometry(5.9, 6.4, 36);
  grRingGeo.rotateX(-Math.PI / 2);
  const grRingMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const grenadeRing = new THREE.Mesh(grRingGeo, grRingMat);
  grenadeRing.position.y = 0.09;
  grenadeRing.visible = false;
  scene.add(grenadeRing);

  // Ancient Shrine Map Event (glowing crystal pedestal + 4m capture ring + progress fill)
  const shrineGroup = new THREE.Group();
  const shPed = new THREE.CylinderGeometry(0.65, 0.92, 0.95, 6);
  shPed.translate(0, 0.48, 0);
  const shCrys = new THREE.OctahedronGeometry(0.62, 0);
  shCrys.scale(0.8, 1.65, 0.8);
  shCrys.translate(0, 1.95, 0);
  const shParts = [tintedPart(shPed, 0x334155), tintedPart(shCrys, 0x38bdf8)];
  const shrineGeo = mergeGeometries(shParts, false);
  shParts.forEach((p) => p.dispose());
  const shrineMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: 0x0c4a6e,
    flatShading: true,
  });
  const shrineBody = new THREE.Mesh(shrineGeo, shrineMat);
  const shOuterGeo = new THREE.RingGeometry(3.75, 4.05, 36);
  shOuterGeo.rotateX(-Math.PI / 2);
  const shOuterMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const shOuter = new THREE.Mesh(shOuterGeo, shOuterMat);
  shOuter.position.y = 0.08;
  const shFillGeo = new THREE.CircleGeometry(3.85, 32);
  shFillGeo.rotateX(-Math.PI / 2);
  const shFillMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shFill = new THREE.Mesh(shFillGeo, shFillMat);
  shFill.position.y = 0.06;
  shFill.scale.set(0.01, 1, 0.01);
  shrineGroup.add(shrineBody, shOuter, shFill);
  shrineGroup.visible = false;
  scene.add(shrineGroup);

  // PUBG-style Temporary Shrinking Blue Zone Wall (glowing electric cylinder, 1 draw call only when active!)
  const bzGeo = new THREE.CylinderGeometry(1, 1, 8.5, 48, 1, true);
  bzGeo.translate(0, 4.25, 0);
  const bzMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blueZoneMesh = new THREE.Mesh(bzGeo, bzMat);
  blueZoneMesh.visible = false;
  scene.add(blueZoneMesh);

  scene.add(
    ...enemies,
    bullets,
    orbs,
    orbitRing,
    gems,
    hearts,
    particles,
    bolts,
    shadows,
    ...Object.values(lootGuns),
    lootMedkits,
    lootVests,
    lootScopes,
    lootAtts,
    lootRings,
    lootBeams,
    enemyOrbs,
    meteorOuters,
    meteorInners,
    waterRipples
  );

  return {
    enemies,
    bullets,
    orbs,
    orbitRing,
    gems,
    hearts,
    particles,
    bolts,
    shadows,
    novas,
    lootGuns,
    lootMedkits,
    lootVests,
    lootScopes,
    lootAtts,
    lootRings,
    lootBeams,
    airdrops,
    planeMesh,
    planeShadow,
    hpBarGroup,
    updateOverheadBar,
    bossBars,
    levelUpFx: { group: levelUpGroup, outer: luOuter, inner: luInner, ringA: luRingA, ringB: luRingB },
    enemyOrbs,
    meteorOuters,
    meteorInners,
    waterRipples,
    droneMesh,
    grenadeMesh,
    grenadeRing,
    shrineFx: { group: shrineGroup, body: shrineBody, outer: shOuter, fill: shFill },
    blueZoneMesh,
    dispose() {
      enemyMat.dispose();
      slimeGeo.dispose();
      batGeo.dispose();
      golemGeo.dispose();
      bossGeo.dispose();
      bulletGeo.dispose();
      bulletMat.dispose();
      orbGeo.dispose();
      orbMat.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      gemGeo.dispose();
      gemMat.dispose();
      heartGeo.dispose();
      heartMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      boltGeo.dispose();
      boltMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      novaGeo.dispose();
      lootGunMat.dispose();
      medkitGeo.dispose();
      vestLootGeo.dispose();
      scopeLootGeo.dispose();
      attLootGeo.dispose();
      lootRingGeo.dispose();
      lootRingMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      adBoxGeo.dispose();
      adLidGeo.dispose();
      adChuteGeo.dispose();
      adSmokeGeo.dispose();
      adRingGeo.dispose();
      adRedMat.dispose();
      adBlueMat.dispose();
      adChuteMat.dispose();
      adSmokeMat.dispose();
      adRingMat.dispose();
      planeGeo.dispose();
      planeMat.dispose();
      planeShadowMat.dispose();
      ohTex.dispose();
      ohGeo.dispose();
      ohMat.dispose();
      bbGeo.dispose();
      for (const bb of bossBars) {
        bb.tex.dispose();
        bb.mat.dispose();
      }
      luOuterGeo.dispose();
      luOuterMat.dispose();
      luInnerGeo.dispose();
      luInnerMat.dispose();
      luRingGeo.dispose();
      luRingMatA.dispose();
      luRingMatB.dispose();
      eOrbGeo.dispose();
      eOrbMat.dispose();
      mOuterGeo.dispose();
      mOuterMat.dispose();
      waterRippleGeo.dispose();
      waterRippleMat.dispose();
      droneGeo.dispose();
      droneMat.dispose();
      grenadeGeo.dispose();
      grenadeMat.dispose();
      grRingGeo.dispose();
      grRingMat.dispose();
      shrineGeo.dispose();
      shrineMat.dispose();
      shOuterGeo.dispose();
      shOuterMat.dispose();
      shFillGeo.dispose();
      shFillMat.dispose();
      bzGeo.dispose();
      bzMat.dispose();
      mInnerGeo.dispose();
      mInnerMat.dispose();
      for (const n of novas) n.material.dispose();
    },
  };
}
