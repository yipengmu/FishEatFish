// Entity positions use percentages of the ocean. Sizes are in CSS pixels.
export function isWeakerFishOnScreen(
  fish: { kind: string; level: number; x: number; y: number; size: number },
  level: number,
  ocean: { width: number; height: number },
) {
  const halfWidth = (fish.size / ocean.width) * 50;
  const halfHeight = (fish.size * 0.64 / ocean.height) * 50;
  return fish.kind === "fish" && fish.level < level &&
    fish.x > -halfWidth && fish.x < 100 + halfWidth &&
    fish.y > -halfHeight && fish.y < 100 + halfHeight;
}

export function blocksAttack(role: string, now: number, end: number) {
  return now < end && (role === "alligator" || role === "orca");
}

// The offsets point from the target to the whale and are measured in metres.
export function isHumpbackRamHit(dx: number, dy: number, facing: number) {
  return dx * facing <= 0 && Math.hypot(dx, dy) < 1;
}

const ORCA_PHANTOM_OFFSETS = [-.45, .45, -1, 1, -1.55, 1.55];
const ORCA_PHANTOM_STAGGER = 190;
export const ORCA_PHANTOM_COUNT = ORCA_PHANTOM_OFFSETS.length;

export type OrcaPhantom = { startX: number; endX: number; y: number; delay: number; duration: number };

// X is a percentage of the viewport. Y is a percentage of the full water depth.
export function createOrcaPhantoms(origin: { x: number; y: number }, facing: number, viewWidth: number, depth: number, castDuration: number): OrcaPhantom[] {
  const behind = Math.min(1.8, viewWidth * .38) * 100 / viewWidth;
  const reach = Math.min(5, viewWidth * .7) * 100 / viewWidth;
  const margin = 1.8 * 100 / depth;
  const centerY = Math.max(margin, Math.min(100 - margin, origin.y));
  const duration = castDuration - (ORCA_PHANTOM_COUNT / 2 - 1) * ORCA_PHANTOM_STAGGER;
  return ORCA_PHANTOM_OFFSETS.map((offset, index) => ({
    startX: origin.x - facing * behind,
    endX: origin.x + facing * reach,
    y: centerY + offset * 100 / depth,
    delay: Math.floor(index / 2) * ORCA_PHANTOM_STAGGER,
    duration,
  }));
}

export function orcaPhantomSweeps(phantoms: OrcaPhantom[], elapsed: number, previousElapsed = elapsed) {
  return phantoms.flatMap(({ startX, endX, y, delay, duration }, index) => {
    const progress = (elapsed - delay) / duration;
    const previous = (previousElapsed - delay) / duration;
    if (progress < 0 || previous >= 1) return [];
    return {
      index,
      fromX: startX + (endX - startX) * Math.max(0, previous),
      x: startX + (endX - startX) * Math.min(1, progress),
      y,
      opacity: Math.max(0, Math.min(.88, progress * 9, (1 - progress) * 7)),
    };
  });
}

export function isOrcaPhantomHit(
  fish: { kind: string; x: number; y: number },
  sweeps: ReturnType<typeof orcaPhantomSweeps>,
  viewport: { cameraLeft?: number; widthMetres: number; depthMetres: number; fishScreenY: number },
) {
  const screenX = fish.x - (viewport.cameraLeft ?? 0);
  if (fish.kind !== "fish" || screenX < 0 || screenX > 100 || viewport.fishScreenY < 0 || viewport.fishScreenY > 100) return false;
  return sweeps.some(({ fromX, x, y }) => {
    const closestX = Math.max(Math.min(fromX, x), Math.min(fish.x, Math.max(fromX, x)));
    return Math.hypot((fish.x - closestX) * viewport.widthMetres / 100,
      (fish.y - y) * viewport.depthMetres / 100) < .65;
  });
}
