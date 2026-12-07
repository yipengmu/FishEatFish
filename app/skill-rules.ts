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
  return now < end && role === "alligator";
}
