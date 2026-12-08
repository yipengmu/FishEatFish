// World Y runs from 0 at the surface to 100 at the bottom, 30 metres below.
export const DEPTH_METRES = 30;
export const VIEW_METRES = 8;
export const WORLD_VIEW = 100 * VIEW_METRES / DEPTH_METRES;
// X uses viewport widths of 100 units. Keep room ahead while swimming either way.
export function followHorizontal(playerX: number, cameraLeft: number) {
  return Math.max(playerX - 68, Math.min(cameraLeft, playerX - 24));
}

const JUMP_GRAVITY = 27;

export function cameraTop(y: number) {
  return Math.max(-8, Math.min(102 - WORLD_VIEW, y - WORLD_VIEW / 2));
}
export function screenY(worldY: number, playerY: number) {
  return (worldY - cameraTop(playerY)) * 100 / WORLD_VIEW;
}

type SwimVelocity = { x: number; y: number };

export function createSurfaceJump(x: number, velocity: SwimVelocity, facing: number) {
  const riseSpeed = Math.min(18, Math.max(15, -velocity.y * 1.35));
  const duration = 2 * riseSpeed / JUMP_GRAVITY;
  const direction = Math.abs(velocity.x) >= 1 ? Math.sign(velocity.x) : facing;
  const forwardSpeed = Math.min(32, Math.max(8, Math.abs(velocity.x) * 1.65));
  return { x, riseSpeed, horizontalSpeed: direction * forwardSpeed, duration };
}

export function surfaceJumpAt(jump: ReturnType<typeof createSurfaceJump>, seconds: number) {
  const time = Math.min(seconds, jump.duration);
  const landed = time === jump.duration;
  return {
    x: jump.x + jump.horizontalSpeed * time,
    y: landed ? 0 : JUMP_GRAVITY * time ** 2 / 2 - jump.riseSpeed * time,
    verticalSpeed: JUMP_GRAVITY * time - jump.riseSpeed,
    landed,
  };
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
export function playerSizeScale(level: number) {
  // Early levels are easy to distinguish, while long-running saves still fit the viewport.
  return 1 + .48 * (1 - .8 ** (Math.max(1, level) - 1));
}
export function canLure(preyLevel: number, playerLevel: number) {
  return preyLevel <= playerLevel;
}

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

// Lock the strike vector at the warning so a sideways dodge can beat the attack.
export function predatorAction(previous: { start: number; x: number; y: number } | undefined,
  now: number, dx: number, dy: number, slopeScale: number, pace: number) {
  const lateral = dx * slopeScale;
  const range = Math.hypot(lateral, dy);
  let attack = previous;
  if ((!attack || now - attack.start >= 3300) && range < 7.5 && range > .01) {
    const speed = 19 * pace;
    attack = { start: now, x: dx * slopeScale / range * speed, y: dy / range * speed * slopeScale };
  }
  if (!attack) return;
  const age = now - attack.start;
  if (age < 600) return { attack, action: "warn" as const, velocity: { x: attack.x * .06, y: attack.y * .06 } };
  if (age < 1400) return { attack, action: "strike" as const, velocity: { x: attack.x, y: attack.y } };
  if (age < 3300) return { attack, action: "recover" as const };
}
