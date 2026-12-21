use core::ptr::addr_of_mut;

const MAX_ENEMIES: usize = 540;
const MAX_COLLIDERS: usize = 128;
const MAX_PARTICLES: usize = 360;
const GRID_DIM: usize = 48;
const GRID_CELLS: usize = GRID_DIM * GRID_DIM;
const CELL_SIZE: f32 = 3.6;
const INV_CELL: f32 = 1.0 / CELL_SIZE;
const HALF_EXTENT: f32 = 86.0;

// Enemy Structure-of-Arrays (shared directly with TypeScript via WebAssembly.Memory views)
static mut EX: [f32; MAX_ENEMIES] = [0.0; MAX_ENEMIES];
static mut EZ: [f32; MAX_ENEMIES] = [0.0; MAX_ENEMIES];
static mut EVX: [f32; MAX_ENEMIES] = [0.0; MAX_ENEMIES];
static mut EVZ: [f32; MAX_ENEMIES] = [0.0; MAX_ENEMIES];
static mut ERAD: [f32; MAX_ENEMIES] = [0.5; MAX_ENEMIES];
static mut ESPD: [f32; MAX_ENEMIES] = [2.5; MAX_ENEMIES];
static mut EYAW: [f32; MAX_ENEMIES] = [0.0; MAX_ENEMIES];
// Flags bitmask: bit0=active, bit1=isBat, bit2=kbActive
static mut EFLAGS: [u8; MAX_ENEMIES] = [0; MAX_ENEMIES];

// Static world colliders (uploaded once at startup)
static mut CX: [f32; MAX_COLLIDERS] = [0.0; MAX_COLLIDERS];
static mut CZ: [f32; MAX_COLLIDERS] = [0.0; MAX_COLLIDERS];
static mut CR: [f32; MAX_COLLIDERS] = [0.0; MAX_COLLIDERS];

// Zero-allocation Spatial Hash Grid for enemies + static colliders
static mut HEAD: [i32; GRID_CELLS] = [-1; GRID_CELLS];
static mut NEXT: [i32; MAX_ENEMIES] = [-1; MAX_ENEMIES];
static mut CHEAD: [i32; GRID_CELLS] = [-1; GRID_CELLS];
static mut CNEXT: [i32; MAX_COLLIDERS] = [-1; MAX_COLLIDERS];

// Particle SoA (updated & swap-compacted natively in Rust/WASM for <0.05ms VFX!)
static mut PTX: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTY: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTZ: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTVX: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTVY: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTVZ: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTLIFE: [f32; MAX_PARTICLES] = [0.0; MAX_PARTICLES];
static mut PTMAX: [f32; MAX_PARTICLES] = [1.0; MAX_PARTICLES];
static mut PTSIZE: [f32; MAX_PARTICLES] = [1.0; MAX_PARTICLES];
static mut PTCOL: [u32; MAX_PARTICLES] = [0xffffff; MAX_PARTICLES];

