import type { SpeciesId } from "./fish-archive";
import type { Evasion } from "./ocean-rules";
import type { WaterHabitat } from "./water-regions";

export const WORLD_SPEED_SCALE = .72;

type EntityKind = "fossil" | "fish" | "treasure" | "crustacean" | "rock";

export type Entity = {
  id: number;
  kind: EntityKind;
  species?: SpeciesId;
  level: number;
  x: number;
  y: number;
  vx: number;
  size: number;
  phase: number;
  swim?: { age: number; velocity: { x: number; y: number }; facing: number; pitch: number };
  commonSlot?: number;
  alertSwimmer?: boolean;
  dodge?: Evasion;
  familiarAt: number;
};

const riverFish = ["crucian", "silvercarp", "grasscarp", "crucian", "sucker", "sturgeon"] as const;
const seaFish = ["anchovy", "mullet", "jackmackerel", "croaker", "hairtail", "whitetip"] as const;

const startingDepths = [49, 55, 24, 73, 87];
export const commonFishCount = startingDepths.length;

export function makeFish(id: number, index: number, now: number, playerLevel: number, habitat: WaterHabitat): Entity {
  const common = index < commonFishCount;
  const fishIndex = common ? index % 3 : index - commonFishCount;
  const species = habitat === "river" ? riverFish : seaFish;
  const baseLevel = common ? [1, 1, 2][fishIndex] : [1, 1, 2, 2, 3, 4][fishIndex % 6];
  const level = common ? baseLevel : baseLevel + Math.max(0, playerLevel - 3);
  const vx = (-3 - baseLevel * .65 - Math.random() * 1.8) * WORLD_SPEED_SCALE;
  return {
    id, kind: "fish", species: species[fishIndex % species.length], level,
    commonSlot: common ? index : undefined,
    alertSwimmer: baseLevel >= 3,
    x: common ? 38 + Math.random() * 54 : 44 + Math.random() * 68,
    y: common ? startingDepths[index] + Math.random() * 3 - 1.5 : 13 + Math.random() * 73,
    swim: { age: 0, velocity: { x: vx, y: 0 }, facing: -1, pitch: 0 },
    vx, size: common ? 38 : 42 + baseLevel * 12,
    phase: Math.random() * 6,
    familiarAt: level <= 1 ? now : now + 2200 + Math.random() * 1200,
  };
}

export function makeItem(id: number, kind: "rock" | "crustacean", now: number): Entity {
  return { id, kind, level: 0, x: 30 + Math.random() * 72, y: 16 + Math.random() * 70,
    vx: (-2.5 - Math.random() * 2) * WORLD_SPEED_SCALE, size: kind === "rock" ? 48 : 32,
    phase: Math.random() * 6, familiarAt: now };
}
