import { $ } from './components/dom';
import type { GameEngine } from '../game/engine';

/**
 * Virtual touch joystick & Dash button bindings for mobile / coarse-pointer devices.
 */
export function bindTouchControls(engine: GameEngine): void {
  const joyZone = $('joy-zone');
  const joyKnob = $('joy-knob');
  const touchDash = $('touch-dash');

  let joyPointerId: number | null = null;
  const JOY_MAX = 38;

  const updateJoystick = (clientX: number, clientY: number) => {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX) {
      dx = (dx / dist) * JOY_MAX;
      dy = (dy / dist) * JOY_MAX;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    engine.setTouchVector(dx / JOY_MAX, dy / JOY_MAX);
  };

  joyZone.addEventListener('pointerdown', (e) => {
    joyPointerId = e.pointerId;
    joyZone.setPointerCapture(e.pointerId);
    engine.sound.unlock(true);
    updateJoystick(e.clientX, e.clientY);
  });

  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    updateJoystick(e.clientX, e.clientY);
  });

  const resetJoystick = (e: PointerEvent) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    engine.setTouchVector(0, 0);
  };

  joyZone.addEventListener('pointerup', resetJoystick);
  joyZone.addEventListener('pointercancel', resetJoystick);

  touchDash.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine.sound.unlock(true);
    engine.triggerDash();
  });
}
