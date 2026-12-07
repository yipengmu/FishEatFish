import type { PlayerFishId } from "./partners";

export const waterRegions = {
  bohai: { name: "渤海", habitat: "sea" },
  yellow: { name: "黄海", habitat: "sea" },
  east: { name: "东海", habitat: "sea" },
  south: { name: "南海", habitat: "sea" },
  zhejiang: { name: "浙江水域", habitat: "river" },
  pearl: { name: "珠江", habitat: "river" },
} as const;

export type WaterRegion = keyof typeof waterRegions;
export type WaterHabitat = (typeof waterRegions)[WaterRegion]["habitat"];

export function defaultRegionForPartner(partner: PlayerFishId): WaterRegion {
  switch (partner) {
    case "sturgeon":
    case "alligator":
    case "sucker":
      return "zhejiang";
    case "minnow":
      return "pearl";
    default:
      return "east";
  }
}
