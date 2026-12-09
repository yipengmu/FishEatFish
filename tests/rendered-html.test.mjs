import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { growthLevel, growthStage, levelStart, playerSizeScale, followHorizontal, screenY, createSurfaceJump, surfaceJumpAt, canLure, evasionOnApproach, DEPTH_METRES, WORLD_VIEW, limitSwimSlope, patrolVelocity, steerFish } from "../app/ocean-rules.ts";
import { partners } from "../app/partners.ts";
import { blocksAttack, createOrcaPhantoms, isHumpbackRamHit, isOrcaPhantomHit, isWeakerFishOnScreen, orcaPhantomSweeps } from "../app/skill-rules.ts";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the 江海有鱼 entry screen", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>江海有鱼 — 中国本土鱼类探索之旅<\/title>/i);
  assert.match(html, /<h1>江海有鱼<\/h1>/);
  assert.match(html, /出发，认识江海伙伴/);
  assert.match(html, /认一条鱼 · 懂一片水域/);
  assert.match(html, /class="world-scroll"/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|Building your site/i);
});

test("ships selectable fish, distinct skills, and moving reef gameplay", async () => {
  const [page, css, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);

  assert.deepEqual(partners.map(f => f.name), ["中华鲟", "扬子鳄", "大黄鱼", "胭脂鱼", "带鱼", "唐鱼", "虎鲸", "远洋白鳍鲨", "座头鲸", "沧龙"]);
  assert.equal(new Set(partners.map(f => f.skill)).size, partners.length);
  assert.equal(partners.filter(f => f.collection === "中国水域").length, 6);
  assert.equal(partners.find(f => f.id === "alligator").group, "爬行动物");
  for (const partner of partners) assert.ok(partner.source.every(s => new URL(s.url).protocol === "https:") && partner.source.length);
  for (const fish of partners) {
    for (const suffix of [".webp", "-swim.webp"]) {
      const asset = await readFile(new URL(`../public/partners/${fish.id}${suffix}`, import.meta.url));
      assert.equal(asset.toString("ascii", 8, 12), "WEBP");
      if (suffix.includes("swim")) assert.ok(asset.includes(Buffer.from("ANMF")));
    }
  }
  assert.match(page, /className="select-screen"/);
  assert.match(page, /className="world-scroll"/);
  for (const layer of ["light", "current", "particles"]) {
    assert.match(page, new RegExp(`water-motion-${layer}`));
    assert.match(css, new RegExp(`--water-shift-${layer}`));
  }
  assert.match(css, /transform: translate3d\(var\(--water-shift/);
  assert.match(css, /\.habitat-alligator \.skill-motion::before/);
  assert.match(layout, /brand\.name/);
  assert.match(layout, /brand\.description/);
});

test("keeps mobile movement responsive from the first touch", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const neutralOceanInput = page.match(
    /if \(length < OCEAN_POINTER_DEAD_ZONE\) \{([\s\S]*?)\n    \}/,
  )?.[1];

  assert.match(page, /const JOYSTICK_MAX_TRAVEL_RATIO = 0\.22/);
  assert.match(page, /const TOUCH_RESPONSE_EXPONENT = 0\.62/);
  assert.match(page, /Math\.pow\(rawStrength, TOUCH_RESPONSE_EXPONENT\)/);
  assert.ok(neutralOceanInput, "the ocean pointer should have a neutral input zone");
  assert.match(neutralOceanInput, /inputRef\.current = \{ x: 0, y: 0 \}/);
  assert.doesNotMatch(
    neutralOceanInput,
    /releaseStick/,
    "a neutral first touch must stay active so a later drag can trigger movement",
  );
});

test("静水潜伏 protects until the declared duration expires", () => {
  const alligator = partners.find(fish => fish.id === "alligator");
  assert.equal(alligator.skill, "静水潜伏");
  assert.equal(alligator.duration, 2200);
  assert.ok(blocksAttack("alligator", 3199, 1000 + alligator.duration));
  assert.equal(blocksAttack("alligator", 3200, 1000 + alligator.duration), false);
});

test("撞鱼 hits nearby fish in front of the whale in either direction", () => {
  const humpback = partners.find(fish => fish.id === "humpback");
  assert.equal(humpback.skill, "撞鱼");
  assert.equal(humpback.cooldown, 8);
  assert.equal(humpback.duration, 800);
  for (const facing of [-1, 1]) {
    assert.ok(isHumpbackRamHit(-.6 * facing, .3, facing));
    assert.equal(isHumpbackRamHit(.6 * facing, 0, facing), false);
    assert.equal(isHumpbackRamHit(-1 * facing, 0, facing), false);
    assert.equal(isHumpbackRamHit(-.4 * facing, -.95, facing), false);
  }
});

test("银带突袭 affects only visible lower-level fish, including partially visible fish", () => {
  assert.equal(partners.find(fish => fish.id === "hairtail").skill, "银带突袭");
  const fish = { kind: "fish", x: 50, y: 30, level: 1, size: 40 };
  const ocean = { width: 1000, height: 500 };
  const hits = overrides => isWeakerFishOnScreen({ ...fish, ...overrides }, 2, ocean);
  assert.ok(hits({}));
  assert.ok(hits({ x: 101 }));
  for (const other of [{level: 2}, {level: 3}, {x: -3}, {x: 104}, {y: 110}, {kind: "crustacean"}, {kind: "treasure"}]) {
    assert.equal(hits(other), false);
  }
});

test("幻影冲击 sends three pairs along the cast direction and ends at the skill duration", () => {
  const orca = partners.find(fish => fish.id === "orca");
  assert.equal(orca.skill, "幻影冲击");
  for (const [viewWidth, depth] of [[4, 0], [14, 100]]) {
    for (const facing of [-1, 1]) {
      const phantoms = createOrcaPhantoms({ x: 50, y: depth }, facing, viewWidth, 30, orca.duration);
      assert.deepEqual([100, 250, 450].map(t => orcaPhantomSweeps(phantoms, t).length), [2, 4, 6]);
      const sweeps = orcaPhantomSweeps(phantoms, 700, 650);
      assert.ok(sweeps.every(({ fromX, x, y }) => (x - fromX) * facing > 0 && y > 0 && y < 100));
      assert.equal(orcaPhantomSweeps(phantoms, orca.duration).length, 0);
      assert.equal(orcaPhantomSweeps(phantoms, orca.duration + 5, orca.duration - 5).length, 2);
    }
  }
});

test("幻影冲击 protects the orca only during the cast", () => {
  const orca = partners.find(fish => fish.id === "orca");
  const end = 1000 + orca.duration;
  assert.ok(blocksAttack("orca", end - 1, end));
  assert.equal(blocksAttack("orca", end, end), false);
  assert.equal(blocksAttack("sturgeon", end - 1, end), false);
});

test("幻影冲击 hits visible fish of any level along the swept lane", () => {
  const orca = partners.find(fish => fish.id === "orca");
  const viewport = { widthMetres: 12, depthMetres: 30, fishScreenY: 50 };
  for (const facing of [-1, 1]) {
    const phantoms = createOrcaPhantoms({ x: 50, y: 50 }, facing, viewport.widthMetres, viewport.depthMetres, orca.duration);
    const sweeps = orcaPhantomSweeps(phantoms, 180, 0);
    const [{ fromX, x, y }] = sweeps;
    const fish = { kind: "fish", x: (fromX + x) / 2, y };
    for (const level of [1, 4, 25]) {
      const target = { ...fish, level };
      assert.ok(isOrcaPhantomHit(target, sweeps, viewport));
    }
    assert.equal(isOrcaPhantomHit({ ...fish, kind: "treasure" }, sweeps, viewport), false);
    assert.equal(isOrcaPhantomHit({ ...fish, y: y + 10 }, sweeps, viewport), false);
    assert.equal(isOrcaPhantomHit(fish, sweeps, { ...viewport, fishScreenY: -1 }), false);
  }
});

test("growth continues beyond the old cap and changes form after every three gains", () => {
  for (const level of [1, 2, 3, 4, 7, 10, 101, 100001]) {
    assert.equal(growthLevel(levelStart(level)), level);
    assert.equal(growthLevel(levelStart(level + 1) - 1), level);
    assert.equal(growthStage(level + 3), growthStage(level) + 1);
  }
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10].map(growthStage), [0, 0, 1, 1, 2, 2, 3]);
});

