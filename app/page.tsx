"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { partners as FISH_CHOICES, type PlayerFishId } from "./partners";
import { blocksAttack, isWeakerFishOnScreen } from "./skill-rules";
import { DEPTH_METRES, VIEW_METRES, WORLD_VIEW, screenY, jumpHeight, growthLevel, growthStage, levelStart, evasionOnApproach, type Evasion, limitSwimSlope, patrolVelocity, steerFish } from "./ocean-rules";
import { KnowledgeLibrary } from "./knowledge-library";
import { isLocalFish, speciesProfile, type SpeciesId } from "./fish-archive";
import { RoundDiscovery, SpeciesCard } from "./round-discovery";
import { Waterscape, seaNames, type Sea } from "./waterscape";
import QRCode from "qrcode";

type Stage = "menu" | "select" | "playing" | "paused" | "over" | "won";
type EntityKind = "cookie" | "fish" | "treasure" | "crustacean" | "rock";


type Entity = {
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
  alertSwimmer?: boolean;
  dodge?: Evasion;
  familiarAt: number;

};

type Snapshot = {
  player: { x: number; y: number };
  entities: Entity[];
  score: number;
  level: number;
  seenSpecies: string[];
};

type CollectSound = "cookie" | "fish";

type SkillCast = {
  startedAt: number;
  targets: { x: number; y: number }[];
};

const PLAYER_SPEED = 16;
const WORLD_SPEED_SCALE = 0.72;
const JOYSTICK_MAX_TRAVEL_RATIO = 0.22;
const TOUCH_RESPONSE_EXPONENT = 0.62;
const OCEAN_POINTER_DEAD_ZONE = 0.75;
const SKILL_CAST_VISUAL_MS = 1000;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function usesRiverScene(role: PlayerFishId) {
  return role === "alligator" || role === "sucker" || role === "minnow" || role === "sturgeon";
}

const riverFish = ["crucian", "silvercarp", "grasscarp", "crucian", "sucker", "sturgeon"] as const;
const seaFish = ["anchovy", "mullet", "jackmackerel", "croaker", "hairtail", "whitetip"] as const;

function makeEntity(id: number, index: number, now: number, playerLevel = 1, role: PlayerFishId = "sturgeon"): Entity {
  if (index < 5) {
    return {
      id,
      kind: "cookie",
      level: 0,
      x: 30 + Math.random() * 72,
      y: 16 + Math.random() * 70,
      vx: (-2.5 - Math.random() * 2) * WORLD_SPEED_SCALE,
      size: 32,
      phase: Math.random() * 6,
      familiarAt: now,
    };
  }

  const fishIndex = index - 5;
  const species = usesRiverScene(role) ? riverFish : seaFish;
  const fishLevels = [1, 1, 2, 2, 3, 4];
  const baseLevel = fishLevels[fishIndex % fishLevels.length];
  const level = baseLevel + Math.max(0, playerLevel - 3);

  return {
    id,
    kind: "fish",
    alertSwimmer: baseLevel >= 3,
    species: species[fishIndex % species.length],
    level,
    x: 44 + Math.random() * 68,
    y: 13 + Math.random() * 73,
    swim: { age: 0, velocity: { x: -3, y: 0 }, facing: -1, pitch: 0 },
    vx: (-3 - baseLevel * 0.65 - Math.random() * 1.8) * WORLD_SPEED_SCALE,
    size: 42 + baseLevel * 12,
    phase: Math.random() * 6,
    familiarAt: level === 1 ? now : now + 2200 + Math.random() * 1200,
  };
}

