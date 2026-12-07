// World Y runs from 0 at the surface to 100 at the bottom, 30 metres below.
export const DEPTH_METRES = 30;
export const VIEW_METRES = 8;
export const WORLD_VIEW = 100 * VIEW_METRES / DEPTH_METRES;
export function cameraTop(y: number) {
  return Math.max(-8, Math.min(102 - WORLD_VIEW, y - WORLD_VIEW / 2));
}
export function screenY(worldY: number, playerY: number) {
  return (worldY - cameraTop(playerY)) * 100 / WORLD_VIEW;
}

export function jumpHeight(seconds: number) {
  return Math.max(0, 4 * seconds - 4 * seconds * seconds);
}

export function growthLevel(xp: number) {
  if (xp < 160) return 1;
  if (xp < 380) return 2;
  if (xp < 680) return 3;
  return 4 + Math.floor((xp - 680) / 320);
}
export function levelStart(level: number) {
  if (level <= 3) return [0, 160, 380][level - 1];
  return 680 + (level - 4) * 320;
}
export function growthStage(level: number) {
  return Math.floor((level - 1) / 3);
}
export function canLure(preyLevel: number, playerLevel: number) {
  return preyLevel <= playerLevel;
}

type SwimVelocity = { x: number; y: number };

export function patrolVelocity(speed: number, phase: number, age: number, x: number, y: number): SwimVelocity {
  const beat = age * .85 + phase;
  const sweep = Math.sin(beat);
  const forward = x > 100 ? -1 : Math.min(.85, -1.35 + 2.4 * Math.max(0, sweep) ** 4);
  const pitch = y < 8 ? .12 : y > 92 ? -.12 : .12 * Math.sin(beat * .8 + phase);
  return { x: speed * forward, y: Math.abs(speed * forward) * pitch };
}

// A world unit on Y spans a different screen distance than one on X.
// Limit the visible slope, including pursuits on narrow devices.
export function limitSwimSlope(target: SwimVelocity, aspect: number, maxDegrees: number) {
  const maxY = Math.abs(target.x) * aspect * WORLD_VIEW / 100 * Math.tan(maxDegrees * Math.PI / 180);
  return { x: target.x, y: Math.max(-maxY, Math.min(maxY, target.y)) };
}

export function steerFish(current: SwimVelocity, target: SwimVelocity, dt: number): SwimVelocity {
  const blend = 1 - Math.exp(-5 * dt);
  return {
    x: current.x + (target.x - current.x) * blend,
    y: current.y + (target.y - current.y) * blend,
  };
}

export type Evasion = { start: number; direction: number; rise: number };

export function evasionOnApproach(
  previous: Evasion | undefined, now: number, dx: number, dy: number,
  y: number, facing: number, input: SwimVelocity, slopeScale: number,
): Evasion | undefined {
  if (previous && now - previous.start <= 3800) return previous;
  if (Math.hypot(dx * slopeScale, dy) >= 6) return previous;
  // dx and dy point from the fish toward the player. A negative dot
  // product means the player's movement is closing their separation.
  if (dx * input.x + dy * input.y / Math.max(.01, slopeScale ** 2) >= -1) return previous;
  return {
    start: now,
    direction: dx === 0 ? facing : -Math.sign(dx),
    rise: y < 8 ? 1 : y > 92 ? -1 : dy > 0 ? -1 : 1,
  };
}
