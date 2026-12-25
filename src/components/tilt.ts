/**
 * Where the viewer stands relative to the middle of the screen, from the device's motion sensors:
 * x to the right and y up, as the sine of the angle. However the device is being held counts as
 * straight on, and a new way of holding it becomes straight on after a few seconds.
 */
type Vec = [number, number, number];
type Asks = { requestPermission?: () => Promise<string> };

const RAD = Math.PI / 180;
const SETTLE = 6000; // ms for a new way of holding the device to become the middle
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** iPhones and iPads share motion only after a tap. Other browsers may have the same call but not need it. */
const asks = () => (typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as Asks));
export const mustAsk = () => typeof asks()?.requestPermission === "function" && navigator.maxTouchPoints > 0;

/** Start watching again after this: a listener added before it may stay silent. Resolves true once motion may be read. Without a tap it only succeeds if that was already allowed. */
export async function allowTilt() {
  try {
    return (await asks()!.requestPermission!()) === "granted";
  } catch {
    return false;
  }
}

export function watchTilt(onMove: (x: number, y: number) => void) {
  let rest: Vec | null = null; // which way the screen faced, in room directions
  let then = 0;
  let turned = 0;
  const read = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return; // a computer without sensors
    const [a, b, c] = [(e.alpha ?? 0) * RAD, e.beta * RAD, e.gamma * RAD];
    const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    // the device's own right, top and front, in room directions
    const right: Vec = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, -cb * sc];
    const top: Vec = [-sa * cb, ca * cb, sb];
    const front: Vec = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, cb * cc];

    const angle = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
    const now = performance.now();
    if (!rest || angle !== turned || now - then > 1000) rest = front;
    const k = 1 - Math.exp(-(now - then) / SETTLE);
    const next = rest.map((v, i) => v + (front[i] - v) * k) as Vec;
    const len = Math.sqrt(dot(next, next)) || 1;
    rest = next.map((v) => v / len) as Vec;
    then = now;
    turned = angle;

    // the viewer stays put while the device turns; then allow for the screen being on its side
    const x = dot(rest, right);
    const y = dot(rest, top);
    const [cs, sn] = [Math.cos(angle * RAD), Math.sin(angle * RAD)];
    onMove(x * cs - y * sn, x * sn + y * cs);
  };
  window.addEventListener("deviceorientation", read);
  return () => window.removeEventListener("deviceorientation", read);
}