function Fish({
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
}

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
    player: { x: 24, y: 52 },
    entities: [],
    score: 0,
    level: 1,
    seenSpecies: [],
  });
  const [bestScore, setBestScore] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [guideVisible, setGuideVisible] = useState(false);
  const [levelFlash, setLevelFlash] = useState<{ level: number; species?: SpeciesId }>();
  const lastCollectedFish = useRef<SpeciesId | undefined>(undefined);
  const [treasureSpecies, setTreasureSpecies] = useState<SpeciesId>("anchovy");
  const [shareUrl, setShareUrl] = useState("");
  const [selectedFish, setSelectedFish] = useState<PlayerFishId>("sturgeon");
  const [sea, setSea] = useState<Sea>("east");
  const [splash, setSplash] = useState<{ time: number; x: number; landing: boolean }>();
  const [skillClock, setSkillClock] = useState(0);
  const [skillCooldownEnd, setSkillCooldownEnd] = useState(0);
  const [skillActiveUntil, setSkillActiveUntil] = useState(0);
  const [skillCast, setSkillCast] = useState<SkillCast | null>(null);
  const [skillMessage, setSkillMessage] = useState("");

  const [whaleHealth, setWhaleHealth] = useState(2);
  const healthRef = useRef(2);
  const lastHitRef = useRef(-Infinity);
  const diveOriginRef = useRef(50);
  const gameTime = useRef(0);
  const [attacker, setAttacker] = useState<SpeciesId>();
  const [discoveries, setDiscoveries] = useState<string[]>([]);

  const experience = useRef<Partial<Record<PlayerFishId, number>>>({});
  const [growthBook, setGrowthBook] = useState<Partial<Record<PlayerFishId, number>>>({});
  const [previewNext, setPreviewNext] = useState(false);
  const jumpStart = useRef<number | null>(null);
  const facing = useRef(1);
  const pitch = useRef(0);
  const depthLabel = useRef<HTMLSpanElement | null>(null);

  const stageRef = useRef<Stage>(stage);
  const playerRef = useRef({ x: 24, y: 52 });
  const entitiesRef = useRef<Entity[]>([]);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const inputRef = useRef({ x: 0, y: 0 });
  const seenRef = useRef(new Set<SpeciesId>());
  const lastFrameRef = useRef(0);
  const nextIdRef = useRef(20);
  const treasureRef = useRef(false);
  const guideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oceanRef = useRef<HTMLElement | null>(null);
  const playerElementRef = useRef<HTMLDivElement | null>(null);
  const entityElementsRef = useRef(new Map<number, HTMLDivElement>());
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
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

        if (kind === "cookie") {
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

    const depth = playerRef.current.y;
    ocean.style.setProperty("--surface", `${screenY(0, depth)}%`);
    ocean.style.setProperty("--bottom", `${screenY(100, depth)}%`);
    ocean.style.setProperty("--silt", String(clamp((depth - 62) / 36, 0, 1)));
    ocean.style.setProperty("--depth-shade", String(Math.max(0, depth) * .0035));
    if (depthLabel.current) depthLabel.current.textContent = depth < 0 ? "跃出水面" : `水深 ${(depth * DEPTH_METRES / 100).toFixed(1)} 米`;
    playerElementRef.current?.style.setProperty("--facing", String(facing.current));
    const mudWake = clamp((depth - 84) / 12, 0, 1) * Math.min(1, Math.hypot(inputRef.current.x, inputRef.current.y));
    playerElementRef.current?.style.setProperty("--mud-wake", mudWake.toFixed(2));
    playerElementRef.current?.style.setProperty("--pitch", `${pitch.current}deg`);
    const move = (element: HTMLElement | null, x: number, y: number) => {
      if (!element) return;
      element.style.left = "0px";
      element.style.top = "0px";
      element.style.transform = `translate3d(${(x / 100) * width}px, ${screenY(y, depth) * height / 100}px, 0) translate(-50%, -50%)`;
    };

    move(playerElementRef.current, playerRef.current.x, playerRef.current.y);
    for (const entity of entities) {
      const element = entityElementsRef.current.get(entity.id) ?? null;
      move(element, entity.x, entity.y);
      if (entity.swim && element) {
        element.style.setProperty("--npc-facing", String(entity.swim.facing));
        element.style.setProperty("--npc-pitch", `${entity.swim.pitch.toFixed(1)}deg`);
      }
    }
  }, []);

  const paintStick = useCallback((next: { x: number; y: number }) => {
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform =
        `translate3d(${next.x * 28}px, ${next.y * 28}px, 0)`;
    }
  }, []);

  useEffect(() => {
    const measure = () => {
      const ocean = oceanRef.current;
      if (!ocean) return;
      oceanSizeRef.current = { width: ocean.clientWidth, height: ocean.clientHeight };
      paintFrame();
    };

    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("orientationchange", measure, { passive: true });
    window.visualViewport?.addEventListener("resize", measure, { passive: true });
    return () => {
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
        setTreasureSpecies(lastCollectedFish.current ?? (usesRiverScene(selectedFishRef.current) ? "silvercarp" : "anchovy"));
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

  const resetGame = useCallback(() => {
    requestFullscreen();
    const now = 0;
    gameTime.current = now;
    healthRef.current = 2;
    setWhaleHealth(2);
    setAttacker(undefined);
    lastCollectedFish.current = undefined;
    lastHitRef.current = -Infinity;
    playerRef.current = { x: 24, y: 52 };
    scoreRef.current = 0;
    levelRef.current = growthLevel(experience.current[selectedFish] ?? 0);
    jumpStart.current = null;
    setSplash(undefined);
    facing.current = 1;
    pitch.current = 0;
    seenRef.current = new Set();
    treasureRef.current = false;
    selectedFishRef.current = selectedFish;
    skillCooldownEndRef.current = 0;
    skillActiveUntilRef.current = 0;
    nextIdRef.current = 20;
    entitiesRef.current = Array.from({ length: 11 }, (_, index) =>
      makeEntity(index + 1, index, now, levelRef.current, selectedFish),
    );
    if (selectedFish === "mosasaur") {
      entitiesRef.current.push({ ...makeEntity(nextIdRef.current++, 0, now), kind: "rock", x: 40, y: 54, size: 48 });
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
    if (now < skillCooldownEndRef.current || jumpStart.current !== null) return;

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
        const visibleFish = { ...entity, size: ocean.height / VIEW_METRES, y: screenY(entity.y, player.y) };
        if (!isWeakerFishOnScreen(visibleFish, levelRef.current, ocean)) return true;
        targets.push({ x: entity.x, y: entity.y });
        return false;
      });
      setSkillMessage(`银带突袭 · 清除 ${targets.length} 条低等级鱼`);
    } else if (fish.id === "sucker") {
      for (let i = 0; i < 3; i++) {
        const location = {
          x: clamp(player.x + facing.current * (5 + i * 4), 8, 94), y: clamp(player.y + (i - 1) * 6, 12, 86),
        };
        targets.push(location);
        entitiesRef.current.push({ ...makeEntity(nextIdRef.current++, 0, now), ...location, kind: "crustacean" });
      }
    } else if (fish.id === "croaker") {
      entitiesRef.current = entitiesRef.current.map(entity => {
        if (entity.kind !== "fish" || !entity.species || Math.hypot(entity.x - player.x, entity.y - player.y) > 32) return entity;
        seenRef.current.add(entity.species);
        targets.push({ x: entity.x, y: entity.y });
        return { ...entity, x: entity.x + (entity.x >= player.x ? 10 : -10) };
      });
      setSkillMessage(targets.length ? `声波推开了 ${targets.length} 条鱼` : "周围没有鱼，向鱼群游近些");
    } else if (fish.id === "humpback") {
      diveOriginRef.current = player.y;
    } else if (fish.id === "mosasaur") {
      entitiesRef.current = entitiesRef.current.map(entity => {
        if (entity.kind !== "rock" || Math.hypot(entity.x - player.x, entity.y - player.y) > 28) return entity;
        targets.push({ x: entity.x, y: entity.y });
        return { ...entity, kind: "cookie", x: player.x, y: player.y };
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
      lastFrameRef.current = wallTime;
      const input = inputRef.current;
      const sprint = role === "sturgeon" && active;
      const current = role === "whitetip" && !active && playerRef.current.y > 36 && playerRef.current.y < 66 ? -6 : 0;
      const speed = PLAYER_SPEED * (sprint ? 2.6 : 1);
      const horizontal = sprint && !input.x && !input.y ? facing.current : input.x;
      const swimmer = playerRef.current;
      const previousDepth = swimmer.y;
      if (jumpStart.current !== null) {
        const seconds = (now - jumpStart.current) / 1000;
        swimmer.y = -jumpHeight(seconds) * 100 / DEPTH_METRES;
        if (seconds >= 1) {
          jumpStart.current = null;
          splashAt(true, swimmer.x, now);
          swimmer.y = 1;
        }
      } else {
        if (Math.abs(horizontal) > .05) facing.current = Math.sign(horizontal);
        swimmer.x = clamp(swimmer.x + (horizontal * speed + current) * dt, 4, 96);
        swimmer.y = clamp(swimmer.y + input.y * speed * dt, 0, 100);
        if (role === "humpback" && active) {
          const progress = 1 - (skillActiveUntilRef.current - now) / 2200;
          swimmer.y = diveOriginRef.current * (1 - Math.sin(Math.PI * progress));
          if (progress >= .5 && healthRef.current < 2) {
            healthRef.current = 2;
            setWhaleHealth(2);
          }
        } else if (swimmer.y === 0 && input.y < 0) {
          jumpStart.current = now;
          splashAt(false, swimmer.x, now);
        }
      }
      const diveAngle = clamp((swimmer.y - previousDepth) / Math.max(.001, dt), -28, 28);
      pitch.current += (diveAngle - pitch.current) * Math.min(1, dt * 9);
      const airborne = jumpStart.current !== null;

      let collectedScore = 0;
      let eatenBy: SpeciesId | undefined;
      let won = false;
      let presentationChanged = false;
      const player = playerRef.current;

      const nextEntities: Entity[] = [];
      for (const entity of entitiesRef.current) {
        if (entity.kind === "crustacean" && !active) {
          presentationChanged = true;
          continue;
        }
        let next = {
          ...entity,
          x: entity.x + entity.vx * dt,
          y: entity.y + Math.sin(now / 680 + entity.phase) * dt * 1.8,
        };

        if (next.kind === "fish" && next.species && entity.swim) {
          if (now >= next.familiarAt && !seenRef.current.has(next.species)) {
            seenRef.current.add(next.species);
            presentationChanged = true;
          }
          const unknown = !seenRef.current.has(next.species);
          const dangerous = next.level > levelRef.current || unknown;
          const dx = player.x - entity.x;
          const dy = player.y - entity.y;
          const distance = Math.hypot(dx, dy);
          const age = entity.swim.age + dt;
          let target = patrolVelocity(-entity.vx, entity.phase, age, entity.x, entity.y);
          const { width, height } = oceanSizeRef.current;
          const aspect = width / Math.max(1, height);
          const slopeScale = aspect * WORLD_VIEW / 100;
          const advanced = entity.alertSwimmer;
          const canReact = !airborne && !blocksAttack(role, now, skillActiveUntilRef.current);
          const lured = role === "orca" && active && !dangerous;
          if (!lured && advanced && canReact) {
            next.dodge = evasionOnApproach(next.dodge, now, dx, dy, entity.y, entity.swim.facing,
              { x: horizontal, y: input.y }, slopeScale);
          }
          if (lured) {
            target = {
              x: clamp((clamp(player.x + 7, 6, 94) - entity.x) * 1.6, -24, 24),
              y: clamp(dy * 1.6, -18, 18),
            };
          } else if (canReact && next.dodge && now - next.dodge.start < 760) {
            const burst = -entity.vx * 2.2;
            target = { x: next.dodge.direction * burst, y: next.dodge.rise * burst * slopeScale * .5 };
          } else if (canReact && dangerous && distance < 38 && Math.abs(dx) * slopeScale > Math.abs(dy) * .6 && distance > .1) {
            const chase = (unknown ? 3.5 : 5 + Math.min(5, next.level)) * WORLD_SPEED_SCALE;
            const lunge = 1 + .7 * Math.max(0, Math.sin(age * 3.8 + entity.phase)) ** 4;
            target = { x: target.x * .22 + dx / distance * chase * lunge,
              y: target.y * .24 + dy / distance * chase * lunge };
          }
          const steered = steerFish(entity.swim.velocity, target, dt);
          const velocity = lured ? steered : limitSwimSlope(steered, aspect, advanced ? 25 : 12);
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
        if (next.x < -10) {
          next = {
            ...next,
            x: 104 + Math.random() * 16,
            y: 14 + Math.random() * 72,
            dodge: undefined,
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
        const dxMetres = dx * VIEW_METRES * width / Math.max(1, height) / 100;
        const dyMetres = dy * DEPTH_METRES / 100;
        const distance = Math.hypot(dxMetres, dyMetres);
        const hitRadius = next.kind === "treasure" ? .9 : .65;
        const filtering = role === "minnow" && active && next.kind === "cookie" && dxMetres * facing.current <= 0 && Math.abs(dxMetres) < 3 && Math.abs(dyMetres) < 1;
        if (!airborne && (distance < hitRadius || filtering)) {
          if (next.kind === "rock") {
            player.x = clamp(next.x + (dx >= 0 ? hitRadius : -hitRadius), 6, 94);
          }
          if (next.kind === "cookie" || next.kind === "crustacean") {
            collectedScore += 30;
            playCollectSound("cookie");
            continue;
          }
          if (next.kind === "treasure") {
            won = true;
            continue;
          }
          if (next.kind === "fish" && next.species) {
            const dangerous =
              next.level > levelRef.current || !seenRef.current.has(next.species);
            if (dangerous) {
              if (blocksAttack(role, now, skillActiveUntilRef.current)) {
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
              break;
            }
            lastCollectedFish.current = next.species;
            collectedScore += 45 + Math.min(next.level, 4) * 35;
            playCollectSound("fish", Math.min(next.level, 4));
            continue;
          }
        }

        nextEntities.push(next);
      }

      if (eatenBy) {
        setAttacker(eatenBy);
        entitiesRef.current = nextEntities;
        finishGame("over");
        return;
      }


      if (collectedScore > 0) {
        scoreRef.current += collectedScore;
        const previousLevel = levelRef.current;
        gainExperience(collectedScore);
        if (levelRef.current > previousLevel) {
          setLevelFlash({ level: levelRef.current, species: lastCollectedFish.current });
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

      const missingCookies = 5 - nextEntities.filter((item) => item.kind === "cookie").length;
      if (missingCookies > 0) presentationChanged = true;
      for (let i = 0; i < missingCookies; i += 1) {
        nextEntities.push(makeEntity(nextIdRef.current++, i, now));
      }
      const missingFish = 6 - nextEntities.filter((item) => item.kind === "fish").length;
      if (missingFish > 0) presentationChanged = true;
      for (let i = 0; i < missingFish; i += 1) {
        const arriving = makeEntity(nextIdRef.current++, 5 + (nextIdRef.current % 6), now, levelRef.current, role);
        nextEntities.push({ ...arriving, x: 112 + i * 4 });

      }

      if (role === "mosasaur" && !nextEntities.some(entity => entity.kind === "rock")) {
        nextEntities.push({ ...makeEntity(nextIdRef.current++, 0, now), kind: "rock", x: 90, size: 48 });
        presentationChanged = true;
      }
      if (scoreRef.current >= 900 && !treasureRef.current) {
        treasureRef.current = true;
        presentationChanged = true;
        nextEntities.push({
          id: nextIdRef.current++,
          kind: "treasure",
          level: 0,
          x: 92,
          y: 49,
          vx: -1.2 * WORLD_SPEED_SCALE,
          size: 82,
          phase: 0,
          familiarAt: now,
        });
      }

      entitiesRef.current = nextEntities;
      paintFrame(nextEntities);
      if (collectedScore > 0 || presentationChanged) syncSnapshot();
    };

    animationId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animationId);
  }, [finishGame, gainExperience, paintFrame, playCollectSound, playTone, splashAt, syncSnapshot]);

  useEffect(() => {
    const keyState = new Set<string>();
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
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(event.key)) {
        event.preventDefault();
        keyState.add(event.key);
        updateKeys();
      }
      if (event.key === " " && stageRef.current === "playing") {
        setStage("paused");
        stageRef.current = "paused";
      }
      if (["e", "E", "Enter"].includes(event.key) && stageRef.current === "playing") {
        event.preventDefault();
        activateSkill();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keyState.delete(event.key);
      updateKeys();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [activateSkill, libraryOpen, paintStick]);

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
  const freshwater = usesRiverScene(selectedFish);
  function selectPartner(id: PlayerFishId) {
    setSelectedFish(id);
    setPreviewNext(false);
  }
  const cooldownLeft = Math.max(0, (skillCooldownEnd - skillClock) / 1000);
  const skillActive = skillClock < skillActiveUntil;
  const visibleCast = skillCast && skillClock < skillCast.startedAt + SKILL_CAST_VISUAL_MS ? skillCast : null;

  const updateStick = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    const max = rect.width * JOYSTICK_MAX_TRAVEL_RATIO;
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
  };

  const releaseStick = () => {
    activeOceanPointerRef.current = null;
    activeJoystickPointerRef.current = null;
    inputRef.current = { x: 0, y: 0 };
    paintStick(inputRef.current);
  };

  const beginJoystickPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (stageRef.current !== "playing") return;
    event.preventDefault();
    event.stopPropagation();
    activeJoystickPointerRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateStick(event);
  };

  const moveJoystickPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activeJoystickPointerRef.current !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    // Keep accepting movement for the active touch even if a mobile browser
    // reports pointer capture as lost while the finger crosses the knob edge.
    updateStick(event);
  };

  const endJoystickPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activeJoystickPointerRef.current !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    releaseStick();
  };

  const updateOceanPointer = (event: React.PointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-game-control]")) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const pointerX = ((event.clientX - rect.left) / rect.width) * 100;
    const pointerY = ((event.clientY - rect.top) / rect.height) * 100;
    const dx = pointerX - playerRef.current.x;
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
    <main className="game-shell">
      <audio ref={musicRef} src="/audio/junior-conquerer.mp3" preload="auto" loop />
      <section
        ref={oceanRef}
        data-region={freshwater ? "river" : sea}
        className={`ocean stage-${stage} habitat-${selectedFish} ${freshwater ? "freshwater" : ""} ${skillActive ? "skill-active" : ""}`}
        aria-label="Fish Eat Fish 游戏区"
        onPointerDown={(event) => {
          if (stageRef.current !== "playing") return;
          const target = event.target as HTMLElement;
          if (target.closest("[data-game-control]")) return;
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
        onPointerCancel={releaseStick}
      >
        <div className="world-scroll" aria-hidden="true">
          <div className="parallax-layer parallax-far" />
          <div className="parallax-layer parallax-mid" />
          <div className="parallax-layer parallax-near" />
        </div>
        {(stage === "playing" || stage === "paused") && <>
          <Waterscape region={freshwater ? "river" : sea} />
          {splash && <div aria-hidden="true" key={splash.time} className={`water-splash ${splash.landing ? "landing" : ""}`} style={{left: splash.x + "%"}}>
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
                <span className="depth-label">{freshwater ? "河流" : seaNames[sea]}</span>
                <span className="depth-label" ref={depthLabel}>水深 {(snapshot.player.y * .3).toFixed(1)} 米</span>
              </div>
            </header>

            <div
              ref={playerElementRef}
              className="player-wrap"
              data-level={snapshot.level}
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${snapshot.player.x}vw, ${screenY(snapshot.player.y, snapshot.player.y)}vh, 0) translate(-50%, -50%)`,
              }}
            >
              <span className="player-shadow" />
              {visibleCast && (
                <span key={visibleCast.startedAt} className="skill-cast" aria-hidden="true" />
              )}
              {skillActive && (
                <span className="skill-motion" aria-hidden="true">
                  {selectedFish === "orca" && <span className="orca-helper"><Fish player="orca" /></span>}
                </span>
              )}
              <Fish player={selectedFish} level={snapshot.level} />
              <div className="player-level">
                <span>LV.{snapshot.level} {selectedFish === "humpback" && `♥ ${whaleHealth}/2`}</span>
                <i><b style={{ width: `${progress * 100}%` }} /></i>
              </div>
            </div>

            {visibleCast?.targets.map(({ x, y }, index) => (
              <span key={`${visibleCast.startedAt}-${index}`} className="skill-impact" aria-hidden="true"
                style={{ left: `${x}%`, top: `calc(var(--surface) + ${y * 100 / WORLD_VIEW}%)` }} />
            ))}
            {snapshot.entities.map((entity) => {
              const unknown =
                entity.kind === "fish" &&
                entity.species &&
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
                  data-alert-swimmer={entity.alertSwimmer || undefined}
                  className={`entity ${entity.kind === "rock" ? "reef-stone" : entity.kind} ${dangerous ? "dangerous" : "safe"}`}
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translate3d(${entity.x}vw, ${screenY(entity.y, snapshot.player.y)}vh, 0) translate(-50%, -50%)`,
                    width: entity.kind === "cookie" ? 34 : entity.kind === "treasure" ? 90 : entity.kind === "fish" ? "var(--metre)" : entity.size,
                    height: entity.kind === "cookie" ? 34 : entity.kind === "treasure" ? 78 : entity.kind === "fish" ? "calc(var(--metre) * .64)" : entity.size * 0.64,
                  }}
                >
                  {entity.kind === "cookie" && (selectedFish === "minnow" ? <span className="food-glyph">🦐</span> : selectedFish === "mosasaur" ? <span className="food-glyph">🐚</span> : <span className="cookie-art">●</span>)}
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
                  <strong>{selectedFishInfo.skill} · 按 E 或点技能</strong>
                  <small>{selectedFishInfo.effect}</small>
                </div>
              </div>
            )}

            {stage === "playing" && levelFlash && (
              <div className="level-up level-discovery" role="status">
                <strong>{(levelFlash.level - 1) % 3 === 0 ? "外观进阶" : "升级"} · LV.{levelFlash.level}</strong>
                {levelFlash.species && <SpeciesCard id={levelFlash.species} />}
              </div>
            )}

            {skillMessage && <div className="skill-message" role="status">{skillMessage}</div>}

            {stage === "playing" && (
              <div className="controls" data-game-control>
                <div className="control-caption">拖动游泳</div>
                <div
                  className="joystick"
                  onPointerDown={beginJoystickPointer}
                  onPointerMove={moveJoystickPointer}
                  onPointerUp={endJoystickPointer}
                  onPointerCancel={endJoystickPointer}
                  onLostPointerCapture={(event) => {
                    if (activeJoystickPointerRef.current === event.pointerId) releaseStick();
                  }}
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
            <div className="hero-fish"><Fish player="sturgeon" /></div>
            <div className="brand-lockup">
              <span className="eyebrow">江海生物探险</span>
              <h1><em>FISH</em> EAT FISH</h1>
              <p>从浙江的江海出发</p>
            </div>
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
                  <span>手机一起玩</span>
                  <strong>扫码进入</strong>
                  <small>用手机打开海底冒险</small>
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
                <small>今日冒险</small>
                <strong>吃饼干 · 长大 · 找秘宝</strong>
              </div>
            </div>
            <button type="button" className="start-button" onClick={() => setStage("select")}>
              <span>选择水域伙伴</span>
              <b>➤</b>
            </button>
            <button type="button" className="library-entry" onClick={() => setLibraryOpen(true)}>翻开江海生物知识库 ↗</button>
            <div className="menu-footer">
              <span>最高分 {bestScore}</span>
              <span>拖动摇杆控制方向</span>
            </div>
          </div>
        )}

        {stage === "select" && (
          <div className="select-screen">
            <header className="select-header">
              <button type="button" className="select-back" onClick={() => setStage("menu")} aria-label="返回首页">‹</button>
              <div>
                <span>江海生物图鉴</span>
                <h1>选择你的水域伙伴</h1>
                {freshwater ? <p>从家乡水域游向远洋</p> : <label className="sea-picker">出发海域 <select value={sea} onChange={e => setSea(e.target.value as Sea)}>
                  {Object.entries(seaNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select></label>}
              </div>
              <span className="select-count">图鉴 <strong>{FISH_CHOICES.filter(fish => discoveries.includes(fish.id)).length}</strong> / {FISH_CHOICES.length}</span>
            </header>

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

              <aside className="fish-profile">
                <div className="profile-title">
                  <div>
                    <span>{selectedFishInfo.collection} · 自然观察</span>
                    <h2>{selectedFishInfo.name}</h2>
                  </div>
                  <b>{discoveries.includes(selectedFish) ? "已收录" : "待探索"}</b>
                </div>
                <p className="nature-note">{selectedFishInfo.fact}</p>
                <button type="button" className="profile-read" onClick={() => setLibraryOpen(true)}>观察细节与资料出处 ↗</button>
                <div className="skill-card">
                  <span className={`skill-emblem emblem-${selectedFish}`}>{selectedFishInfo.icon}</span>
                  <div><small>游戏技能</small><strong>{selectedFishInfo.skill}</strong><p>{selectedFishInfo.effect}</p></div>
                  <span className="cooldown-label">{selectedFishInfo.cooldown}s</span>
                </div>

              </aside>
            </div>

            <nav className="collection-tabs" aria-label="选择探索水域">
              {(["中国水域", "远洋伙伴", "史前海洋"] as const).map(collection =>
                <button key={collection} type="button" aria-pressed={selectedFishInfo.collection === collection}
                  onClick={() => { if (selectedFishInfo.collection !== collection) selectPartner(FISH_CHOICES.find(fish => fish.collection === collection)!.id); }}>
                  {collection} <small>{FISH_CHOICES.filter(fish => fish.collection === collection).length}</small>
                </button>
              )}
            </nav>
            <div className="select-actions">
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

              <button type="button" className="launch-button" onClick={resetGame}>
                <span>带上 {selectedFishInfo.name}</span>
                <strong>开始冒险</strong>
                <b>➤</b>
              </button>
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
                <button type="button" className="primary-modal-button" onClick={resetGame}>再玩一局</button>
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
                <button type="button" className="primary-modal-button" onClick={resetGame}>继续冒险</button>
              </footer>
            </div>
          </div>
        )}

        {libraryOpen && (
          <KnowledgeLibrary initialId={stage === "select" ? selectedFish : "river"}
            onClose={() => setLibraryOpen(false)} />
        )}

        <div className="rotate-notice">
          <span>↻</span>
          <strong>转动手机，横屏冒险</strong>
          <small>大海横着看更精彩</small>
        </div>
      </section>
    </main>
  );
}
