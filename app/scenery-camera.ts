import { screenY } from "./ocean-rules.ts";

const TERRAIN_PARALLAX = [["shore", .18], ["distance", .38], ["bed", .8], ["kelp", 1]] as const;
const WATER_PARALLAX = [["light", .36, .12], ["current", .68, .23], ["particles", 1.05, .38]] as const;

// Resolve nodes after a React commit, never in the animation loop.
export function collectScenery(root: HTMLElement) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector);
  return {
    strips: TERRAIN_PARALLAX.map(([layer, factor]) => ({ layer, factor, node: find(`.strip-${layer}`) })),
    water: WATER_PARALLAX.map(([layer, horizontal, vertical]) => ({ layer, horizontal, vertical, node: find(`.water-motion-${layer}`) })),
    air: find(".surface-air"),
    silt: find(".water-column"),
    shade: find(".depth-shading"),
    effects: Array.from(root.querySelectorAll<HTMLElement>("[data-world-x]")),
  };
}

export type SceneryNodes = ReturnType<typeof collectScenery>;

function style(node: HTMLElement | null, property: string, value: string) {
  if (node && node.style.getPropertyValue(property) !== value) node.style.setProperty(property, value);
}

export function paintScenery(nodes: SceneryNodes, width: number, height: number, camera: number, depth: number, mobile: boolean, reducedMotion: boolean) {
  const surface = screenY(0, depth);
  const bottom = screenY(100, depth);
  const silt = Math.max(0, Math.min(1, (depth - 62) / 36));
  for (const { layer, factor, node } of nodes.strips) {
    if (mobile && (layer === "distance" || layer === "kelp")) continue;
    // Three tiles repeat after two viewport widths, including at negative x.
    const phase = ((camera * factor % 200) + 200) % 200;
    const y = layer === "bed" ? bottom - 47 : layer === "kelp" ? bottom - 34 : layer === "distance" ? 36 - silt * 38 : 0;
    style(node, "transform", `translate3d(${-phase * width / 100}px, ${y * height / 100}px, 0)`);
  }
  // Move a fixed-size sky panel instead of resizing its clip every frame.
  style(nodes.air, "transform", `translate3d(0, ${(Math.max(0, Math.min(100, surface)) - 100) * height / 100}px, 0)`);
  style(nodes.silt, "opacity", String(silt * .67));
  style(nodes.shade, "opacity", String(Math.max(0, depth) * .0035));
  const cameraDepth = (screenY(0, 52) - surface) / 100;
  for (const { layer, horizontal, vertical, node } of nodes.water) {
    if (mobile && layer !== "particles") continue;
    const x = camera / 100 * horizontal;
    const y = cameraDepth * vertical;
    style(node, "transform", reducedMotion ? "none" : `translate3d(${-(x - Math.floor(x)) * width}px, ${-(y - Math.floor(y)) * height}px, 0)`);
  }
  for (const node of nodes.effects) {
    const x = Number(node.dataset.worldX);
    const y = Number(node.dataset.worldY ?? 0);
    // Leave transform available for impact/splash keyframe animations.
    style(node, "translate", `${(x - camera) * width / 100}px ${screenY(y, depth) * height / 100}px`);
  }
}
