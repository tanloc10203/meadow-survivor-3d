import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(42);

  // Classic sunlit emerald meadow texture (exact original green look!)
  ctx.fillStyle = '#79c455';
  ctx.fillRect(0, 0, size, size);

  const patchColors = ['rgba(146, 214, 96, 0.28)', 'rgba(92, 166, 63, 0.24)', 'rgba(116, 194, 78, 0.22)'];
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 32;
    ctx.fillStyle = patchColors[i % patchColors.length];
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 4 + rand() * 6;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(164, 226, 112, 0.45)' : 'rgba(67, 138, 49, 0.35)';
    ctx.fillRect(x, y, 2, h);
    if (rand() > 0.72) {
      ctx.fillRect(x + 2, y + 1, 2, h - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function createBiomeGroundTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(42);

  // Neutral high-luminance terrain texture used only for non-Meadow Boss Biomes (Storm/Thunder/Magma/Golden/Eclipse)
  ctx.fillStyle = '#e4e7e2';
  ctx.fillRect(0, 0, size, size);

  const patchColors = ['rgba(255, 255, 255, 0.28)', 'rgba(166, 174, 168, 0.24)', 'rgba(220, 224, 218, 0.22)'];
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 32;
    ctx.fillStyle = patchColors[i % patchColors.length];
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 4 + rand() * 6;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(255, 255, 255, 0.44)' : 'rgba(130, 138, 132, 0.34)';
    ctx.fillRect(x, y, 2, h);
    if (rand() > 0.72) {
      ctx.fillRect(x + 2, y + 1, 2, h - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function createBlobShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half - 1);
  grad.addColorStop(0, 'rgba(18, 46, 26, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 46, 26, 0.28)');
  grad.addColorStop(1, 'rgba(18, 46, 26, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.45, half, half, half - 1);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.94, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSanctuaryDiscTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(218, 211, 184, 0.78)';
  ctx.beginPath();
  ctx.arc(c, c, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(138, 146, 132, 0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 64, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(138, 146, 132, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 64, c + Math.sin(a) * 64);
    ctx.lineTo(c + Math.cos(a) * 116, c + Math.sin(a) * 116);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(121, 186, 98, 0.25)';
  ctx.beginPath();
  ctx.arc(c, c, 28, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
