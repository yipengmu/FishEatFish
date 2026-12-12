"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { partners as FISH_CHOICES, type PlayerFishId } from "./partners";
import { blocksAttack, createOrcaPhantoms, isHumpbackRamHit, isOrcaPhantomHit, isWeakerFishOnScreen, ORCA_PHANTOM_COUNT, orcaPhantomSweeps, type OrcaPhantom } from "./skill-rules";
import { DEPTH_METRES, VIEW_METRES, WORLD_VIEW, followHorizontal, screenY, createSurfaceJump, surfaceJumpAt, growthLevel, growthStage, levelStart, playerSizeScale, evasionOnApproach, limitSwimSlope, patrolVelocity, predatorAction, steerFish } from "./ocean-rules";
import { KnowledgeLibrary } from "./knowledge-library";
import { isLocalFish, speciesProfile, type SpeciesId } from "./fish-archive";
import { RoundDiscovery, SpeciesCard } from "./round-discovery";
import { Waterscape } from "./waterscape";
import { WaterMap } from "./water-map";
import { defaultRegionForPartner, waterRegions, type WaterRegion } from "./water-regions";
import { commonFishCount, fishMotion, makeFish, makeItem, roamingFishCount, WORLD_SPEED_SCALE, type Entity } from "./game-entities";
import QRCode from "qrcode";
import { collectScenery, paintScenery, type SceneryNodes } from "./scenery-camera";
import { createSpaceControl } from "./space-control";
import { brand } from "./brand";

type Stage = "menu" | "select" | "playing" | "paused" | "over" | "won" | "swallowed";
type Snapshot = {
  region: WaterRegion;
  cameraLeft: number;
  player: { x: number; y: number };
  entities: Entity[];
  score: number;
  level: number;
  seenSpecies: string[];
};

type CollectSound = "item" | "fish";

type SkillCast = {
  startedAt: number;
  targets: { x: number; y: number }[];
};

const PLAYER_SPEED = 16;
const PHONE_SPEED_MULTIPLIER = 1.2;
const START_DEPTH = 52;
const JOYSTICK_MAX_TRAVEL_RATIO = 0.22;
const TOUCH_RESPONSE_EXPONENT = 0.62;
const OCEAN_POINTER_DEAD_ZONE = 0.75;
const SKILL_CAST_VISUAL_MS = 1000;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