test("the swimmer increases in size at early levels and keeps a bounded size at high levels", () => {
  assert.equal(playerSizeScale(1), 1);
  assert.ok(playerSizeScale(2) >= 1.09);
  assert.ok(playerSizeScale(3) > playerSizeScale(2));
  assert.ok(playerSizeScale(4) > playerSizeScale(3));
  assert.ok(playerSizeScale(100001) <= 1.48);
});

test("surface, seabed and angler prey limits", () => {
  assert.ok(screenY(0, 0) > 0);
  assert.ok(screenY(100, 100) < 100);
  assert.deepEqual([1,2,3].map(level => canLure(level,2)), [true,true,false]);
});

test("surface jumps carry both launch directions through a higher arc", () => {
  for (const direction of [-1, 1]) {
    const jump = createSurfaceJump(50, { x: direction * 10, y: -12 }, -direction);
    const launch = surfaceJumpAt(jump, 0);
    const peak = surfaceJumpAt(jump, jump.duration / 2);
    const landing = surfaceJumpAt(jump, jump.duration + .2);
    assert.equal(launch.y, 0);
    assert.ok(-peak.y * DEPTH_METRES / 100 > 1);
    assert.ok(screenY(peak.y, peak.y) > 0);
    assert.equal(peak.verticalSpeed, 0);
    assert.ok((peak.x - launch.x) * direction > 0);
    assert.ok((landing.x - peak.x) * direction > 0);
    assert.ok(landing.verticalSpeed > 0);
    assert.equal(landing.y, 0);
    assert.equal(landing.landed, true);
  }

  const upward = createSurfaceJump(50, { x: 0, y: -16 }, -1);
  const diagonal = createSurfaceJump(50, { x: -12, y: -10 }, -1);
  assert.ok(upward.duration > diagonal.duration);
  assert.ok(upward.horizontalSpeed < 0);
  assert.ok(diagonal.horizontalSpeed < upward.horizontalSpeed);

  const nearEdge = createSurfaceJump(95, { x: 16, y: -16 }, 1);
  assert.ok(surfaceJumpAt(nearEdge, nearEdge.duration / 2).x > 95);
  assert.ok(surfaceJumpAt(nearEdge, nearEdge.duration).x > 100);
});

