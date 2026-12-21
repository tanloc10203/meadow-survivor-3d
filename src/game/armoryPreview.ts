import * as THREE from 'three';
import { ENEMY_KIND } from './config';
import { BOSS_TIERS, GUN_IDS } from './lootConfig';
import { buildPlayerMesh } from './pools';
import type { ArmoryPreviews } from '../types/game';

/**
 * Offscreen 3D WebGL thumbnail studio: lazily renders transparent PNG previews
 * for all 8 guns, 6 Boss tiers, and Guide illustrations using the active renderer.
 */
export function renderArmoryPreviews(engine: any): ArmoryPreviews {
  const r: THREE.WebGLRenderer = engine.renderer;
  const prevTarget = r.getRenderTarget();
  const prevClearColor = new THREE.Color();
  r.getClearColor(prevClearColor);
  const prevClearAlpha = r.getClearAlpha();
  const prevAutoClear = r.autoClear;
  r.autoClear = true;

  const srgbLut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    srgbLut[i] = Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.2) * 255));
  }

  const pScene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.55);
  const key = new THREE.DirectionalLight(0xfff7ed, 1.85);
  key.position.set(4, 6, 5);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
  rim.position.set(-4, 2, -3);
  pScene.add(hemi, key, rim);

  const capture = (
    mesh: THREE.Object3D,
    w: number,
    h: number,
    distMult = 1.95,
    rotX = 0.22,
    rotY = -0.78,
    rotZ = 0.1
  ): string => {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });
    const box = new THREE.Box3().setFromObject(mesh);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);

    const pivot = new THREE.Group();
    mesh.position.copy(center).negate();
    pivot.add(mesh);
    pivot.rotation.set(rotX, rotY, rotZ);
    pScene.add(pivot);

    const cam = new THREE.PerspectiveCamera(32, w / h, 0.1, 40);
    cam.position.set(0, maxDim * 0.14, maxDim * distMult);
    cam.lookAt(0, 0, 0);

    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(pScene, cam);

    const pixels = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(rt, 0, 0, w, h, pixels);
    pScene.remove(pivot);
    rt.dispose();

    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    const dst = img.data;
    for (let y = 0; y < h; y++) {
      const srcRow = (h - 1 - y) * w * 4;
      const dstRow = y * w * 4;
      for (let x = 0; x < w * 4; x += 4) {
        dst[dstRow + x] = srgbLut[pixels[srcRow + x]];
        dst[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
        dst[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
        dst[dstRow + x + 3] = pixels[srcRow + x + 3];
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  };

  const gunMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });
  const guns: Record<string, string> = {};
  for (const id of GUN_IDS) {
    const geo = engine.playerMesh.userData.gunModels.geos[id];
    const m = new THREE.Mesh(geo, gunMat);
    guns[id] = capture(m, 340, 180, 1.12, 0.14, Math.PI * 0.42, 0.12);
  }
  gunMat.dispose();

  const bossGeo = engine.pools.enemies[ENEMY_KIND.BOSS].geometry;
  const bosses = BOSS_TIERS.map((bt) => {
    const bm = new THREE.MeshLambertMaterial({ color: bt.color, vertexColors: true, flatShading: true });
    const m = new THREE.Mesh(bossGeo, bm);
    const url = capture(m, 260, 260, 2.05, 0.14, 0.42, 0);
    bm.dispose();
    return url;
  });

  const capVColor = (
    geo: THREE.BufferGeometry,
    tintHex: number,
    w: number,
    h: number,
    dist: number,
    rx: number,
    ry: number,
    rz = 0
  ): string => {
    const m = new THREE.MeshLambertMaterial({ color: tintHex, vertexColors: true, flatShading: true });
    const url = capture(new THREE.Mesh(geo, m), w, h, dist, rx, ry, rz);
    m.dispose();
    return url;
  };

  const tmpHero = buildPlayerMesh();
  tmpHero.userData.muzzleFlash.visible = false;
  if (tmpHero.userData.heroRing) tmpHero.userData.heroRing.visible = false;
  tmpHero.userData.headPivot.rotation.x = -0.1;
  const heroUrl = capture(tmpHero, 240, 260, 2.25, 0.16, 0.38, 0);
  tmpHero.userData.dispose();

  const gemMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, vertexColors: true });
  const gemUrl = capture(new THREE.Mesh(engine.pools.gems.geometry, gemMat), 180, 180, 2.05, 0.25, 0.45, 0.1);
  gemMat.dispose();

  const adGroup = new THREE.Group();
  const adRed = new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true });
  const adBlue = new THREE.MeshLambertMaterial({ color: 0x1d4ed8, flatShading: true });
  const adChute = new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true, side: THREE.DoubleSide });
  const adBoxG = new THREE.BoxGeometry(1.7, 1.35, 1.7);
  adBoxG.translate(0, 0.68, 0);
  const adLidG = new THREE.BoxGeometry(1.82, 0.32, 1.82);
  adLidG.translate(0, 1.36, 0);
  const adChuteG = new THREE.SphereGeometry(2.0, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
  adChuteG.translate(0, 3.0, 0);
  adGroup.add(new THREE.Mesh(adBoxG, adRed), new THREE.Mesh(adLidG, adBlue), new THREE.Mesh(adChuteG, adChute));
  const airdropUrl = capture(adGroup, 220, 240, 2.25, 0.18, 0.55, 0.08);
  adBoxG.dispose();
  adLidG.dispose();
  adChuteG.dispose();
  adRed.dispose();
  adBlue.dispose();
  adChute.dispose();

  const guide: Record<string, string> = {
    hero: heroUrl,
    gem: gemUrl,
    medkit: capVColor(engine.pools.lootMedkits.geometry, 0xffffff, 180, 180, 2.05, 0.36, 0.52, 0),
    vest: capVColor(engine.pools.lootVests.geometry, 0xa855f7, 180, 180, 2.15, 0.2, 0.42, 0),
    scope: capVColor(engine.pools.lootScopes.geometry, 0xf59e0b, 180, 180, 1.9, 0.26, 0.72, 0.1),
    att: capVColor(engine.pools.lootAtts.geometry, 0x3b82f6, 180, 180, 2.15, 0.24, 0.55, 0.18),
    slime: capVColor(engine.pools.enemies[ENEMY_KIND.SLIME].geometry, 0xffffff, 180, 180, 2.0, 0.24, 0.38, 0),
    bat: capVColor(engine.pools.enemies[ENEMY_KIND.BAT].geometry, 0xffffff, 180, 180, 2.0, 0.26, 0.42, 0.08),
    golem: capVColor(engine.pools.enemies[ENEMY_KIND.GOLEM].geometry, 0xffffff, 180, 180, 2.1, 0.18, 0.4, 0),
    airdrop: airdropUrl,
    plane: capVColor(engine.pools.planeMesh.geometry, 0xffffff, 260, 160, 1.55, 0.36, 0.65, -0.14),
  };

  r.setRenderTarget(prevTarget);
  r.setClearColor(prevClearColor, prevClearAlpha);
  r.autoClear = prevAutoClear;

  return { guns, bosses, guide };
}
