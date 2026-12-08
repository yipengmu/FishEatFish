import type { LocalFishId, SpeciesId } from "./fish-archive";
import type { Evasion } from "./ocean-rules";
import type { WaterRegion } from "./water-regions";

export const WORLD_SPEED_SCALE = .72;

// Gameplay tuning. Pace sets travel speed, gait sets the body motion and beat sets its rhythm.
type Gait = "dart" | "glide" | "ripple" | "paddle";
function motion(pace: number, gait: Gait, beat: number) {
  return { pace, gait, beat };
}
export const fishMotion = {
  anchovy: motion(1.32, "dart", .42), topmouthgudgeon: motion(1.26, "dart", .48),
  rosebitterling: motion(1.08, "paddle", .62), weatherloach: motion(.86, "ripple", .68),
  crucian: motion(.91, "paddle", .94), grasscarp: motion(.92, "glide", 1.44),
  silvercarp: motion(1.05, "glide", 1.18), commoncarp: motion(.81, "paddle", 1.24),
  yellowcatfish: motion(.88, "ripple", .93), mullet: motion(1.09, "glide", .98),
  jackmackerel: motion(1.35, "dart", .56), gizzardshad: motion(1.16, "dart", .65),
  silverpomfret: motion(.89, "glide", 1.55), yellowcroaker: motion(1.04, "paddle", .84),
  blackporgy: motion(.96, "paddle", .99), spanishmackerel: motion(1.52, "dart", .58),
  sturgeon: motion(1.05, "glide", 1.45), alligator: motion(.87, "ripple", 1.45),
  croaker: motion(.99, "paddle", .86), sucker: motion(.92, "paddle", 1.08),
  hairtail: motion(1.08, "ripple", .81), minnow: motion(1.17, "dart", .46),
  orca: motion(1.13, "glide", 1.2), whitetip: motion(1.18, "glide", 1.04),
  humpback: motion(.83, "glide", 1.82), mosasaur: motion(.95, "ripple", 1.23),
} satisfies Record<SpeciesId, ReturnType<typeof motion>>;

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
  attack?: { start: number; x: number; y: number };
  action?: "flee" | "warn" | "strike" | "recover" | "patrol";
  familiarAt: number;
};

type FishSpawn = readonly [species: SpeciesId, level: number];
const riverSchool = ["crucian", "silvercarp", "grasscarp", "topmouthgudgeon", "rosebitterling"] as const satisfies readonly LocalFishId[];
const seaSchool = ["anchovy", "mullet", "jackmackerel", "gizzardshad", "silverpomfret"] as const satisfies readonly LocalFishId[];

const riverRoamers = [
  ["weatherloach", 1], ["silvercarp", 1], ["commoncarp", 2], ["yellowcatfish", 2],
  ["sucker", 3], ["sturgeon", 4], ["crucian", 2], ["grasscarp", 2],
] as const satisfies readonly FishSpawn[];
const coastalRoamers = [
  ["anchovy", 1], ["yellowcroaker", 1], ["blackporgy", 2], ["croaker", 2],
  ["hairtail", 3], ["spanishmackerel", 4], ["mullet", 1], ["jackmackerel", 2], ["whitetip", 4],
] as const satisfies readonly FishSpawn[];
const southRoamers = coastalRoamers.filter(([species]) => species !== "yellowcroaker" && species !== "spanishmackerel");

const riverRoster = { school: riverSchool, roamers: riverRoamers };
const coastalRoster = { school: seaSchool, roamers: coastalRoamers };
const fishRosters = {
  zhejiang: riverRoster, pearl: riverRoster,
  bohai: coastalRoster, yellow: coastalRoster, east: coastalRoster,
  south: { school: seaSchool, roamers: southRoamers },
} satisfies Record<WaterRegion, { school: readonly LocalFishId[]; roamers: readonly FishSpawn[] }>;

const schoolSlots = [
  { depth: 49, level: 1 }, { depth: 73, level: 1 }, { depth: 24, level: 2 },
  { depth: 55, level: 1 }, { depth: 87, level: 1 },
];
export const commonFishCount = schoolSlots.length;
export const roamingFishCount = 6;

export function makeFish(id: number, index: number, now: number, playerLevel: number, region: WaterRegion): Entity {
  const common = index < commonFishCount;
  const { school, roamers } = fishRosters[region];
  const [species, baseLevel] = common
    ? [school[index], schoolSlots[index].level]
    : roamers[(index - commonFishCount) % roamers.length];
  const level = common ? baseLevel : baseLevel + Math.max(0, playerLevel - 3);
  const vx = -(3.9 + baseLevel * .4 + Math.random() * .45) * fishMotion[species].pace * WORLD_SPEED_SCALE;
  return {
    id, kind: "fish", species, level,
    commonSlot: common ? index : undefined,
    alertSwimmer: baseLevel >= 3,
    x: common ? 38 + Math.random() * 54 : 44 + Math.random() * 68,
    y: common ? schoolSlots[index].depth + Math.random() * 3 - 1.5 : 13 + Math.random() * 73,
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