test("horizontal camera follows in either direction and holds still through a turn", () => {
  let left = 0;
  for (const [player, expectedLeft] of [[24, 0], [60, 0], [1068, 1000], [1030, 1000], [-976, -1000], [-940, -1000]]) {
    left = followHorizontal(player, left);
    assert.equal(left, expectedLeft);
  }
  const jump = createSurfaceJump(-1000, { x: -16, y: -16 }, -1);
  assert.ok(surfaceJumpAt(jump, jump.duration).x < -1000);
});

test("ordinary fish change direction independently and return from the edge", () => {
  const patrol = (phase) => {
    const dt = 1 / 60;
    let x = 80;
    let y = 52;
    let movement = { x: -3, y: 0 };
    const history = [];
    for (let step = 0; step < 360; step++) {
      movement = steerFish(movement, patrolVelocity(4, phase, step * dt, x, y), dt);
      x += movement.x * dt;
      y += movement.y * dt;
      history.push(movement.x);
    }
    assert.ok(history.some(speed => speed > 1));
    assert.ok(history.some(speed => speed < -5));
    assert.ok(x < 80);
    return [x, y];
  };
  assert.notDeepEqual(patrol(1), patrol(4));
  assert.ok(patrolVelocity(4, 0, 2, 110, 50).x < 0);
  assert.ok(patrolVelocity(4, 0, 2, 50, 1).y > 0);
  assert.ok(patrolVelocity(4, 0, 2, 50, 99).y < 0);
});

const newRiverFish = ["topmouthgudgeon", "rosebitterling", "weatherloach", "commoncarp", "yellowcatfish"];
const newSeaFish = ["gizzardshad", "silverpomfret", "yellowcroaker", "blackporgy", "spanishmackerel"];

test("each local fish has a knowledge portrait and an animated sprite", async () => {
  const species = ["anchovy", "crucian", "grasscarp", "jackmackerel", "mullet", "silvercarp", ...newRiverFish, ...newSeaFish];
  for (const id of species) {
    const portrait = await readFile(new URL(`../public/fish/${id}.webp`, import.meta.url));
    const sprite = await readFile(new URL(`../public/fish/${id}-swim.webp`, import.meta.url));
    assert.equal(portrait.toString("ascii", 8, 12), "WEBP", id);
    assert.equal(sprite.toString("ascii", 8, 12), "WEBP");
    assert.ok(sprite.includes(Buffer.from("ANMF")), id);
  }
});

test("ordinary fish keep a shallow screen-space angle through reversals on wide and tall screens", () => {
  for (const aspect of [.5, 1, 2.2]) {
    let velocity = { x: -4, y: .2 };
    for (let i = 0; i < 120; i++) {
      const target = { x: i < 60 ? 3 : -4, y: 8 };
      velocity = limitSwimSlope(steerFish(velocity, target, 1 / 60), aspect, 12);
      const angle = Math.atan2(Math.abs(velocity.y), Math.abs(velocity.x) * aspect * WORLD_VIEW / 100);
      assert.ok(angle <= Math.PI / 15 + 1e-10);
    }
  }
});