#[no_mangle]
pub extern "C" fn ptr_ptx() -> *mut f32 { addr_of_mut!(PTX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_pty() -> *mut f32 { addr_of_mut!(PTY) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptz() -> *mut f32 { addr_of_mut!(PTZ) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptvx() -> *mut f32 { addr_of_mut!(PTVX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptvy() -> *mut f32 { addr_of_mut!(PTVY) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptvz() -> *mut f32 { addr_of_mut!(PTVZ) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptlife() -> *mut f32 { addr_of_mut!(PTLIFE) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptmax() -> *mut f32 { addr_of_mut!(PTMAX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptsize() -> *mut f32 { addr_of_mut!(PTSIZE) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ptcol() -> *mut u32 { addr_of_mut!(PTCOL) as *mut u32 }

/// Steps all active particles (gravity, floor clamp, swap-remove compaction) in native Rust/WASM.
/// Returns the new active particle count.
#[no_mangle]
pub extern "C" fn step_particles(count: i32, dt: f32) -> i32 {
    let mut n = if count < 0 {
        0
    } else if count as usize > MAX_PARTICLES {
        MAX_PARTICLES
    } else {
        count as usize
    };
    unsafe {
        let ptx = addr_of_mut!(PTX) as *mut f32;
        let pty = addr_of_mut!(PTY) as *mut f32;
        let ptz = addr_of_mut!(PTZ) as *mut f32;
        let ptvx = addr_of_mut!(PTVX) as *mut f32;
        let ptvy = addr_of_mut!(PTVY) as *mut f32;
        let ptvz = addr_of_mut!(PTVZ) as *mut f32;
        let ptlife = addr_of_mut!(PTLIFE) as *mut f32;
        let ptmax = addr_of_mut!(PTMAX) as *mut f32;
        let ptsize = addr_of_mut!(PTSIZE) as *mut f32;
        let ptcol = addr_of_mut!(PTCOL) as *mut u32;

        let grav = 14.5 * dt;
        let mut i = n;
        while i > 0 {
            i -= 1;
            let life = *ptlife.add(i) - dt;
            if life <= 0.0 {
                n -= 1;
                if i != n {
                    *ptx.add(i) = *ptx.add(n);
                    *pty.add(i) = *pty.add(n);
                    *ptz.add(i) = *ptz.add(n);
                    *ptvx.add(i) = *ptvx.add(n);
                    *ptvy.add(i) = *ptvy.add(n);
                    *ptvz.add(i) = *ptvz.add(n);
                    *ptlife.add(i) = *ptlife.add(n);
                    *ptmax.add(i) = *ptmax.add(n);
                    *ptsize.add(i) = *ptsize.add(n);
                    *ptcol.add(i) = *ptcol.add(n);
                }
                continue;
            }
            *ptlife.add(i) = life;
            let vy = *ptvy.add(i) - grav;
            *ptvy.add(i) = vy;
            *ptx.add(i) += *ptvx.add(i) * dt;
            let ny = *pty.add(i) + vy * dt;
            *pty.add(i) = if ny < 0.08 { 0.08 } else { ny };
            *ptz.add(i) += *ptvz.add(i) * dt;
        }
    }
    n as i32
}

#[no_mangle]
pub extern "C" fn ptr_ex() -> *mut f32 { addr_of_mut!(EX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_ez() -> *mut f32 { addr_of_mut!(EZ) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_evx() -> *mut f32 { addr_of_mut!(EVX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_evz() -> *mut f32 { addr_of_mut!(EVZ) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_erad() -> *mut f32 { addr_of_mut!(ERAD) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_espd() -> *mut f32 { addr_of_mut!(ESPD) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_eyaw() -> *mut f32 { addr_of_mut!(EYAW) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_eflags() -> *mut u8 { addr_of_mut!(EFLAGS) as *mut u8 }
#[no_mangle]
pub extern "C" fn ptr_cx() -> *mut f32 { addr_of_mut!(CX) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_cz() -> *mut f32 { addr_of_mut!(CZ) as *mut f32 }
#[no_mangle]
pub extern "C" fn ptr_cr() -> *mut f32 { addr_of_mut!(CR) as *mut f32 }

#[inline(always)]
fn cell_coord(v: f32) -> i32 {
    let mut c = ((v + HALF_EXTENT) * INV_CELL) as i32;
    if c < 0 {
        c = 0;
    } else if c >= GRID_DIM as i32 {
        c = (GRID_DIM - 1) as i32;
    }
    c
}

#[inline(always)]
fn fast_atan2(y: f32, x: f32) -> f32 {
    let ax = if x < 0.0 { -x } else { x };
    let ay = if y < 0.0 { -y } else { y };
    let mn = if ax < ay { ax } else { ay };
    let mx = if ax > ay { ax } else { ay };
    if mx < 1e-6 {
        return 0.0;
    }
    let a = mn / mx;
    let s = a * a;
    let mut r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
    if ay > ax {
        r = 1.57079637 - r;
    }
    if x < 0.0 {
        r = 3.14159274 - r;
    }
    if y < 0.0 {
        r = -r;
    }
    r
}

/// Call once after uploading world colliders into CX/CZ/CR to build the static obstacle grid.
#[no_mangle]
pub extern "C" fn build_collider_grid(col_count: i32) {
    let nc = if col_count < 0 {
        0
    } else if col_count as usize > MAX_COLLIDERS {
        MAX_COLLIDERS
    } else {
        col_count as usize
    };
    unsafe {
        let chead = addr_of_mut!(CHEAD) as *mut i32;
        let cnext = addr_of_mut!(CNEXT) as *mut i32;
        let cx_p = addr_of_mut!(CX) as *const f32;
        let cz_p = addr_of_mut!(CZ) as *const f32;

        for c in 0..GRID_CELLS {
            *chead.add(c) = -1;
        }
        for i in 0..nc {
            let gx = cell_coord(*cx_p.add(i)) as usize;
            let gz = cell_coord(*cz_p.add(i)) as usize;
            let cell = gz * GRID_DIM + gx;
            *cnext.add(i) = *chead.add(cell);
            *chead.add(cell) = i as i32;
        }
    }
}

/// Runs Spatial Grid build + O(N) neighbor separation + steering + knockback damping +
/// O(1) spatial obstacle & arena border collision for all active enemies in native WASM!
#[no_mangle]
pub extern "C" fn step_enemies(
    count: i32,
    dt: f32,
    damp: f32,
    px: f32,
    pz: f32,
    arena_radius: f32,
) -> i32 {
    let n = if count < 0 {
        0
    } else if count as usize > MAX_ENEMIES {
        MAX_ENEMIES
    } else {
        count as usize
    };

    unsafe {
        let ex_p = addr_of_mut!(EX) as *mut f32;
        let ez_p = addr_of_mut!(EZ) as *mut f32;
        let evx_p = addr_of_mut!(EVX) as *mut f32;
        let evz_p = addr_of_mut!(EVZ) as *mut f32;
        let erad_p = addr_of_mut!(ERAD) as *const f32;
        let espd_p = addr_of_mut!(ESPD) as *const f32;
        let eyaw_p = addr_of_mut!(EYAW) as *mut f32;
        let eflags_p = addr_of_mut!(EFLAGS) as *const u8;

        let cx_p = addr_of_mut!(CX) as *const f32;
        let cz_p = addr_of_mut!(CZ) as *const f32;
        let cr_p = addr_of_mut!(CR) as *const f32;

        let head = addr_of_mut!(HEAD) as *mut i32;
        let next = addr_of_mut!(NEXT) as *mut i32;
        let chead = addr_of_mut!(CHEAD) as *const i32;
        let cnext = addr_of_mut!(CNEXT) as *const i32;

        // 1. Clear spatial grid heads
        for c in 0..GRID_CELLS {
            *head.add(c) = -1;
        }

        // 2. Insert all active enemies into spatial grid
        for i in 0..n {
            if (*eflags_p.add(i) & 1) == 0 {
                continue;
            }
            let gx = cell_coord(*ex_p.add(i)) as usize;
            let gz = cell_coord(*ez_p.add(i)) as usize;
            let cell = gz * GRID_DIM + gx;
            *next.add(i) = *head.add(cell);
            *head.add(cell) = i as i32;
        }

        // 3. Separate, steer, damp knockback & resolve static colliders + arena border
        let mut close_enemies: i32 = 0;

        for i in 0..n {
            let f = *eflags_p.add(i);
            if (f & 1) == 0 {
                continue;
            }
            let mut ex = *ex_p.add(i);
            let mut ez = *ez_p.add(i);
            let vx = *evx_p.add(i) * damp;
            let vz = *evz_p.add(i) * damp;
            let rad = *erad_p.add(i);
            let spd = *espd_p.add(i);

            let to_px = px - ex;
            let to_pz = pz - ez;
            let dist_sq = to_px * to_px + to_pz * to_pz;
            if dist_sq < 27.04 {
                close_enemies += 1;
            }
            let dist_p = if dist_sq > 0.0 { dist_sq.sqrt() } else { 0.0 };
            let inv_d = if dist_p > 0.0001 { 1.0 / dist_p } else { 1.0 };
            let dir_x = to_px * inv_d;
            let dir_z = to_pz * inv_d;

            // Spatial grid neighbor separation
            let mut sep_x: f32 = 0.0;
            let mut sep_z: f32 = 0.0;
            let q_r = rad * 2.1;
            let min_cx = cell_coord(ex - q_r);
            let max_cx = cell_coord(ex + q_r);
            let min_cz = cell_coord(ez - q_r);
            let max_cz = cell_coord(ez + q_r);

            let mut gz = min_cz;
            while gz <= max_cz {
                let row = (gz as usize) * GRID_DIM;
                let mut gx = min_cx;
                while gx <= max_cx {
                    let mut j = *head.add(row + gx as usize);
                    while j != -1 {
                        let ju = j as usize;
                        if ju != i {
                            let dx = ex - *ex_p.add(ju);
                            let dz = ez - *ez_p.add(ju);
                            let min_d = rad + *erad_p.add(ju);
                            let d_sq = dx * dx + dz * dz;
                            if d_sq < min_d * min_d && d_sq > 0.0001 {
                                let d = d_sq.sqrt();
                                let push = ((min_d - d) / min_d) * 3.8 / d;
                                sep_x += dx * push;
                                sep_z += dz * push;
                            }
                        }
                        j = *next.add(ju);
                    }
                    gx += 1;
                }
                gz += 1;
            }

            let walk_factor = if (f & 4) != 0 { 0.1 } else { 1.0 };
            ex += (dir_x * spd * walk_factor + sep_x + vx) * dt;
            ez += (dir_z * spd * walk_factor + sep_z + vz) * dt;

            // O(1) spatial obstacle lookup for non-bats + circular arena border
            if (f & 2) == 0 {
                let c_r = rad + 2.4;
                let c_min_x = cell_coord(ex - c_r);
                let c_max_x = cell_coord(ex + c_r);
                let c_min_z = cell_coord(ez - c_r);
                let c_max_z = cell_coord(ez + c_r);
                let mut cz_i = c_min_z;
                while cz_i <= c_max_z {
                    let crow = (cz_i as usize) * GRID_DIM;
                    let mut cx_i = c_min_x;
                    while cx_i <= c_max_x {
                        let mut c = *chead.add(crow + cx_i as usize);
                        while c != -1 {
                            let cu = c as usize;
                            let dx = ex - *cx_p.add(cu);
                            let dz = ez - *cz_p.add(cu);
                            let min_d = rad + *cr_p.add(cu);
                            let d_sq = dx * dx + dz * dz;
                            if d_sq < min_d * min_d {
                                let d = if d_sq > 0.0 { d_sq.sqrt() } else { 0.0 };
                                let (nx, nz) = if d > 0.0001 { (dx / d, dz / d) } else { (1.0, 0.0) };
                                let overlap = min_d - d;
                                ex += nx * overlap;
                                ez += nz * overlap;
                            }
                            c = *cnext.add(cu);
                        }
                        cx_i += 1;
                    }
                    cz_i += 1;
                }

                let max_r = arena_radius - rad - 0.35;
                let ar_sq = ex * ex + ez * ez;
                if ar_sq > max_r * max_r {
                    let d = ar_sq.sqrt();
                    ex = (ex / d) * max_r;
                    ez = (ez / d) * max_r;
                }
            } else {
                let max_r = arena_radius - rad;
                let ar_sq = ex * ex + ez * ez;
                if ar_sq > max_r * max_r {
                    let d = ar_sq.sqrt();
                    ex = (ex / d) * max_r;
                    ez = (ez / d) * max_r;
                }
            }

            *ex_p.add(i) = ex;
            *ez_p.add(i) = ez;
            *evx_p.add(i) = vx;
            *evz_p.add(i) = vz;
            *eyaw_p.add(i) = fast_atan2(dir_x, dir_z);
        }

        close_enemies
    }
}