// Invert the shell's clockwise quarter turn before interpreting a touch.
function gamePoint(event: { clientX: number; clientY: number }, rect: DOMRect, rotated: boolean) {
  return rotated
    ? { x: event.clientY - rect.top, y: rect.right - event.clientX }
    : { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

const Fish = memo(function Fish({
  species = "coral",
  player = false,
  level = 1,
}: {
  species?: "coral" | "lemon";
  player?: SpeciesId | false;
  level?: number;
}) {
  if (player && isLocalFish(player)) {
    return <span className="partner-art local-fish-art" aria-hidden="true"
      style={{
        "--still": `url(/fish/${player}.webp)`,
        "--swim": `url(/fish/${player}-swim.webp)`,
      } as React.CSSProperties} />;
  }
  if (player) {
    const tier = growthStage(level);
    const style = {
      "--still": `url(/partners/${player}.webp)`,
      "--swim": `url(/partners/${player}-swim.webp)`,
      "--accent": `hsl(${(182 + tier * 137.508) % 360} 82% 70%)`,
      "--ribbon-angle": `${(tier * 31) % 180 + 20}deg`,
      "--ribbon-gap": `${24 - 12 * tier / (tier + 4)}%`,
      "--sheen": tier ? .32 + .23 * tier / (tier + 3) : 0,
      "--crest": `${tier ? 2 : 0}px`,
    } as React.CSSProperties;
    return <span className={`partner-art art-${player}`} data-form={tier + 1} style={style} aria-hidden="true"><i /></span>;
  }
  return (
    <span className={`fish-art ${species}`} aria-hidden="true">
      <span className="fish-fin" />
      <span className="fish-stripe stripe-one" />
      <span className="fish-stripe stripe-two" />
      <span className="fish-mark mark-one" />
      <span className="fish-mark mark-two" />
      <span className="fish-eye" />
      <span className="fish-smile" />
    </span>
  );
});

function Treasure({ small = false }: { small?: boolean }) {
  return (
    <span className={`treasure-art ${small ? "small" : ""}`} aria-hidden="true">
      <span className="treasure-glow" />
      <span className="chest-lid" />
      <span className="chest-lock">★</span>
    </span>
  );
}

export default function Home() {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("menu");
  const [snapshot, setSnapshot] = useState<Snapshot>({
    region: "zhejiang",
    cameraLeft: 0,
    player: { x: 24, y: START_DEPTH },
    entities: [],
    score: 0,
    level: 1,
    seenSpecies: [],
  });
  const [bestScore, setBestScore] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [guideVisible, setGuideVisible] = useState(false);
  const [levelFlash, setLevelFlash] = useState<{ level: number }>();
  const [catchNotice, setCatchNotice] = useState<{ species: SpeciesId; level: number; expiresAt: number }>();
  type Bite = { id: number; species: SpeciesId; dx: number; dy: number; facing: number; common: boolean };
  const [bites, setBites] = useState<Bite[]>([]);
  const lastCollectedFish = useRef<SpeciesId | undefined>(undefined);
  const [treasureSpecies, setTreasureSpecies] = useState<SpeciesId>("anchovy");
  const [shareUrl, setShareUrl] = useState("");
  const [selectedFish, setSelectedFish] = useState<PlayerFishId>("sturgeon");
  const [splash, setSplash] = useState<{ time: number; x: number; landing: boolean }>();
  const [skillClock, setSkillClock] = useState(0);
  const [skillCooldownEnd, setSkillCooldownEnd] = useState(0);
  const [skillActiveUntil, setSkillActiveUntil] = useState(0);
  const [skillCast, setSkillCast] = useState<SkillCast | null>(null);
  const [skillMessage, setSkillMessage] = useState("");

  const [whaleHealth, setWhaleHealth] = useState(2);
  const healthRef = useRef(2);
  const lastHitRef = useRef(-Infinity);
  const rammedFishRef = useRef(new Set<number>());
  const gameTime = useRef(0);
  const [attacker, setAttacker] = useState<SpeciesId>();
  const [discoveries, setDiscoveries] = useState<string[]>([]);

  const experience = useRef<Partial<Record<PlayerFishId, number>>>({});
  const [growthBook, setGrowthBook] = useState<Partial<Record<PlayerFishId, number>>>({});
  const [previewNext, setPreviewNext] = useState(false);
  const surfaceJumpRef = useRef<(ReturnType<typeof createSurfaceJump> & { startedAt: number }) | null>(null);
  const facing = useRef(1);
  const pitch = useRef(0);
  const depthLabel = useRef<HTMLSpanElement | null>(null);

  const stageRef = useRef<Stage>(stage);
  const regionRef = useRef<WaterRegion>(snapshot.region);
  const playerRef = useRef({ x: 24, y: START_DEPTH });
  const cameraLeftRef = useRef(0);
  const entitiesRef = useRef<Entity[]>([]);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const inputRef = useRef({ x: 0, y: 0 });
  const seenRef = useRef(new Set<SpeciesId>());
  const lastFrameRef = useRef(0);
  const nextIdRef = useRef(20);
  const nextRoamingFishRef = useRef(commonFishCount + roamingFishCount);
  const treasureRef = useRef(false);
  const guideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanRef = useRef<HTMLElement | null>(null);
  const sceneryNodesRef = useRef<SceneryNodes | null>(null);
  const mobileRenderingRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const playerElementRef = useRef<HTMLDivElement | null>(null);
  const playerBodyRef = useRef<HTMLSpanElement | null>(null);
  const phantomElementsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const orcaChargeRef = useRef<{ startedAt: number; facing: number; phantoms: OrcaPhantom[] } | null>(null);
  const biteAnimationRef = useRef<Animation | null>(null);
  const entityElementsRef = useRef(new Map<number, HTMLDivElement>());
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const rotatedRef = useRef(false);
  const speedMultiplierRef = useRef(1);
  const oceanSizeRef = useRef({ width: 0, height: 0 });
  const activeOceanPointerRef = useRef<number | null>(null);
  const activeJoystickPointerRef = useRef<number | null>(null);
  const selectedFishRef = useRef<PlayerFishId>("sturgeon");
  const skillCooldownEndRef = useRef(0);
  const skillActiveUntilRef = useRef(0);
  const skillMessageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const stored = Number(localStorage.getItem("fish-eat-fish-best") || 0);
      for (const fish of FISH_CHOICES) {
        const xp = Number(localStorage.getItem(`fish-xp-${fish.id}`));
        experience.current[fish.id] = Number.isSafeInteger(xp) && xp >= 0 ? xp : 0;
      }
      setGrowthBook({ ...experience.current });
      setBestScore(stored);
      try {
        const saved = JSON.parse(localStorage.getItem("fish-field-guide") ?? "[]");
        if (Array.isArray(saved)) setDiscoveries(saved.filter((id): id is string => typeof id === "string"));
      } catch { /* The guide starts empty if saved data is unavailable. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setShareUrl(window.location.href);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (stage !== "menu" || !shareUrl || !qrCanvasRef.current) return;

    QRCode.toCanvas(qrCanvasRef.current, shareUrl, {
      width: 152,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#07577d",
        light: "#ffffff",
      },
    });
  }, [shareUrl, stage]);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    if (stage !== "playing") return;
    const timer = window.setInterval(() => setSkillClock(gameTime.current), 100);
    return () => window.clearInterval(timer);
  }, [stage]);

  const getAudioContext = useCallback(() => {
    const AudioConstructor = window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioConstructor) return null;

    if (!audioContextRef.current || audioContextRef.current.state === "closed") {
      audioContextRef.current = new AudioConstructor();
    }
    if (audioContextRef.current.state === "suspended") {
      void audioContextRef.current.resume().catch(() => {});
    }
    return audioContextRef.current;
  }, []);

  const playTone = useCallback(
    (frequency: number, duration = 0.08) => {
      if (!soundOn) return;
      try {
        const context = getAudioContext();
        if (!context) return;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.05, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + duration);
      } catch {
        // Sound is optional; the game stays fully playable without it.
      }
    },
    [getAudioContext, soundOn],
  );

  const splashAt = useCallback((landing: boolean, x: number, time: number) => {
    setSplash({ landing, x, time });
    if (!soundOn) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const duration = landing ? .32 : .17;
      const buffer = ctx.createBuffer(1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const t = ctx.currentTime;
      filter.frequency.setValueAtTime(landing ? 1800 : 950, t);
      filter.frequency.exponentialRampToValueAtTime(landing ? 310 : 3200, t + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.001, t);
      gain.gain.exponentialRampToValueAtTime(landing ? .4 : .25, t + .012);
      gain.gain.exponentialRampToValueAtTime(.001, t + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch { /* The visible splash also works with audio unavailable. */ }
  }, [getAudioContext, soundOn]);

  const playCollectSound = useCallback(
    (kind: CollectSound, level = 1) => {
      if (!soundOn) return;

      try {
        const context = getAudioContext();
        if (!context) return;
        const now = context.currentTime;
        const master = context.createGain();
        master.gain.value = 0.65;
        master.connect(context.destination);

        if (kind === "item") {
          const crunch = context.createBufferSource();
          const buffer = context.createBuffer(1, context.sampleRate * 0.055, context.sampleRate);
          const noise = buffer.getChannelData(0);
          for (let index = 0; index < noise.length; index += 1) {
            noise[index] = (Math.random() * 2 - 1) * (1 - index / noise.length);
          }
          crunch.buffer = buffer;

          const crunchFilter = context.createBiquadFilter();
          crunchFilter.type = "highpass";
          crunchFilter.frequency.value = 1700;
          const crunchGain = context.createGain();
          crunchGain.gain.setValueAtTime(0.18, now);
          crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          crunch.connect(crunchFilter);
          crunchFilter.connect(crunchGain);
          crunchGain.connect(master);
          crunch.start(now);
          crunch.stop(now + 0.055);

          const chime = context.createOscillator();
          const chimeGain = context.createGain();
          chime.type = "triangle";
          chime.frequency.setValueAtTime(620, now);
          chime.frequency.exponentialRampToValueAtTime(420, now + 0.12);
          chimeGain.gain.setValueAtTime(0.13, now);
          chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          chime.connect(chimeGain);
          chimeGain.connect(master);
          chime.start(now);
          chime.stop(now + 0.12);
        } else {
          const pop = context.createOscillator();
          const popGain = context.createGain();
          pop.type = "sine";
          pop.frequency.setValueAtTime(360 + level * 25, now);
          pop.frequency.exponentialRampToValueAtTime(760 + level * 45, now + 0.16);
          popGain.gain.setValueAtTime(0.001, now);
          popGain.gain.exponentialRampToValueAtTime(0.2, now + 0.018);
          popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          pop.connect(popGain);
          popGain.connect(master);
          pop.start(now);
          pop.stop(now + 0.16);

          const bubble = context.createOscillator();
          const bubbleGain = context.createGain();
          bubble.type = "triangle";
          bubble.frequency.setValueAtTime(820 + level * 35, now + 0.045);
          bubble.frequency.exponentialRampToValueAtTime(1120 + level * 45, now + 0.19);
          bubbleGain.gain.setValueAtTime(0.001, now);
          bubbleGain.gain.setValueAtTime(0.11, now + 0.045);
          bubbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          bubble.connect(bubbleGain);
          bubbleGain.connect(master);
          bubble.start(now + 0.045);
          bubble.stop(now + 0.19);
        }
      } catch {
        // Sound is optional; the game stays fully playable without it.
      }
    },
    [getAudioContext, soundOn],
  );

  const playBackgroundMusic = useCallback(
    (restart = false) => {
      if (!soundOn) return;
      const music = musicRef.current;
      if (!music) return;

      music.volume = 0.32;
      music.loop = true;
      if (restart) music.currentTime = 0;
      void music.play().catch(() => {
        // Browsers may block autoplay if the start event was interrupted.
      });
    },
    [soundOn],
  );

  const pauseBackgroundMusic = useCallback((reset = false) => {
    const music = musicRef.current;
    if (!music) return;

    music.pause();
    if (reset) music.currentTime = 0;
  }, []);

  const requestFullscreen = useCallback(() => {
    const element = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const request = element.requestFullscreen?.bind(element) ??
      element.webkitRequestFullscreen?.bind(element);

    if (!request || document.fullscreenElement) return;

    try {
      const result = request();
      if (result && "catch" in result) void result.catch(() => {});
    } catch {
      // Fullscreen is best-effort; mobile browsers differ in support.
    }
  }, []);

  const syncSnapshot = useCallback(() => {
    setSnapshot({
      region: regionRef.current,
      cameraLeft: cameraLeftRef.current,
      player: { ...playerRef.current },
      entities: [...entitiesRef.current],
      score: scoreRef.current,
      level: levelRef.current,
      seenSpecies: Array.from(seenRef.current),
    });
  }, []);

  const paintFrame = useCallback((entities = entitiesRef.current) => {
    const ocean = oceanRef.current;
    if (!ocean) return;

    const width = oceanSizeRef.current.width || ocean.clientWidth;
    const height = oceanSizeRef.current.height || ocean.clientHeight;
    if (!width || !height) return;

    const cameraLeft = cameraLeftRef.current;
    const depth = playerRef.current.y;
    if (sceneryNodesRef.current) {
      paintScenery(sceneryNodesRef.current, width, height, cameraLeft, depth, mobileRenderingRef.current, reducedMotionRef.current);
    }
    const depthText = depth < 0 ? "跃出水面" : `水深 ${(depth * DEPTH_METRES / 100).toFixed(1)} 米`;
    if (depthLabel.current && depthLabel.current.textContent !== depthText) {
      depthLabel.current.textContent = depthText;
    }
    playerElementRef.current?.style.setProperty("--facing", String(facing.current));
    const mudWake = clamp((depth - 84) / 12, 0, 1) * Math.min(1, Math.hypot(inputRef.current.x, inputRef.current.y));
    playerElementRef.current?.style.setProperty("--mud-wake", mudWake.toFixed(2));
    playerElementRef.current?.style.setProperty("--pitch", `${pitch.current}deg`);
    const move = (element: HTMLElement | null, x: number, y: number) => {
      if (!element) return;
      element.style.left = "0px";
      element.style.top = "0px";
      element.style.transform = `translate3d(${((x - cameraLeft) / 100) * width}px, ${screenY(y, depth) * height / 100}px, 0) translate(-50%, -50%)`;
    };

    move(playerElementRef.current, playerRef.current.x, playerRef.current.y);
    const charge = orcaChargeRef.current;
    if (charge && phantomElementsRef.current.length) {
      const sweeps = orcaPhantomSweeps(charge.phantoms, gameTime.current - charge.startedAt);
      for (const element of phantomElementsRef.current) {
        element?.style.setProperty("opacity", "0");
      }
      for (const { index, x, y, opacity } of sweeps) {
        const element = phantomElementsRef.current[index];
        if (!element) continue;
        move(element, x, y);
        element.style.setProperty("--phantom-facing", String(charge.facing));
        element.style.opacity = String(opacity);
      }
    }
    for (const entity of entities) {
      const element = entityElementsRef.current.get(entity.id) ?? null;
      if (!element) continue;
      const visible = Math.abs(entity.x - cameraLeft - 50) < 85 &&
        screenY(entity.y, depth) > -35 && screenY(entity.y, depth) < 135;
      if (element.hidden === visible) element.hidden = !visible;
      if (!visible) continue;
      move(element, entity.x, entity.y);
      if (entity.swim && element) {
        if (element.dataset.action !== entity.action) element.dataset.action = entity.action;
        element.style.setProperty("--npc-facing", String(entity.swim.facing));
        element.style.setProperty("--npc-pitch", `${entity.swim.pitch.toFixed(1)}deg`);
      }
    }
  }, []);

  // Conditional scenery and transient effects can mount after the frame that
  // requested them. Synchronize before paint to avoid a one-frame camera jump.
  useLayoutEffect(() => {
    if (oceanRef.current) sceneryNodesRef.current = collectScenery(oceanRef.current);
    paintFrame();
  });

  const paintStick = useCallback((next: { x: number; y: number }) => {
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform =
        `translate3d(${next.x * 40}%, ${next.y * 40}%, 0)`;
    }
  }, []);

  useEffect(() => {
    const measure = () => {
      const ocean = oceanRef.current;
      if (!ocean) return;
      rotatedRef.current = getComputedStyle(ocean).getPropertyValue("--quarter-turn").trim() === "1";
      mobileRenderingRef.current = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
      reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      speedMultiplierRef.current = window.matchMedia("(pointer: coarse)").matches &&
        Math.min(ocean.clientWidth, ocean.clientHeight) <= 600 ? PHONE_SPEED_MULTIPLIER : 1;
      oceanSizeRef.current = { width: ocean.clientWidth, height: ocean.clientHeight };
      paintFrame();
    };

    measure();
    // Menu pages use the device orientation; gameplay can rotate the shell
    // without a window resize. Remeasure that coordinate system change too.
    const observer = new ResizeObserver(measure);
    if (oceanRef.current) observer.observe(oceanRef.current);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("orientationchange", measure, { passive: true });
    window.visualViewport?.addEventListener("resize", measure, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [paintFrame]);

  const gainExperience = useCallback((points: number) => {
    const id = selectedFishRef.current;
    const key = `fish-xp-${id}`;
    let xp = experience.current[id] ?? 0;
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(saved)) xp = Math.max(saved, xp);
      localStorage.setItem(key, String(xp + points));
    } catch { /* Keep the current session playable without storage. */ }
    experience.current[id] = xp + points;
    setGrowthBook({ ...experience.current });
    levelRef.current = growthLevel(xp + points);
  }, []);

  const finishGame = useCallback(
    (result: "over" | "won") => {
      const finalScore = result === "won" ? scoreRef.current + 500 : scoreRef.current;
      scoreRef.current = finalScore;
      if (result === "won") {
        gainExperience(500);
        setTreasureSpecies(lastCollectedFish.current ?? (waterRegions[regionRef.current].habitat === "river" ? "silvercarp" : "anchovy"));
      }
      const nextBest = Math.max(bestScore, finalScore);
      setBestScore(nextBest);
      localStorage.setItem("fish-eat-fish-best", String(nextBest));
      stageRef.current = result;
      setStage(result);
      const id = selectedFishRef.current;
      setDiscoveries(previous => {
        const next = Array.from(new Set([...previous, id]));
        try { localStorage.setItem("fish-field-guide", JSON.stringify(next)); } catch { /* Session-only guide. */ }
        return next;
      });
      playTone(result === "won" ? 880 : 140, result === "won" ? 0.45 : 0.25);
      syncSnapshot();
    },
    [bestScore, gainExperience, playTone, syncSnapshot],
  );

  useEffect(() => {
    if (stage !== "swallowed") return;
    const timer = window.setTimeout(() => finishGame("over"), 520);
    return () => window.clearTimeout(timer);
  }, [stage, finishGame]);

  useEffect(() => {
    const bite = biteAnimationRef.current;
    if (stage === "paused") bite?.pause();
    if (stage === "playing" && bite?.playState === "paused") bite.play();
    if (stage === "swallowed") bite?.cancel();
  }, [stage]);

  const resetGame = useCallback((region: WaterRegion) => {
    requestFullscreen();
    regionRef.current = region;
    const now = 0;
    gameTime.current = now;
    healthRef.current = 2;
    setWhaleHealth(2);
    setAttacker(undefined);
    lastCollectedFish.current = undefined;
    setCatchNotice(undefined);
    setBites([]);
    for (const element of entityElementsRef.current.values()) element.removeAttribute("data-feeding");
    biteAnimationRef.current?.cancel();
    lastHitRef.current = -Infinity;
    playerRef.current = { x: 24, y: START_DEPTH };
    cameraLeftRef.current = 0;
    scoreRef.current = 0;
    levelRef.current = growthLevel(experience.current[selectedFish] ?? 0);
    surfaceJumpRef.current = null;
    setSplash(undefined);
    facing.current = 1;
    pitch.current = 0;
    seenRef.current = new Set();
    treasureRef.current = false;
    selectedFishRef.current = selectedFish;
    skillCooldownEndRef.current = 0;
    skillActiveUntilRef.current = 0;
    orcaChargeRef.current = null;
    nextIdRef.current = 20;
    nextRoamingFishRef.current = commonFishCount + roamingFishCount;
    entitiesRef.current = Array.from({ length: nextRoamingFishRef.current }, (_, index) =>
      makeFish(index + 1, index, now, levelRef.current, region),
    );
    if (selectedFish === "minnow") {
      entitiesRef.current.push(makeItem(nextIdRef.current++, "crustacean", now), makeItem(nextIdRef.current++, "crustacean", now));
    }
    if (selectedFish === "mosasaur") {
      entitiesRef.current.push({ ...makeItem(nextIdRef.current++, "rock", now), x: 40, y: 54, size: 48 });
    }
    inputRef.current = { x: 0, y: 0 };
    paintStick({ x: 0, y: 0 });
    setLevelFlash(undefined);
    setSkillClock(now);
    setSkillCooldownEnd(0);
    setSkillActiveUntil(0);
    setSkillCast(null);
    setSkillMessage("");
    setGuideVisible(true);
    if (guideTimerRef.current) clearTimeout(guideTimerRef.current);
    guideTimerRef.current = setTimeout(() => setGuideVisible(false), 5200);
    lastFrameRef.current = performance.now();
    stageRef.current = "playing";
    setStage("playing");
    syncSnapshot();
    playBackgroundMusic(true);
    playTone(520, 0.12);
  }, [paintStick, playBackgroundMusic, playTone, requestFullscreen, selectedFish, syncSnapshot]);

  const activateSkill = useCallback(() => {
    if (stageRef.current !== "playing") return;
    const now = gameTime.current + Math.max(0, performance.now() - lastFrameRef.current);
    if (now < skillCooldownEndRef.current || surfaceJumpRef.current !== null) return;

    const fish = FISH_CHOICES.find((item) => item.id === selectedFishRef.current) ?? FISH_CHOICES[0];
    skillCooldownEndRef.current = now + fish.cooldown * 1000;
    setSkillCooldownEnd(skillCooldownEndRef.current);
    setSkillClock(now);
    setSkillMessage(`${fish.skill}！`);
    if (skillMessageTimerRef.current) clearTimeout(skillMessageTimerRef.current);
    skillMessageTimerRef.current = setTimeout(() => setSkillMessage(""), 1300);

    skillActiveUntilRef.current = now + fish.duration;
    setSkillActiveUntil(skillActiveUntilRef.current);
    const player = playerRef.current;
    const targets: SkillCast["targets"] = [];
    if (fish.id === "hairtail") {
      const ocean = oceanSizeRef.current;
      entitiesRef.current = entitiesRef.current.filter(entity => {
        const size = entityElementsRef.current.get(entity.id)?.offsetWidth || ocean.height / VIEW_METRES;
        const visibleFish = { ...entity, size, x: entity.x - cameraLeftRef.current, y: screenY(entity.y, player.y) };
        if (!isWeakerFishOnScreen(visibleFish, levelRef.current, ocean)) return true;
        targets.push({ x: entity.x, y: entity.y });
        return false;
      });
      setSkillMessage(`银带突袭 · 清除 ${targets.length} 条低等级鱼`);
    } else if (fish.id === "sucker") {
      for (let i = 0; i < 3; i++) {
        const location = {
          x: player.x + facing.current * (5 + i * 4), y: clamp(player.y + (i - 1) * 6, 12, 86),
        };
        targets.push(location);
        entitiesRef.current.push({ ...makeItem(nextIdRef.current++, "crustacean", now), ...location });
      }
    } else if (fish.id === "croaker") {
      entitiesRef.current = entitiesRef.current.map(entity => {
        if (entity.kind !== "fish" || !entity.species || Math.hypot(entity.x - player.x, entity.y - player.y) > 32) return entity;
        seenRef.current.add(entity.species);
        targets.push({ x: entity.x, y: entity.y });
        return { ...entity, x: entity.x + (entity.x >= player.x ? 10 : -10) };
      });
      setSkillMessage(targets.length ? `声波推开了 ${targets.length} 条鱼` : "周围没有鱼，向鱼群游近些");
    } else if (fish.id === "orca") {
      setGuideVisible(false);
      const { width, height } = oceanSizeRef.current;
      const direction = Math.abs(inputRef.current.x) > .05 ? Math.sign(inputRef.current.x) : facing.current;
      orcaChargeRef.current = {
        startedAt: now,
        facing: direction,
        phantoms: createOrcaPhantoms(player, direction, VIEW_METRES * Math.max(1, width) / Math.max(1, height), DEPTH_METRES, fish.duration),
      };
    } else if (fish.id === "humpback") {
      rammedFishRef.current.clear();
      const horizontal = inputRef.current.x;
      if (Math.abs(horizontal) > .05) facing.current = Math.sign(horizontal);
    } else if (fish.id === "mosasaur") {
      entitiesRef.current = entitiesRef.current.map(entity => {
        if (entity.kind !== "rock" || Math.hypot(entity.x - player.x, entity.y - player.y) > 28) return entity;
        targets.push({ x: entity.x, y: entity.y });
        return { ...entity, kind: "fossil", x: player.x, y: player.y };
      });
      setSkillMessage(targets.length ? "发现化石！" : "靠近碎石再摆尾");
    }
    setSkillCast({ startedAt: now, targets });
    playTone(540, 0.18);
    syncSnapshot();
  }, [playTone, syncSnapshot]);

  useEffect(() => {
    if (stage === "playing" && soundOn) {
      playBackgroundMusic();
      return;
    }

    pauseBackgroundMusic(stage !== "paused");
  }, [pauseBackgroundMusic, playBackgroundMusic, soundOn, stage]);

  useEffect(() => {
    let animationId = 0;

    const frame = (wallTime: number) => {
      animationId = requestAnimationFrame(frame);
      if (stageRef.current !== "playing") {
        lastFrameRef.current = wallTime;
        return;
      }

      const elapsed = Math.max(0, wallTime - lastFrameRef.current);
      gameTime.current += elapsed;
      const now = gameTime.current;
      const dt = Math.min(0.035, elapsed / 1000);
      const role = selectedFishRef.current;
      const active = now < skillActiveUntilRef.current;
      const attackBlocked = blocksAttack(role, now, skillActiveUntilRef.current);
      lastFrameRef.current = wallTime;
      const input = inputRef.current;
      const sprint = role === "sturgeon" && active;
      const ramming = role === "humpback" && active;
      const current = role === "whitetip" && !active && playerRef.current.y > 36 && playerRef.current.y < 66 ? -6 : 0;
      const speed = PLAYER_SPEED * fishMotion[role].pace * speedMultiplierRef.current * (sprint || ramming ? 2.6 : 1);
      const horizontal = ramming || (sprint && !input.x && !input.y) ? facing.current : input.x;
      const vertical = ramming ? 0 : input.y;
      const swimmer = playerRef.current;
      const jump = surfaceJumpRef.current;
      if (jump) {
        const position = surfaceJumpAt(jump, (now - jump.startedAt) / 1000);
        swimmer.x = position.x;
        swimmer.y = position.y;
        const { width, height } = oceanSizeRef.current;
        const tangent = Math.atan2(position.verticalSpeed * height / WORLD_VIEW, Math.abs(jump.horizontalSpeed) * width / 100);
        pitch.current = clamp(tangent * 180 / Math.PI, -55, 55);
        if (position.landed) {
          surfaceJumpRef.current = null;
          splashAt(true, swimmer.x, now);
          swimmer.y = 1;
        }
      } else {
        const previousDepth = swimmer.y;
        if (Math.abs(horizontal) > .05) facing.current = Math.sign(horizontal);
        const velocity = { x: horizontal * speed + current, y: vertical * speed };
        swimmer.x += velocity.x * dt;
        swimmer.y = clamp(swimmer.y + velocity.y * dt, 0, 100);
        const diveAngle = clamp((swimmer.y - previousDepth) / Math.max(.001, dt), -28, 28);
        pitch.current += (diveAngle - pitch.current) * Math.min(1, dt * 9);
        if (swimmer.y === 0 && vertical < 0) {
          const launch = createSurfaceJump(swimmer.x, velocity, facing.current);
          facing.current = Math.sign(launch.horizontalSpeed) || facing.current;
          surfaceJumpRef.current = { ...launch, startedAt: now };
          splashAt(false, swimmer.x, now);
        }
      }
      const cameraLeft = followHorizontal(swimmer.x, cameraLeftRef.current);
      cameraLeftRef.current = cameraLeft;
      const airborne = surfaceJumpRef.current !== null;

      let collectedScore = 0;
      let caughtFish: { species: SpeciesId; level: number } | undefined;
      const mouthful: Bite[] = [];
      let eatenBy: SpeciesId | undefined;
      let won = false;
      let presentationChanged = false;
      const player = playerRef.current;
      const ramTargets: SkillCast["targets"] = [];
      const charge = orcaChargeRef.current;
      const phantomSweeps = charge
        ? orcaPhantomSweeps(charge.phantoms, now - charge.startedAt, now - charge.startedAt - elapsed)
        : [];

      const nextEntities: Entity[] = [];
      for (const entity of entitiesRef.current) {
        if (entity.kind === "crustacean" && role === "sucker" && !active) {
          presentationChanged = true;
          continue;
        }
        let next = {
          ...entity,
          x: entity.x + entity.vx * dt,
          y: entity.y + Math.sin(now / 680 + entity.phase) * dt * 1.8,
        };

        if (next.kind === "fish" && next.species && entity.swim) {
          if (next.commonSlot === undefined && now >= next.familiarAt && !seenRef.current.has(next.species)) {
            seenRef.current.add(next.species);
            presentationChanged = true;
          }
          const unknown = next.commonSlot === undefined && !seenRef.current.has(next.species);
          const dangerous = next.level > levelRef.current || unknown;
          const dx = player.x - entity.x;
          const dy = player.y - entity.y;
          const distance = Math.hypot(dx, dy);
          const age = entity.swim.age + dt;
          const motion = fishMotion[next.species];
          let target = patrolVelocity(-entity.vx, entity.phase, age / motion.beat, entity.x - cameraLeft, entity.y);
          const { width, height } = oceanSizeRef.current;
          const aspect = width / Math.max(1, height);
          const slopeScale = aspect * WORLD_VIEW / 100;
          const advanced = entity.alertSwimmer;
          const canReact = !airborne && !(role === "alligator" && active);
          const hunt = canReact && next.level > levelRef.current
            ? predatorAction(next.attack, now, dx, dy, slopeScale, motion.pace) : undefined;
          next.attack = hunt?.attack;
          next.action = hunt?.action ?? "patrol";
          if (!dangerous && canReact) {
            next.dodge = evasionOnApproach(next.dodge, now, dx, dy, entity.y, entity.swim.facing,
              { x: horizontal, y: vertical }, slopeScale);
          }
          if (hunt) {
            target = hunt.velocity ?? { x: target.x * .6, y: target.y * .6 };
          } else if (!dangerous && canReact && next.dodge && now - next.dodge.start < 760) {
            next.action = "flee";
            const burst = -entity.vx * (advanced ? 2.6 : 1.85);
            target = { x: next.dodge.direction * burst, y: next.dodge.rise * burst * slopeScale * .5 };
          } else if (canReact && dangerous && distance < 38 && distance > .1) {
            const chase = -entity.vx * (unknown ? .85 : 1.45);
            target = { x: dx / distance * chase, y: dy / distance * chase };
          }
          const steered = steerFish(entity.swim.velocity, target, dt);
          const velocity = limitSwimSlope(steered, aspect, hunt?.action === "strike" ? 42 : advanced ? 25 : 12);
          const swimFacing = Math.abs(velocity.x) > .65 ? Math.sign(velocity.x) : entity.swim.facing;
          const angle = Math.atan2(velocity.y * height / WORLD_VIEW, Math.max(.5, Math.abs(velocity.x)) * width / 100);
          const tilt = swimFacing * clamp(angle * 180 / Math.PI, -27, 27);
          next = {
            ...next,
            x: entity.x + velocity.x * dt,
            y: entity.y + velocity.y * dt,
            swim: { age, velocity, facing: swimFacing, pitch: entity.swim.pitch + (tilt - entity.swim.pitch) * Math.min(1, dt * 9) },
          };
        }

        next.y = clamp(next.y, .8, 99.2);
        const screenX = next.x - cameraLeft;
        if (screenX < -24 || screenX > 124) {
          next = {
            ...next,
            x: cameraLeft + (screenX < 0 ? 104 + Math.random() * 16 : -4 - Math.random() * 16),
            y: 14 + Math.random() * 72,
            dodge: undefined, attack: undefined, action: "patrol",
            phase: next.swim ? Math.random() * 6 : next.phase,
            swim: next.swim && { age: 0, velocity: { x: next.vx, y: 0 }, facing: -1, pitch: 0 },
            familiarAt:
              next.kind === "fish"
                ? now + 1800 + Math.random() * 1600
                : now,
          };
        }

        const dx = player.x - next.x;
        const dy = player.y - next.y;
        const {width, height} = oceanSizeRef.current;
        const widthMetres = VIEW_METRES * width / Math.max(1, height);
        const dxMetres = dx * widthMetres / 100;
        const dyMetres = dy * DEPTH_METRES / 100;
        const distance = Math.hypot(dxMetres, dyMetres);
        const hitRadius = next.kind === "treasure" ? .9 : .65;
        const filtering = role === "minnow" && active && next.kind === "crustacean" && dxMetres * facing.current <= 0 && Math.abs(dxMetres) < 3 && Math.abs(dyMetres) < 1;
        if (!airborne && ramming && next.kind === "fish") {
          if (rammedFishRef.current.has(next.id)) {
            nextEntities.push(next);
            continue;
          }
          if (isHumpbackRamHit(dxMetres, dyMetres, facing.current)) {
            rammedFishRef.current.add(next.id);
            ramTargets.push({ x: next.x, y: next.y });
            const knockbackMetres = 1.8;
            const knockback = knockbackMetres * 100 * height / Math.max(1, VIEW_METRES * width);
            nextEntities.push({ ...next, x: next.x + facing.current * knockback });
            continue;
          }
        }
        const fishCanBeCaught = next.kind === "fish" && next.species !== undefined && next.level <= levelRef.current &&
          (next.commonSlot !== undefined || seenRef.current.has(next.species));
        const phantomCaughtFish = phantomSweeps.length > 0 && isOrcaPhantomHit(next, phantomSweeps, {
          cameraLeft, widthMetres, depthMetres: DEPTH_METRES, fishScreenY: screenY(next.y, player.y),
        });
        const playerContact = !airborne && (distance < hitRadius || filtering);
        if (playerContact || phantomCaughtFish) {
          if (next.kind === "rock") {
            player.x = next.x + (dx >= 0 ? hitRadius : -hitRadius);
          }
          if (next.kind === "fossil" || next.kind === "crustacean") {
            collectedScore += 30;
            playCollectSound("item");
            continue;
          }
          if (next.kind === "treasure") {
            won = true;
            continue;
          }
          if (next.kind === "fish" && next.species) {
            if (!phantomCaughtFish && !fishCanBeCaught) {
              if (attackBlocked) {
                nextEntities.push(next);
                continue;
              }
              if (role === "humpback" && now - lastHitRef.current < 1200) {
                nextEntities.push(next);
                continue;
              }
              if (role === "humpback" && healthRef.current > 1) {
                healthRef.current--;
                setWhaleHealth(healthRef.current);
                lastHitRef.current = now;
                nextEntities.push({ ...next, x: next.x + 12 });
                continue;
              }
              eatenBy = next.species;
              const side = dx >= 0 ? 1 : -1;
              if (next.swim) next.swim = { ...next.swim, facing: side };
              nextEntities.push(next);
              const predator = entityElementsRef.current.get(next.id);
              const mouthX = -dx * width / 100 + side * (predator?.offsetWidth ?? 0) * .3;
              playerElementRef.current?.style.setProperty("--loss-x", `${mouthX}px`);
              playerElementRef.current?.style.setProperty("--loss-y", `${-dy * height / WORLD_VIEW}px`);
              predator?.setAttribute("data-feeding", "true");
              nextEntities.push(...entitiesRef.current.slice(entitiesRef.current.indexOf(entity) + 1));
              break;
            }
            caughtFish = { species: next.species, level: next.level };
            if (playerContact && fishCanBeCaught) mouthful.push({ id: next.id, species: next.species,
              dx: -dx, dy: -dy, facing: next.swim?.facing ?? -1, common: next.commonSlot !== undefined });
            lastCollectedFish.current = next.species;
            seenRef.current.add(next.species);
            collectedScore += next.commonSlot !== undefined ? 30 : 45 + Math.min(next.level, 4) * 35;
            playCollectSound("fish", Math.min(next.level, 4));
            continue;
          }
        }

        nextEntities.push(next);
      }

      if (ramTargets.length) {
        setSkillCast(cast => cast && { ...cast, targets: [...cast.targets, ...ramTargets] });
        setSkillMessage(`撞开了 ${rammedFishRef.current.size} 条鱼`);
        playTone(300, 0.12);
      }
      if (eatenBy) {
        setAttacker(eatenBy);
        entitiesRef.current = nextEntities;
        paintFrame(nextEntities);
        syncSnapshot();
        stageRef.current = "swallowed";
        setStage("swallowed");
        return;
      }
      if (caughtFish) {
        setCatchNotice({ ...caughtFish, expiresAt: now + 4400 });
        const body = playerBodyRef.current;
        const previousBite = biteAnimationRef.current;
        if (mouthful.length) setBites(previous => [...previous, ...mouthful]);
        if (mouthful.length && body && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const startPose = previousBite?.playState === "running" ? getComputedStyle(body).transform : "none";
          previousBite?.cancel();
          biteAnimationRef.current = body.animate([
            { transform: startPose, easing: "ease-out" },
            { transform: "scale(.91, 1.13)", offset: .24, easing: "ease-in-out" },
            { transform: "scale(1.06, .97)", offset: .58, easing: "ease-out" },
            { transform: "none" },
          ], 360);
        }
      }

      if (collectedScore > 0) {
        scoreRef.current += collectedScore;
        const previousLevel = levelRef.current;
        gainExperience(collectedScore);
        if (levelRef.current > previousLevel) {
          setLevelFlash({ level: levelRef.current });
          if (levelTimerRef.current) clearTimeout(levelTimerRef.current);
          levelTimerRef.current = setTimeout(() => setLevelFlash(undefined), 3400);
          playTone(980, 0.25);
        }
      }

      if (won) {
        entitiesRef.current = nextEntities;
        finishGame("won");
        return;
      }

      // Replace the same school slot so repeated catches preserve the habitat mix.
      const region = regionRef.current;
      for (let slot = 0; slot < commonFishCount; slot++) {
        if (nextEntities.some(entity => entity.commonSlot === slot)) continue;
        const arriving = makeFish(nextIdRef.current++, slot, now, levelRef.current, region);
        nextEntities.push({ ...arriving, x: cameraLeft + (facing.current < 0 ? -4 - Math.random() * 12 : 104 + Math.random() * 12) });
        presentationChanged = true;
      }
      if (role === "minnow") {
        const shrimp = nextEntities.filter(entity => entity.kind === "crustacean").length;
        for (let i = shrimp; i < 2; i++) {
          const shrimp = makeItem(nextIdRef.current++, "crustacean", now);
          nextEntities.push({ ...shrimp, x: cameraLeft + shrimp.x });
          presentationChanged = true;
        }
      }
      const missingFish = roamingFishCount - nextEntities.filter(item => item.kind === "fish" && item.commonSlot === undefined).length;
      if (missingFish > 0) presentationChanged = true;
      for (let i = 0; i < missingFish; i += 1) {
        const arriving = makeFish(nextIdRef.current++, nextRoamingFishRef.current++, now, levelRef.current, region);
        nextEntities.push({ ...arriving, x: cameraLeft + (facing.current < 0 ? -12 - i * 2 : 112 + i * 2) });

      }

      if (role === "mosasaur" && !nextEntities.some(entity => entity.kind === "rock")) {
        nextEntities.push({ ...makeItem(nextIdRef.current++, "rock", now), x: cameraLeft + 90, size: 48 });
        presentationChanged = true;
      }
      if (scoreRef.current >= 900 && !treasureRef.current) {
        treasureRef.current = true;
        presentationChanged = true;
        nextEntities.push({
          id: nextIdRef.current++,
          kind: "treasure",
          level: 0,
          x: cameraLeft + 92,
          y: 49,
          vx: -1.2 * WORLD_SPEED_SCALE,
          size: 82,
          phase: 0,
          familiarAt: now,
        });
      }

      entitiesRef.current = nextEntities;
      paintFrame(nextEntities);
      if (charge && !active) orcaChargeRef.current = null;
      if (collectedScore > 0 || presentationChanged) syncSnapshot();
    };

    animationId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animationId);
  }, [finishGame, gainExperience, paintFrame, playCollectSound, playTone, splashAt, syncSnapshot]);

  useEffect(() => {
    const keyState = new Set<string>();
    const pauseGame = () => {
      if (stageRef.current !== "playing") return;
      stageRef.current = "paused";
      setStage("paused");
      keyState.clear();
      inputRef.current = { x: 0, y: 0 };
      paintStick(inputRef.current);
    };
    const space = createSpaceControl({
      skill: () => {
        if (stageRef.current === "playing") activateSkill();
      },
      pause: pauseGame,
    });
    const updateKeys = () => {
      const x = Number(keyState.has("ArrowRight") || keyState.has("d")) -
        Number(keyState.has("ArrowLeft") || keyState.has("a"));
      const y = Number(keyState.has("ArrowDown") || keyState.has("s")) -
        Number(keyState.has("ArrowUp") || keyState.has("w"));
      const length = Math.hypot(x, y) || 1;
      inputRef.current = { x: x / length, y: y / length };
      paintStick(inputRef.current);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (libraryOpen || stageRef.current === "won") return;
      if (event.key === "Escape" && stageRef.current === "playing") {
        event.preventDefault();
        space.cancel();
        pauseGame();
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(event.key)) {
        event.preventDefault();
        keyState.add(event.key);
        updateKeys();
      }
      if (event.key === " " && (stageRef.current === "playing" || stageRef.current === "paused")) {
        event.preventDefault();
        if (stageRef.current === "playing") space.down(event.repeat);
      }
      if (["e", "E", "Enter"].includes(event.key) && stageRef.current === "playing") {
        event.preventDefault();
        activateSkill();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === " ") {
        // Consume release while paused too, avoiding focused-button clicks.
        if (stageRef.current === "playing" || stageRef.current === "paused") event.preventDefault();
        space.up();
      }
      keyState.delete(event.key);
      updateKeys();
    };
    const clearInput = () => {
      space.cancel();
      keyState.clear();
      updateKeys();
    };
    const onVisibilityChange = () => {
      if (document.hidden) clearInput();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInput();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activateSkill, libraryOpen, paintStick, stage]);

  useEffect(
    () => () => {
      if (guideTimerRef.current) clearTimeout(guideTimerRef.current);
      if (levelTimerRef.current) clearTimeout(levelTimerRef.current);
      if (skillMessageTimerRef.current) clearTimeout(skillMessageTimerRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        void audioContextRef.current.close();
      }
    },
    [],
  );

  const xp = growthBook[selectedFish] ?? 0;
  const ownedLevel = growthLevel(xp);
  const nextFormLevel = 4 + 3 * growthStage(ownedLevel);
  const displayLevel = previewNext ? nextFormLevel : ownedLevel;
  const progress = clamp((xp - levelStart(snapshot.level)) / (levelStart(snapshot.level + 1) - levelStart(snapshot.level)), 0, 1);

  const seenSpecies = useMemo(
    () => new Set(snapshot.seenSpecies),
    [snapshot.seenSpecies],
  );

  const selectedFishInfo = useMemo(
    () => FISH_CHOICES.find((fish) => fish.id === selectedFish) ?? FISH_CHOICES[0],
    [selectedFish],
  );
  const defaultRegion = defaultRegionForPartner(selectedFish);
  const { name: regionName, habitat } = waterRegions[snapshot.region];
  function selectPartner(id: PlayerFishId) {
    setSelectedFish(id);
    setPreviewNext(false);
  }
  const cooldownLeft = Math.max(0, (skillCooldownEnd - skillClock) / 1000);
  const skillActive = skillClock < skillActiveUntil;
  const visibleCast = skillCast && skillClock < skillCast.startedAt + SKILL_CAST_VISUAL_MS ? skillCast : null;

  const updateStick = useCallback((event: PointerEvent) => {
    const stick = joystickRef.current;
    if (!stick) return;
    const point = gamePoint(event, stick.getBoundingClientRect(), rotatedRef.current);
    const x = point.x - stick.offsetWidth / 2;
    const y = point.y - stick.offsetHeight / 2;
    const max = stick.offsetWidth * JOYSTICK_MAX_TRAVEL_RATIO;
    const length = Math.hypot(x, y);
    const rawStrength = clamp(length / max, 0, 1);
    const strength = event.pointerType === "touch"
      ? Math.pow(rawStrength, TOUCH_RESPONSE_EXPONENT)
      : rawStrength;
    const next = length > 0
      ? { x: (x / length) * strength, y: (y / length) * strength }
      : { x: 0, y: 0 };
    inputRef.current = next;
    paintStick(next);
  }, [paintStick]);

  const releaseStick = useCallback(() => {
    activeOceanPointerRef.current = null;
    activeJoystickPointerRef.current = null;
    inputRef.current = { x: 0, y: 0 };
    paintStick(inputRef.current);
  }, [paintStick]);

  // Track the original finger across the window even if capture is lost.
  useEffect(() => {
    if (stage !== "playing") return;
    const move = (event: PointerEvent) => {
      if (event.pointerId === activeJoystickPointerRef.current) updateStick(event);
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId === activeJoystickPointerRef.current) releaseStick();
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
    window.addEventListener("blur", releaseStick);
    return () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      window.removeEventListener("blur", releaseStick);
      releaseStick();
    };
  }, [stage, updateStick, releaseStick]);

  const beginJoystickPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (stageRef.current !== "playing" || activeJoystickPointerRef.current !== null) return;
    event.preventDefault();
    event.stopPropagation();
    activeOceanPointerRef.current = null;
    activeJoystickPointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateStick(event.nativeEvent);
  };

  const updateOceanPointer = (event: React.PointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-game-control]")) return;

    const ocean = event.currentTarget;
    const point = gamePoint(event, ocean.getBoundingClientRect(), rotatedRef.current);
    const pointerX = point.x / ocean.clientWidth * 100;
    const pointerY = point.y / ocean.clientHeight * 100;
    const dx = pointerX + cameraLeftRef.current - playerRef.current.x;
    const dy = (pointerY - screenY(playerRef.current.y, playerRef.current.y)) * WORLD_VIEW / 100;
    const length = Math.hypot(dx, dy);

    if (length < OCEAN_POINTER_DEAD_ZONE) {
      // Keep the active pointer captured while neutral. Otherwise a touch that
      // begins on the fish can never trigger when the finger starts dragging.
      inputRef.current = { x: 0, y: 0 };
      paintStick(inputRef.current);
      return;
    }

    const next = { x: dx / length, y: dy / length };
    inputRef.current = next;
    paintStick(next);
  };

  const togglePause = () => {
    if (stageRef.current === "playing") {
      stageRef.current = "paused";
      setStage("paused");
      releaseStick();
    } else if (stageRef.current === "paused") {
      lastFrameRef.current = performance.now();
      stageRef.current = "playing";
      setStage("playing");
      requestFullscreen();
    }
  };

  return (
    <main className={`game-shell ${stage === "menu" || stage === "select" ? "browse-shell" : "play-shell"}`} onContextMenu={(event) => {
      if (!(event.target as HTMLElement).closest(".knowledge-library")) event.preventDefault();
    }}>
      <audio ref={musicRef} src="/audio/junior-conquerer.mp3" preload="auto" loop />
      <section
        ref={oceanRef}
        data-region={snapshot.region}
        className={`ocean stage-${stage} habitat-${selectedFish} ${habitat === "river" ? "freshwater" : ""} ${skillActive ? "skill-active" : ""}`}
        aria-label={`${brand.name}游戏区`}
        onPointerDown={(event) => {
          if (stageRef.current !== "playing") return;
          const target = event.target as HTMLElement;
          if (target.closest("[data-game-control]")) return;
          if (activeJoystickPointerRef.current !== null || activeOceanPointerRef.current !== null) return;
          event.preventDefault();
          activeOceanPointerRef.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          updateOceanPointer(event);
        }}
        onPointerMove={(event) => {
          if (
            stageRef.current === "playing" &&
            activeOceanPointerRef.current === event.pointerId
          ) {
            updateOceanPointer(event);
          }
        }}
        onPointerUp={(event) => {
          if (activeOceanPointerRef.current !== event.pointerId) return;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          releaseStick();
        }}
        onPointerCancel={(event) => {
          if (activeOceanPointerRef.current === event.pointerId) releaseStick();
        }}
      >
        <div className="world-scroll" aria-hidden="true">
          {stage === "menu" || stage === "select" ? <>
            <div className="parallax-layer parallax-far" />
            <div className="parallax-layer parallax-mid" />
            <div className="parallax-layer parallax-near" />
          </> : <>
            <div className="water-motion-layer water-motion-light" />
            <div className="water-motion-layer water-motion-current" />
            <div className="water-motion-layer water-motion-particles" />
          </>}
        </div>
        {(stage === "playing" || stage === "paused" || stage === "swallowed") && <>
          <Waterscape region={snapshot.region} />
          {splash && <div aria-hidden="true" key={splash.time} className={`water-splash ${splash.landing ? "landing" : ""}`} data-world-x={splash.x}>
            <b />{[-3,-2,-1,1,2,3].map(n => <i key={n} style={{"--drift": n * 8 + "px", "--lift": (-32 + Math.abs(n)*6) + "px"} as React.CSSProperties} />)}
          </div>}
        </>}
        <div className="sun-rays" />
        <div className="distant-island island-one" />
        <div className="distant-island island-two" />
        <div className="sea-floor">
          <span className="coral coral-one" />
          <span className="coral coral-two" />
          <span className="seaweed seaweed-one" />
          <span className="seaweed seaweed-two" />
          <span className="rock rock-one" />
          <span className="rock rock-two" />
        </div>
        <div className="bubble-field" aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <i key={index} style={{ "--bubble-index": index } as React.CSSProperties} />
          ))}
        </div>

        {stage !== "menu" && stage !== "select" && (
          <>
            <header className="hud" data-game-control>
              <div className="hud-cluster left-hud">
                <button type="button" className="round-button pause-button" onClick={togglePause} aria-label="暂停游戏">
                  <span aria-hidden="true">Ⅱ</span>
                </button>
                <button
                  type="button"
                  className="round-button sound-button"
                  onClick={() => setSoundOn((value) => !value)}
                  aria-label={soundOn ? "关闭声音" : "打开声音"}
                >
                  <span aria-hidden="true">{soundOn ? "♪" : "×"}</span>
                </button>
              </div>

              <div className="score-card">
                <div className="score-line">
                  <span>得分</span>
                  <strong>{snapshot.score}</strong>
                </div>
                <div className="progress-track" aria-label={`秘宝进度 ${Math.round((snapshot.score / 900) * 100)}%`}>
                  <span style={{ width: `${Math.min(100, (snapshot.score / 900) * 100)}%` }} />
                  <Treasure small />
                </div>
              </div>

              <div className="level-pill">
                <span>LV.</span>
                <strong>{snapshot.level}</strong>
                <span className="depth-label">{regionName}</span>
                <span className="depth-label" ref={depthLabel}>水深 {(snapshot.player.y * .3).toFixed(1)} 米</span>
              </div>
            </header>

            <div
              ref={playerElementRef}
              className="player-wrap"
              data-level={snapshot.level}
              data-gait={fishMotion[selectedFish].gait}
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${snapshot.player.x - snapshot.cameraLeft}cqw, ${screenY(snapshot.player.y, snapshot.player.y)}cqh, 0) translate(-50%, -50%)`,
                "--beat": `${fishMotion[selectedFish].beat}s`,
                "--player-size": playerSizeScale(snapshot.level),
              } as React.CSSProperties}
            >
              <span className="player-shadow" />
              {bites.map(bite => (
                <span key={bite.id} className="swallowed-prey" aria-hidden="true"
                  onAnimationEnd={event => {
                    if (event.target === event.currentTarget) setBites(items => items.filter(item => item.id !== bite.id));
                  }}
                  style={{
                    "--from-x": `${bite.dx}cqw`, "--from-y": `${bite.dy * 100 / WORLD_VIEW}cqh`,
                    "--prey-facing": bite.facing, width: bite.common ? "clamp(38px, calc(var(--metre) * .74), 88px)" : "var(--metre)",
                  } as React.CSSProperties}>
                  <Fish player={bite.species} />
                </span>
              ))}
              {visibleCast && (
                <span key={visibleCast.startedAt} className="skill-cast" aria-hidden="true" />
              )}
              {skillActive && selectedFish !== "orca" && (
                <span className="skill-motion" aria-hidden="true" />
              )}
              <span className="player-body" ref={playerBodyRef}>
                {levelFlash && <span key={levelFlash.level} className="player-growth-glow" aria-hidden="true" />}
                <Fish player={selectedFish} level={snapshot.level} />
                {catchNotice && (
                  <span key={catchNotice.expiresAt} className="player-bite-bubbles" aria-hidden="true">
                    <i /><i /><i />
                  </span>
                )}
              </span>
              <div className="player-level">
                <span>LV.{snapshot.level} {selectedFish === "humpback" && `♥ ${whaleHealth}/2`}</span>
                <i><b style={{ width: `${progress * 100}%` }} /></i>
              </div>
            </div>

            {selectedFish === "orca" && skillActive && (stage === "playing" || stage === "paused") &&
              Array.from({ length: ORCA_PHANTOM_COUNT }, (_, index) => (
                <span className="orca-phantom" key={index} aria-hidden="true" ref={node => { phantomElementsRef.current[index] = node; }}>
                  <span className="orca-phantom-body"><Fish player="orca" /></span>
                </span>
              ))}

            {visibleCast?.targets.map(({ x, y }, index) => (
              <span key={`${visibleCast.startedAt}-${index}`} className="skill-impact" aria-hidden="true"
                data-world-x={x} data-world-y={y} />
            ))}
            {snapshot.entities.map((entity) => {
              const unknown =
                entity.kind === "fish" &&
                entity.species && entity.commonSlot === undefined &&
                !seenSpecies.has(entity.species);
              const dangerous =
                entity.kind === "fish" && (entity.level > snapshot.level || unknown);
              return (
                <div
                  ref={(node) => {
                    if (node) entityElementsRef.current.set(entity.id, node);
                    else entityElementsRef.current.delete(entity.id);
                  }}
                  key={entity.id}
                  aria-label={entity.commonSlot !== undefined && entity.species ? speciesProfile(entity.species).name : undefined}
                  data-gait={entity.species && fishMotion[entity.species].gait}
                  data-common-fish={entity.commonSlot !== undefined || undefined}
                  data-alert-swimmer={entity.alertSwimmer || undefined}
                  className={`entity ${entity.kind === "rock" ? "reef-stone" : entity.kind} ${dangerous ? "dangerous" : "safe"}`}
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translate3d(${entity.x - snapshot.cameraLeft}cqw, ${screenY(entity.y, snapshot.player.y)}cqh, 0) translate(-50%, -50%)`,
                    "--beat": entity.species && `${fishMotion[entity.species].beat}s`,
                    width: entity.kind === "treasure" ? 90 : entity.kind === "fish" ? "var(--npc-width, var(--metre))" : entity.size,
                    height: entity.kind === "treasure" ? 78 : entity.kind === "fish" ? "calc(var(--npc-width, var(--metre)) * .64)" : entity.size * 0.64,
                  } as React.CSSProperties}
                >
                  {entity.kind === "fossil" && <span className="food-glyph">🐚</span>}
                  {entity.kind === "rock" && <span className="food-glyph">🪨</span>}
                  {entity.kind === "crustacean" && <span className="food-glyph">🦐</span>}
                  {entity.kind === "treasure" && <Treasure />}
                  {entity.kind === "fish" && (
                    <>
                      <div className="entity-badge" aria-label={entity.species && speciesProfile(entity.species).name}>
                        {unknown ? "? 陌生" : dangerous ? `! LV.${entity.level}` : `LV.${entity.level}`}
                      </div>
                      <Fish player={entity.species} />
                    </>
                  )}
                </div>
              );
            })}

            {guideVisible && stage === "playing" && (
              <div className="guide-card">
                <span className="guide-spark">✦</span>
                <div>
                  <strong>{selectedFishInfo.skill} · 短按空格或点技能</strong>
                  <small>{selectedFishInfo.effect}</small>
                  <small>长按空格或按 ESC 暂停</small>
                </div>
              </div>
            )}

            {stage === "playing" && (levelFlash || (catchNotice && skillClock < catchNotice.expiresAt)) && (
              <div className="level-up level-discovery" role="status">
                {levelFlash && <strong>{(levelFlash.level - 1) % 3 === 0 ? "外观进阶" : "升级"} · LV.{levelFlash.level}</strong>}
                {catchNotice && skillClock < catchNotice.expiresAt && <>
                  <strong>刚刚吃到 · {speciesProfile(catchNotice.species).name} · LV.{catchNotice.level}</strong>
                  <SpeciesCard id={catchNotice.species} />
                </>}
              </div>
            )}

            {skillMessage && <div className="skill-message" role="status">{skillMessage}</div>}

            {stage === "playing" && (
              <div className="controls" data-game-control>
                <div className="control-caption">拖动游泳</div>
                <div
                  className="joystick"
                  onPointerDown={beginJoystickPointer}
                  ref={joystickRef}
                  aria-label="方向控制摇杆"
                  role="application"
                  data-game-control
                >
                  <div
                    ref={joystickKnobRef}
                    className="joystick-knob"
                  >
                    <span>➤</span>
                  </div>
                </div>
                <div className="danger-key">
                  <span className="danger-sample">!</span>
                  <small>危险</small>
                </div>
              </div>
            )}

            {stage === "playing" && (
              <button
                type="button"
                className={`skill-button skill-${selectedFish} ${cooldownLeft > 0 ? "cooling" : "ready"}`}
                onClick={activateSkill}
                disabled={cooldownLeft > 0}
                data-game-control
                aria-label={`${selectedFishInfo.skill}${cooldownLeft > 0 ? `，冷却 ${cooldownLeft.toFixed(1)} 秒` : "，可以使用"}`}
              >
                <span className="skill-button-icon">{selectedFishInfo.icon}</span>
                <strong>{cooldownLeft > 0 ? cooldownLeft.toFixed(1) : selectedFishInfo.skill}</strong>
                <small>{cooldownLeft > 0 ? "冷却中" : "点击释放"}</small>
              </button>
            )}
          </>
        )}

        {stage === "menu" && (
          <div className="menu-screen">
            <div className="menu-fish school-one"><Fish species="lemon" /></div>
            <div className="menu-fish school-two"><Fish species="coral" /></div>
            <div className="menu-content">
              <div className="brand-lockup">
                <span className="eyebrow">{brand.subtitle}</span>
                <h1>{brand.name}</h1>
                <p>{brand.tagline}</p>
                <span className="brand-blessing">{brand.blessing}</span>
              </div>
              <div className="hero-fish"><Fish player="sturgeon" /></div>
              <div className="creator-credit" aria-label="作者穆宁">
                <span className="creator-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/avatars/muning.png" alt="穆宁的头像" />
                </span>
                <span className="creator-copy">
                  <small>小小创作者</small>
                  <strong>穆宁</strong>
                </span>
                <span className="creator-spark" aria-hidden="true">✦</span>
              </div>
              <div className="pc-qr-card" aria-label="手机扫码进入游戏">
                <div className="pc-qr-main">
                  <div className="pc-qr-copy">
                    <span>把江海探索装进口袋</span>
                    <strong>扫码进入</strong>
                    <small>用手机打开{brand.name}</small>
                  </div>
                  <div className="pc-qr-frame">
                    <canvas
                      ref={qrCanvasRef}
                      role="img"
                      aria-label={shareUrl ? `扫码打开 ${shareUrl}` : "手机扫码进入游戏"}
                    />
                  </div>
                </div>
                <span className="pc-qr-url">{shareUrl || "正在生成访问地址…"}</span>
              </div>
              <div className="mission-card">
                <span className="mission-icon">★</span>
                <div>
                  <small>今日探索</small>
                  <strong>认一条鱼 · 懂一片水域</strong>
                </div>
              </div>
              <button type="button" className="start-button" onClick={() => setStage("select")}>
                <span>出发，认识江海伙伴</span>
                <b>➤</b>
              </button>
              <details className="brand-story">
                <summary>为什么叫“{brand.name}”？</summary>
                <p>{brand.story}</p>
                <p>从认出一条鱼开始，了解它的家园，学习怎样保护它。插图由 AI 辅助绘制，科普知识可在资料出处中查阅。</p>
              </details>
              <div className="menu-footer">
                <span>最高分 {bestScore}</span>
                <span>拖动摇杆控制方向</span>
              </div>
            </div>
          </div>
        )}

        {stage === "select" && (
          <div className="select-screen">
            <header className="select-header">
              <button type="button" className="select-back" onClick={() => setStage("menu")} aria-label="返回首页">‹</button>
              <div className="select-title">
                <h1>选择你的水域伙伴</h1>
              </div>
              <span className="select-count">图鉴 <strong>{FISH_CHOICES.filter(fish => discoveries.includes(fish.id)).length}</strong> / {FISH_CHOICES.length}</span>
            </header>

            <nav className="collection-tabs" aria-label="选择探索水域">
              {(["中国水域", "远洋伙伴", "史前海洋"] as const).map(collection =>
                <button key={collection} type="button" aria-pressed={selectedFishInfo.collection === collection}
                  onClick={() => { if (selectedFishInfo.collection !== collection) selectPartner(FISH_CHOICES.find(fish => fish.collection === collection)!.id); }}>
                  {collection} <small>{FISH_CHOICES.filter(fish => fish.collection === collection).length}</small>
                </button>
              )}
            </nav>
            <nav className="fish-roster" aria-label="可选择的伙伴">
              {FISH_CHOICES.filter(fish => fish.collection === selectedFishInfo.collection).map((fish) => (
                <button
                  type="button"
                  key={fish.id}
                  className={selectedFish === fish.id ? "selected" : ""}
                  onClick={() => selectPartner(fish.id)}
                  aria-pressed={selectedFish === fish.id}
                >
                  <span className="roster-fish"><Fish player={fish.id} level={growthLevel(growthBook[fish.id] ?? 0)} /></span>
                  <span>{fish.name}</span>
                  <small>LV.{growthLevel(growthBook[fish.id] ?? 0)} · {fish.skill}</small>
                </button>
              ))}
            </nav>

            <div className="fish-select-layout">
              <section className="fish-showcase" aria-live="polite">
                <span className="showcase-badge">{selectedFishInfo.group}</span>
                <button type="button" className="fish-number growth-preview" aria-pressed={previewNext} onClick={() => setPreviewNext(v => !v)}>{previewNext ? "返回当前" : "预览进阶"} · LV.{previewNext ? ownedLevel : nextFormLevel}</button>
                <div className={`showcase-glow glow-${selectedFish}`} />
                <div className="showcase-fish"><Fish player={selectedFish} level={displayLevel} /></div>
                <div className="showcase-name">
                  <small>{previewNext ? "进阶预览" : selectedFishInfo.title} · LV.{displayLevel}</small>
                  <strong>{selectedFishInfo.name}</strong>
                </div>
              </section>

              <div className="fish-profile-actions">
                <p className="collection-intro">
                  {selectedFishInfo.collection === "中国水域"
                    ? "从本土鱼类开始，也认识同一水域的其他伙伴。观察外形、食性与家园，学习保护知识。"
                    : selectedFishInfo.collection === "远洋伙伴"
                      ? "把好奇心带向外海，认识更广阔水域的生命。鲸是哺乳动物，鲨是鱼类，看看它们有什么不同。"
                      : "延伸探索史前海洋。这里的伙伴来自化石研究与复原想象，不是今天江海中的本土鱼类。"}
                </p>
                <aside className="fish-profile">
                  <div className="profile-title">
                    <div>
                      <span>{selectedFishInfo.collection} · 自然观察</span>
                      <h2>{selectedFishInfo.name}</h2>
                    </div>
                    <b>{discoveries.includes(selectedFish) ? "已收录" : "待探索"}</b>
                  </div>
                  <div className="profile-summary">
                    <p className="nature-note" title={selectedFishInfo.fact}>{selectedFishInfo.fact}</p>
                    <button type="button" className="profile-read" onClick={() => setLibraryOpen(true)}>观察细节与资料出处 ↗</button>
                  </div>
                  <div className="skill-card">
                    <span className={`skill-emblem emblem-${selectedFish}`}>{selectedFishInfo.icon}</span>
                    <div><small>游戏技能</small><strong>{selectedFishInfo.skill}</strong><p>{selectedFishInfo.effect}</p></div>
                    <span className="cooldown-label">{selectedFishInfo.cooldown}s</span>
                  </div>
                </aside>
                <WaterMap recommended={defaultRegion} onEnter={resetGame} />
                <button type="button" className="launch-button" onClick={() => resetGame(defaultRegion)}>
                  <span>带上 {selectedFishInfo.name} · {waterRegions[defaultRegion].name}</span>
                  <strong>开始探索</strong>
                  <b aria-hidden="true">➤</b>
                </button>
              </div>
            </div>

          </div>
        )}

        {stage === "paused" && (
          <div className="modal-backdrop">
            <div className="game-modal pause-modal">
              <span className="modal-kicker">休息一下</span>
              <h2>游戏暂停</h2>
              <p>{selectedFishInfo.name}正在等你。</p>
              <button type="button" className="primary-modal-button" onClick={togglePause}>继续冒险</button>
              <button type="button" className="text-button" onClick={() => setStage("menu")}>回到首页</button>
            </div>
          </div>
        )}

        {stage === "over" && (
          <div className="modal-backdrop">
            <div className="game-modal over-modal" role="dialog" aria-modal="true" aria-labelledby="round-title">
              <header className="round-header">
                <h2 id="round-title">本局发现</h2>
                <small>得分 {snapshot.score}</small>
              </header>
              <RoundDiscovery player={selectedFish} attacker={attacker} />
              <footer className="round-actions">
                <button type="button" className="text-button" onClick={() => setStage("menu")}>回到首页</button>
                <button type="button" className="primary-modal-button" onClick={() => resetGame(snapshot.region)}>再玩一局</button>
              </footer>
            </div>
          </div>
        )}

        {stage === "won" && (
          <div className="modal-backdrop">
            <div className="game-modal over-modal" role="dialog" aria-modal="true" aria-labelledby="treasure-title">
              <header className="round-header">
                <h2 id="treasure-title">宝箱里的发现</h2>
                <small>得分 {snapshot.score}</small>
              </header>
              <div className="round-discovery"><SpeciesCard id={treasureSpecies} /></div>
              <footer className="round-actions">
                <button type="button" className="text-button" onClick={() => setStage("menu")}>回到首页</button>
                <button type="button" className="primary-modal-button" onClick={() => resetGame(snapshot.region)}>继续冒险</button>
              </footer>
            </div>
          </div>
        )}

        {libraryOpen && (
          <KnowledgeLibrary initialId={stage === "select" ? selectedFish : "river"}
            onClose={() => setLibraryOpen(false)} />
        )}

      </section>
    </main>
  );
}