test("approach triggers a committed dodge with recovery time and room to turn at the bed", () => {
  const movingLeft = { x: -1, y: 0 };
  const approaching = (previous, time) => evasionOnApproach(previous, time, 4, 0, 96, 1, movingLeft, .5);
  const dodge = approaching(undefined, 100);
  assert.deepEqual(dodge, { start: 100, direction: -1, rise: -1 });
  assert.equal(approaching(dodge, 3800), dodge);
  assert.equal(approaching(dodge, 4100).start, 4100);
  assert.equal(evasionOnApproach(undefined, 100, -4, 0, 96, 1, movingLeft, .5), undefined);
  assert.equal(evasionOnApproach(undefined, 100, 18, 0, 96, 1, movingLeft, .5), undefined);
});


test("common NPC slots spawn animated local fish at every player level and on replacement", async () => {
  const { makeFish, commonFishCount } = await import("../app/game-entities.ts");
  const riverSchool = ["crucian", "silvercarp", "grasscarp", ...newRiverFish.slice(0, 2)];
  const coastalSchool = ["anchovy", "mullet", "jackmackerel", ...newSeaFish.slice(0, 2)];
  for (const [region, roster] of [["zhejiang", riverSchool], ["pearl", riverSchool],
    ["bohai", coastalSchool], ["yellow", coastalSchool], ["east", coastalSchool], ["south", coastalSchool]]) {
    for (const level of [1, 11]) {
      for (let slot = 0; slot < commonFishCount; slot++) {
        const fish = makeFish(slot + 20, slot, 1000, level, region);
        assert.equal(fish.kind, "fish");
        assert.equal(fish.commonSlot, slot);
        assert.equal(fish.species, roster[slot]);
        assert.equal(fish.level, [1, 1, 2, 1, 1][slot]);
        assert.ok(fish.swim.velocity.x < 0);
      }
    }
  }
});

test("the new native fish are present at launch in their waters and roaming replacements use the full roster", async () => {
  const { makeFish, commonFishCount, roamingFishCount } = await import("../app/game-entities.ts");
  const openingCount = commonFishCount + roamingFishCount;
  for (const [region, id] of [["zhejiang", "topmouthgudgeon"], ["east", "gizzardshad"]]) {
    const opener = makeFish(4, 3, 0, 1, region);
    assert.equal(opener.species, id);
    assert.ok(screenY(opener.y, 52) > 0 && screenY(opener.y, 52) < 100, id);
  }
  const spawn = (region, count) => Array.from({ length: count }, (_, index) =>
    makeFish(100 + index * 2, index, 0, 1, region).species);
  for (const region of ["zhejiang", "pearl"]) {
    const opening = spawn(region, openingCount);
    assert.ok(newRiverFish.every(id => opening.includes(id)), region);
    assert.ok(newSeaFish.every(id => !opening.includes(id)), region);
  }
  for (const region of ["bohai", "yellow", "east"]) {
    const opening = spawn(region, openingCount);
    assert.ok(newSeaFish.every(id => opening.includes(id)), region);
    assert.ok(newRiverFish.every(id => !opening.includes(id)), region);
    assert.ok(spawn(region, openingCount + 4).slice(openingCount).includes("whitetip"), region);
  }
  const south = spawn("south", openingCount + 10);
  for (const id of ["gizzardshad", "silverpomfret", "blackporgy"]) assert.ok(south.includes(id));
  for (const id of ["yellowcroaker", "spanishmackerel"]) assert.ok(!south.includes(id));
});

test("predators warn, commit to one strike direction, recover and respect their cooldown", async () => {
  const { predatorAction } = await import("../app/ocean-rules.ts");
  const warning = predatorAction(undefined, 100, 8, 1, .5, 1);
  assert.equal(warning.action, "warn");
  const strike = predatorAction(warning.attack, 700, -8, -1, .5, 1);
  assert.equal(strike.action, "strike");
  assert.ok(strike.velocity.x > 0, "moving past the predator must beat its committed direction");
  assert.ok(strike.velocity.x > warning.velocity.x * 10);
  assert.equal(predatorAction(strike.attack, 1500, -8, -1, .5, 1).action, "recover");
  assert.equal(predatorAction(strike.attack, 3399, -8, -1, .5, 1).action, "recover");
  assert.equal(predatorAction(strike.attack, 3400, -8, -1, .5, 1).action, "warn");
  assert.equal(predatorAction(undefined, 100, 60, 30, .5, 1), undefined);
});
