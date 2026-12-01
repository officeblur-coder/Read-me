/** Semnal sonor generat cu WebAudio (fără fișiere audio).
 *  Browserele permit sunetul doar după o interacțiune: `arm()` se apelează la primul click/tastă. */
type Ctx = AudioContext;
let ctx: Ctx | null = null;
const KEY = 'cm_admin_sound';

export function soundEnabled() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
export function setSoundEnabled(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* stocare indisponibilă */ }
}

export function arm() {
  try {
    if (!ctx) {
      const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = W.AudioContext ?? W.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return true;
  } catch { return false; }
}
export const armed = () => !!ctx && ctx.state === 'running';

/** armează la prima interacțiune a utilizatorului; întoarce funcția de curățare */
export function armOnGesture(onArmed?: () => void) {
  const h = () => { if (arm()) setTimeout(() => onArmed?.(), 150); };
  window.addEventListener('pointerdown', h);
  window.addEventListener('keydown', h);
  return () => { window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h); };
}

function note(c: Ctx, freq: number, at: number, dur: number, vol: number) {
  const o = c.createOscillator(); const g = c.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  const o2 = c.createOscillator(); const g2 = c.createGain();
  o2.type = 'triangle'; o2.frequency.value = freq * 2; g2.gain.value = 0.18;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(c.destination);
  o.start(at); o2.start(at); o.stop(at + dur + 0.05); o2.stop(at + dur + 0.05);
}

/** `order` = comandă nouă (trei note urcătoare), `ticket` = bon nou în bucătărie (două note) */
export function chime(kind: 'order' | 'ticket' = 'order') {
  if (!soundEnabled() || !ctx || ctx.state !== 'running') return false;
  const t = ctx.currentTime + 0.03;
  if (kind === 'order') {
    note(ctx, 783.99, t, 0.5, 0.32); note(ctx, 987.77, t + 0.18, 0.5, 0.32); note(ctx, 1174.66, t + 0.36, 0.9, 0.34);
  } else {
    note(ctx, 659.25, t, 0.45, 0.32); note(ctx, 880, t + 0.2, 0.8, 0.34);
  }
  return true;
}
