const MAX_ENEMIES = 540;
const MAX_COLLIDERS = 128;

export interface WasmSimKernel {
  ex: Float32Array;
  ez: Float32Array;
  evx: Float32Array;
  evz: Float32Array;
  erad: Float32Array;
  espd: Float32Array;
  eyaw: Float32Array;
  eflags: Uint8Array;
  stepEnemies: (count: number, dt: number, damp: number, px: number, pz: number, arenaRadius: number) => number;
}

interface RawWasmExports {
  memory: WebAssembly.Memory;
  ptr_ex: () => number;
  ptr_ez: () => number;
  ptr_evx: () => number;
  ptr_evz: () => number;
  ptr_erad: () => number;
  ptr_espd: () => number;
  ptr_eyaw: () => number;
  ptr_eflags: () => number;
  ptr_cx: () => number;
  ptr_cz: () => number;
  ptr_cr: () => number;
  build_collider_grid: (colCount: number) => void;
  step_enemies: (count: number, dt: number, damp: number, px: number, pz: number, arenaRadius: number) => number;
}

/**
 * Loads the compiled Rust -> WebAssembly enemy physics & spatial-separation kernel (`/sim.wasm`)
 * with zero-copy Float32Array views over linear memory. Gracefully returns null if unsupported.
 */
export async function loadWasmSim(colliders: Array<{ x: number; z: number; r: number }>): Promise<WasmSimKernel | null> {
  if (typeof WebAssembly === 'undefined') return null;
  try {
    let instance: WebAssembly.Instance;
    const url = './sim.wasm';
    if (typeof WebAssembly.instantiateStreaming === 'function') {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const result = await WebAssembly.instantiateStreaming(res, {});
        instance = result.instance;
      } catch {
        const res = await fetch(url);
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const result = await WebAssembly.instantiate(buf, {});
        instance = result.instance;
      }
    } else {
      const res = await fetch(url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const result = await WebAssembly.instantiate(buf, {});
      instance = result.instance;
    }

    const exp = instance.exports as unknown as RawWasmExports;
    const buf = exp.memory.buffer;

    // Upload static world colliders ONCE into Rust linear memory and build static obstacle grid
    const nc = Math.min(MAX_COLLIDERS, colliders.length);
    const cx = new Float32Array(buf, exp.ptr_cx(), MAX_COLLIDERS);
    const cz = new Float32Array(buf, exp.ptr_cz(), MAX_COLLIDERS);
    const cr = new Float32Array(buf, exp.ptr_cr(), MAX_COLLIDERS);
    for (let i = 0; i < nc; i++) {
      cx[i] = colliders[i].x;
      cz[i] = colliders[i].z;
      cr[i] = colliders[i].r;
    }
    exp.build_collider_grid(nc);

    return {
      ex: new Float32Array(buf, exp.ptr_ex(), MAX_ENEMIES),
      ez: new Float32Array(buf, exp.ptr_ez(), MAX_ENEMIES),
      evx: new Float32Array(buf, exp.ptr_evx(), MAX_ENEMIES),
      evz: new Float32Array(buf, exp.ptr_evz(), MAX_ENEMIES),
      erad: new Float32Array(buf, exp.ptr_erad(), MAX_ENEMIES),
      espd: new Float32Array(buf, exp.ptr_espd(), MAX_ENEMIES),
      eyaw: new Float32Array(buf, exp.ptr_eyaw(), MAX_ENEMIES),
      eflags: new Uint8Array(buf, exp.ptr_eflags(), MAX_ENEMIES),
      stepEnemies: exp.step_enemies,
    };
  } catch {
    return null;
  }
}
