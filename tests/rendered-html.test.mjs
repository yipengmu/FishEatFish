import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { growthLevel, growthStage, levelStart, screenY, jumpHeight, canLure, evasionOnApproach, WORLD_VIEW, limitSwimSlope, patrolVelocity, steerFish } from "../app/ocean-rules.ts";
import { partners } from "../app/partners.ts";
import { blocksAttack, isWeakerFishOnScreen } from "../app/skill-rules.ts";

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

test("server-renders the finished Fish Eat Fish entry screen", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Fish Eat Fish — 海底寻宝大冒险<\/title>/i);
  assert.match(html, /FISH<\/em> EAT FISH/);
  assert.match(html, /选择水域伙伴/);
  assert.match(html, /吃饼干 · 长大 · 找秘宝/);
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
  assert.match(css, /@keyframes reef-scroll/);
  assert.match(css, /\.habitat-alligator \.skill-motion::before/);
  assert.match(layout, /Fish Eat Fish — 海底寻宝大冒险/);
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

test("银带突袭 affects only visible lower-level fish, including partially visible fish", () => {
  assert.equal(partners.find(fish => fish.id === "hairtail").skill, "银带突袭");
  const fish = { kind: "fish", x: 50, y: 30, level: 1, size: 40 };
  const ocean = { width: 1000, height: 500 };
  const hits = overrides => isWeakerFishOnScreen({ ...fish, ...overrides }, 2, ocean);
  assert.ok(hits({}));
  assert.ok(hits({ x: 101 }));
  for (const other of [{level: 2}, {level: 3}, {x: -3}, {x: 104}, {y: 110}, {kind: "cookie"}, {kind: "treasure"}]) {
    assert.equal(hits(other), false);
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
test("surface, seabed, jump arc and angler prey limits", () => {
  assert.ok(screenY(0, 0) > 0);
  assert.ok(screenY(100, 100) < 100);
  assert.deepEqual([0,.5,1,2].map(jumpHeight), [0,1,0,0]);
  assert.deepEqual([1,2,3].map(level => canLure(level,2)), [true,true,false]);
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

test("each local fish has an animated sprite", async () => {
  for (const id of ["anchovy", "crucian", "grasscarp", "jackmackerel", "mullet", "silvercarp"]) {
    const sprite = await readFile(new URL(`../public/fish/${id}-swim.webp`, import.meta.url));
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
