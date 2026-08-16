(() => {
  "use strict";

  const SAVE_KEY = "evergreen-endless-garden-v1";
  const MAX_DPR = 2;
  const TAU = Math.PI * 2;

  const RARITIES = {
    common: {
      id: "common",
      label: "COMMON",
      chance: 51,
      growth: 1,
      glow: "#7be6a7",
      glowSoft: "#a4ffbd",
      leaf: "#4eaa71",
      leafLight: "#b9f58a",
      leafDark: "#176957",
      trunk: "#79523c",
      trunkLight: "#b37b53",
      seedLight: "#d6ff9a",
      seedDark: "#42b47d",
    },
    uncommon: {
      id: "uncommon",
      label: "UNCOMMON",
      chance: 28,
      growth: 1.1,
      glow: "#a9f377",
      glowSoft: "#e0ff9b",
      leaf: "#76c75f",
      leafLight: "#dcff8d",
      leafDark: "#267553",
      trunk: "#70523a",
      trunkLight: "#c1995c",
      seedLight: "#efffa3",
      seedDark: "#64bd63",
    },
    rare: {
      id: "rare",
      label: "RARE",
      chance: 13,
      growth: 1.24,
      glow: "#65dcff",
      glowSoft: "#b0f3ff",
      leaf: "#46aeda",
      leafLight: "#a7f6ff",
      leafDark: "#1f5c88",
      trunk: "#54627c",
      trunkLight: "#91bdd0",
      seedLight: "#b2f9ff",
      seedDark: "#3088c5",
    },
    epic: {
      id: "epic",
      label: "EPIC",
      chance: 5.8,
      growth: 1.43,
      glow: "#d188ff",
      glowSoft: "#f0b7ff",
      leaf: "#aa61d5",
      leafLight: "#e3b2ff",
      leafDark: "#593687",
      trunk: "#6a5278",
      trunkLight: "#b68bc2",
      seedLight: "#edc1ff",
      seedDark: "#8751c4",
    },
    legendary: {
      id: "legendary",
      label: "LEGENDARY",
      chance: 1.8,
      growth: 1.72,
      glow: "#ffca5f",
      glowSoft: "#fff0a4",
      leaf: "#e79b3b",
      leafLight: "#fff098",
      leafDark: "#99522e",
      trunk: "#76503c",
      trunkLight: "#d7a35f",
      seedLight: "#fff2a5",
      seedDark: "#d1832f",
    },
    mythic: {
      id: "mythic",
      label: "MYTHIC",
      chance: 0.4,
      growth: 2.15,
      glow: "#ff8fd3",
      glowSoft: "#ffd0f0",
      leaf: "#dd5dac",
      leafLight: "#ffd0e8",
      leafDark: "#71316f",
      trunk: "#784d80",
      trunkLight: "#f098c2",
      seedLight: "#ffd0ef",
      seedDark: "#bd3c94",
    },
  };

  const TRAITS = [
    { id: "solar", name: "Solar-kissed", short: "+18% leaf yield", growth: 1.08, description: "Drinks in daylight and turns it into a soft, steady surge." },
    { id: "breezy", name: "Breeze-bent", short: "+10% growth speed", growth: 1.1, description: "Flexible boughs lean into every passing sky current." },
    { id: "dewy", name: "Dewbound", short: "+14% sap trickle", growth: 1.04, description: "Morning dew settles in its roots and brightens each new ring." },
    { id: "starlit", name: "Starlit", short: "+8% sunlight power", growth: 1.08, description: "The canopy stores tiny points of night light for dawn." },
    { id: "old-soul", name: "Old Soul", short: "+12% milestone growth", growth: 1.12, description: "An ancient pattern gives every growth ring a little extra reach." },
  ];

  const FIRST_NAMES = [
    "Lumen", "Moss", "Dawn", "Velvet", "Echo", "Cinder", "Halo", "Opal", "Bracken", "Nova",
    "Mistral", "Sable", "Aster", "Sol", "Fern", "Juniper", "Clover", "Aurelia", "Nectar", "Morrow",
  ];
  const LAST_NAMES = [
    "Willow", "Cedar", "Ash", "Bloom", "Oak", "Spruce", "Wisp", "Grove", "Pine", "Elder",
    "Laurel", "Thorn", "Maple", "Briar", "Bough", "Crown", "Hollow", "Rowan", "Birch", "Root",
  ];

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const bottomSheet = document.querySelector(".bottom-sheet");
  const elements = {
    treeName: document.getElementById("treeName"),
    treeTrait: document.getElementById("treeTrait"),
    rarityBadge: document.getElementById("rarityBadge"),
    heightValue: document.getElementById("heightValue"),
    growthRate: document.getElementById("growthRate"),
    zoomStatus: document.getElementById("zoomStatus"),
    biomeName: document.getElementById("biomeName"),
    sapValue: document.getElementById("sapValue"),
    levelValue: document.getElementById("levelValue"),
    levelPct: document.getElementById("levelPct"),
    levelProgress: document.getElementById("levelProgress"),
    currentMilestone: document.getElementById("currentMilestone"),
    nextMilestone: document.getElementById("nextMilestone"),
    seedCount: document.getElementById("seedCount"),
    growButton: document.getElementById("growButton"),
    growLabel: document.getElementById("growLabel"),
    growSubLabel: document.getElementById("growSubLabel"),
    pauseButton: document.getElementById("pauseButton"),
    pauseIcon: document.getElementById("pauseIcon"),
    soundButton: document.getElementById("soundButton"),
    helpButton: document.getElementById("helpButton"),
    photoButton: document.getElementById("photoButton"),
    detailsButton: document.getElementById("detailsButton"),
    collectionButton: document.getElementById("collectionButton"),
    marketButton: document.getElementById("marketButton"),
    sapButton: document.getElementById("sapButton"),
    tapHint: document.getElementById("tapHint"),
    toast: document.getElementById("toast"),
    modalBackdrop: document.getElementById("modalBackdrop"),
    modalSheet: document.getElementById("modalSheet"),
    modalTitle: document.getElementById("modalTitle"),
    modalKicker: document.getElementById("modalKicker"),
    modalContent: document.getElementById("modalContent"),
    closeModalButton: document.getElementById("closeModalButton"),
  };

  let viewport = { width: 0, height: 0, dpr: 1 };
  let scene = { baseX: 0, baseY: 0, topY: 0, sheetHeight: 290 };
  let camera = { scale: 24, target: 24 };
  let gameClock = 0;
  let lastFrame = performance.now();
  let lastUIUpdate = 0;
  let lastSaveAt = 0;
  let isGrowing = false;
  let modalMode = null;
  let toastTimeout = null;
  let lastNourishParticle = 0;
  let hintTimeout = null;
  let audioContext = null;
  let audioMaster = null;
  let previousLevel = null;

  const ambient = [];
  const effects = [];
  const cloudBank = [
    { x: 0.1, y: 0.18, size: 0.56, alpha: 0.09, speed: 0.009 },
    { x: 0.72, y: 0.28, size: 0.38, alpha: 0.1, speed: -0.007 },
    { x: 0.36, y: 0.51, size: 0.72, alpha: 0.055, speed: 0.005 },
    { x: 0.87, y: 0.61, size: 0.45, alpha: 0.05, speed: -0.004 },
  ];

  function safeNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, amount) {
    return a + (b - a) * amount;
  }

  function smoothFactor(rate, dt) {
    return 1 - Math.exp(-rate * dt);
  }

  function hashNumber(seed) {
    let t = seed + 0x6d2b79f5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function seeded(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let value = t;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomId() {
    return Math.floor(Math.random() * 0x7fffffff);
  }

  function getRarity(id) {
    return RARITIES[id] || RARITIES.common;
  }

  function getTrait(tree) {
    return TRAITS.find((trait) => trait.id === tree.traitId) || TRAITS[0];
  }

  function chooseRarity(random = Math.random()) {
    let remainder = random * 100;
    for (const rarity of Object.values(RARITIES)) {
      remainder -= rarity.chance;
      if (remainder <= 0) return rarity.id;
    }
    return "common";
  }

  function formatDistance(value) {
    if (!Number.isFinite(value)) return "∞ m";
    const units = ["m", "km", "Mm", "Gm", "Tm", "Pm", "Em", "Zm", "Ym"];
    let amount = Math.max(0, value);
    let unitIndex = 0;
    while (amount >= 1000 && unitIndex < units.length - 1) {
      amount /= 1000;
      unitIndex += 1;
    }
    let decimals = amount < 10 ? 1 : amount < 100 ? 1 : 0;
    if (unitIndex === units.length - 1 && amount >= 1000) {
      return `${amount.toExponential(2)} ${units[unitIndex]}`;
    }
    return `${amount.toFixed(decimals)} ${units[unitIndex]}`;
  }

  function formatCompact(value) {
    if (!Number.isFinite(value)) return "∞";
    if (value < 1000) return Math.floor(value).toLocaleString();
    const units = ["K", "M", "B", "T", "Qa", "Qi"];
    let amount = value;
    let index = -1;
    while (amount >= 1000 && index < units.length - 1) {
      amount /= 1000;
      index += 1;
    }
    return `${amount.toFixed(amount >= 100 ? 0 : 1)}${units[index] || "∞"}`;
  }

  function formatRate(rate) {
    return `+${formatDistance(rate * 60)}/min`;
  }

  function withAlpha(hex, alpha) {
    const normalized = hex.replace("#", "");
    const bigint = parseInt(normalized.length === 3
      ? normalized.split("").map((character) => character + character).join("")
      : normalized, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function createSeed(forcedRarity, forcedSeed) {
    const seed = forcedSeed ?? randomId();
    const random = seeded(seed);
    const rarity = getRarity(forcedRarity || chooseRarity(random()));
    const trait = TRAITS[Math.floor(random() * TRAITS.length)];
    const first = FIRST_NAMES[Math.floor(random() * FIRST_NAMES.length)];
    const last = LAST_NAMES[Math.floor(random() * LAST_NAMES.length)];
    return {
      id: `seed-${seed}-${Math.floor(random() * 9999)}`,
      genome: seed,
      name: `${first} ${last}`,
      rarity: rarity.id,
      traitId: trait.id,
      discoveredAt: Date.now(),
    };
  }

  function createTreeFromSeed(seed, startingHeight) {
    const random = seeded(seed.genome + 38);
    return {
      id: `tree-${seed.genome}-${Date.now()}`,
      genome: seed.genome,
      name: seed.name,
      rarity: seed.rarity,
      traitId: seed.traitId,
      height: safeNumber(startingHeight, 4.2 + random() * 2.6),
      age: 0,
      lifetimeGrowth: 0,
      plantedAt: Date.now(),
    };
  }

  function createInitialState() {
    const starter = {
      id: "tree-lumen-starter",
      genome: 7281642,
      name: "Lumen Willow",
      rarity: "uncommon",
      traitId: "solar",
      height: 12.4,
      age: 0,
      lifetimeGrowth: 0,
      plantedAt: Date.now(),
    };
    return {
      tree: starter,
      sap: 240,
      sapProgress: 0,
      seeds: [
        createSeed("common", 93721),
        createSeed("uncommon", 220933),
        createSeed("rare", 810271),
      ],
      archivedTrees: 0,
      totalHeightGrown: 0,
      paused: false,
      tapPower: 0,
      fertilizerUntil: 0,
      settings: { sound: false, hasTapped: false },
      lastSaved: Date.now(),
    };
  }

  function normalizeState(raw) {
    const fallback = createInitialState();
    if (!raw || typeof raw !== "object" || !raw.tree) return fallback;
    const sourceTree = raw.tree;
    const tree = {
      id: typeof sourceTree.id === "string" ? sourceTree.id : fallback.tree.id,
      genome: safeNumber(sourceTree.genome, fallback.tree.genome),
      name: typeof sourceTree.name === "string" ? sourceTree.name.slice(0, 36) : fallback.tree.name,
      rarity: getRarity(sourceTree.rarity).id,
      traitId: getTrait(sourceTree).id,
      height: clamp(safeNumber(sourceTree.height, fallback.tree.height), 0.2, Number.MAX_VALUE / 100),
      age: Math.max(0, safeNumber(sourceTree.age, 0)),
      lifetimeGrowth: Math.max(0, safeNumber(sourceTree.lifetimeGrowth, 0)),
      plantedAt: safeNumber(sourceTree.plantedAt, Date.now()),
    };
    const seeds = Array.isArray(raw.seeds)
      ? raw.seeds.slice(0, 24).map((seed, index) => ({
        id: typeof seed.id === "string" ? seed.id : `restored-${index}`,
        genome: safeNumber(seed.genome, randomId()),
        name: typeof seed.name === "string" ? seed.name.slice(0, 36) : "Mystery Seed",
        rarity: getRarity(seed.rarity).id,
        traitId: TRAITS.some((trait) => trait.id === seed.traitId) ? seed.traitId : TRAITS[0].id,
        discoveredAt: safeNumber(seed.discoveredAt, Date.now()),
      }))
      : fallback.seeds;
    return {
      tree,
      sap: Math.max(0, safeNumber(raw.sap, fallback.sap)),
      sapProgress: clamp(safeNumber(raw.sapProgress, 0), 0, 0.999),
      seeds,
      archivedTrees: Math.max(0, Math.floor(safeNumber(raw.archivedTrees, 0))),
      totalHeightGrown: Math.max(0, safeNumber(raw.totalHeightGrown, 0)),
      paused: Boolean(raw.paused),
      tapPower: 0,
      fertilizerUntil: Math.max(0, safeNumber(raw.fertilizerUntil, 0)),
      settings: {
        sound: Boolean(raw.settings?.sound),
        hasTapped: Boolean(raw.settings?.hasTapped),
      },
      lastSaved: safeNumber(raw.lastSaved, Date.now()),
    };
  }

  function restoreState() {
    try {
      const saved = localStorage.getItem(SAVE_KEY);
      if (!saved) return createInitialState();
      const restored = normalizeState(JSON.parse(saved));
      const awaySeconds = clamp((Date.now() - restored.lastSaved) / 1000, 0, 60 * 60 * 8);
      if (!restored.paused && awaySeconds > 5) {
        const offlineRate = getBaseGrowthRate(restored.tree) * 0.45;
        const bonus = offlineRate * awaySeconds;
        restored.tree.height += bonus;
        restored.tree.lifetimeGrowth += bonus;
        restored.totalHeightGrown += bonus;
        restored.sap += Math.floor(bonus * 1.1);
      }
      restored.lastSaved = Date.now();
      return restored;
    } catch (error) {
      return createInitialState();
    }
  }

  let state = restoreState();

  function saveGame() {
    try {
      const snapshot = {
        ...state,
        tapPower: 0,
        lastSaved: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    } catch (error) {
      // The game remains playable when a private browser window blocks storage.
    }
  }

  function getBaseGrowthRate(tree = state.tree) {
    const rarity = getRarity(tree.rarity);
    const trait = getTrait(tree);
    const heightFactor = 1 + Math.log10(Math.max(1, tree.height)) * 0.14;
    return (0.056 + Math.sqrt(Math.max(0, tree.height)) * 0.0075) * rarity.growth * trait.growth * heightFactor;
  }

  function getGrowthRate() {
    let multiplier = 1 + clamp(state.tapPower, 0, 2.4) * 0.2;
    if (isGrowing) multiplier *= 3.2;
    if (Date.now() < state.fertilizerUntil) multiplier *= 1.45;
    return getBaseGrowthRate() * multiplier;
  }

  function getLevelData(height = state.tree.height) {
    const safeHeight = Math.max(0.1, height);
    const step = Math.floor(Math.log2(safeHeight / 8));
    const ring = Math.max(1, 4 + step);
    const current = 8 * Math.pow(2, ring - 4);
    const next = current * 2;
    const progress = clamp((safeHeight - current) / Math.max(0.0001, next - current), 0, 1);
    return { ring, current, next, progress };
  }

  function getBiome(height) {
    if (height < 24) return "Dawn Canopy";
    if (height < 70) return "Cloudstep Grove";
    if (height < 220) return "Mistral Shelf";
    if (height < 800) return "Aurora Reach";
    if (height < 2500) return "Starlight Wilds";
    if (height < 10000) return "Moonroot Expanse";
    return "The Endless Above";
  }

  function getScene() {
    const rect = bottomSheet.getBoundingClientRect();
    const sheetHeight = rect.height || 290;
    const baseY = viewport.height - sheetHeight + Math.min(52, sheetHeight * 0.19);
    return {
      sheetHeight,
      baseX: viewport.width * 0.515,
      baseY,
      topY: Math.max(144, viewport.height * 0.18),
    };
  }

  function calculateTargetScale() {
    const available = Math.max(120, scene.baseY - scene.topY);
    const height = Math.max(0.1, state.tree.height);
    // No lower zoom limit: as the height climbs, the world can keep widening forever.
    return Math.min(43, Math.max(Number.MIN_VALUE, available / (height * 1.12 + 3.5)));
  }

  function resizeCanvas() {
    const isFirstSize = viewport.width === 0 || viewport.height === 0;
    const rect = canvas.getBoundingClientRect();
    viewport.width = Math.max(1, rect.width);
    viewport.height = Math.max(1, rect.height);
    viewport.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(viewport.width * viewport.dpr);
    canvas.height = Math.round(viewport.height * viewport.dpr);
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    scene = getScene();
    camera.target = calculateTargetScale();
    if (isFirstSize || !Number.isFinite(camera.scale) || camera.scale <= 0) {
      camera.scale = camera.target;
    }
    createAmbient();
  }

  function createAmbient() {
    ambient.length = 0;
    const count = Math.round(clamp(viewport.width / 4, 65, 115));
    const random = seeded(18022);
    for (let index = 0; index < count; index += 1) {
      ambient.push({
        x: random(),
        y: random() * 0.77,
        size: 0.45 + random() * 1.8,
        drift: (random() - 0.5) * 0.25,
        speed: 0.08 + random() * 0.22,
        phase: random() * TAU,
        brightness: 0.16 + random() * 0.55,
      });
    }
  }

  function updateScene(dt) {
    scene = getScene();
    camera.target = calculateTargetScale();
    camera.scale = lerp(camera.scale, camera.target, smoothFactor(0.44, dt));
  }

  function drawSky(time) {
    const { width, height } = viewport;
    const palette = getRarity(state.tree.rarity);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "#061e38");
    gradient.addColorStop(0.33, "#0b4559");
    gradient.addColorStop(0.7, "#167266");
    gradient.addColorStop(1, "#0a3d4c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const dawn = ctx.createRadialGradient(width * 0.64, height * 0.22, 0, width * 0.64, height * 0.22, Math.max(width, height) * 0.64);
    dawn.addColorStop(0, withAlpha(palette.glowSoft, 0.22));
    dawn.addColorStop(0.38, withAlpha(palette.glow, 0.075));
    dawn.addColorStop(1, "rgba(5, 30, 48, 0)");
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, width, height);

    const haze = ctx.createLinearGradient(0, height * 0.44, 0, height * 0.8);
    haze.addColorStop(0, "rgba(195, 255, 211, 0)");
    haze.addColorStop(1, "rgba(127, 255, 185, .095)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (const mote of ambient) {
      const x = mote.x * width + Math.sin(time * mote.speed + mote.phase) * (13 + mote.size * 3);
      const y = mote.y * height + Math.cos(time * mote.speed * 0.82 + mote.phase) * 8;
      const alpha = mote.brightness * (0.45 + Math.sin(time * 1.1 + mote.phase) * 0.2);
      ctx.fillStyle = withAlpha(palette.glowSoft, alpha);
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCloud(x, y, scale, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#c3f6dd";
    ctx.beginPath();
    ctx.ellipse(x, y, scale * 0.56, scale * 0.2, 0, 0, TAU);
    ctx.ellipse(x - scale * 0.29, y + scale * 0.03, scale * 0.3, scale * 0.16, 0, 0, TAU);
    ctx.ellipse(x + scale * 0.26, y + scale * 0.04, scale * 0.35, scale * 0.16, 0, 0, TAU);
    ctx.ellipse(x + scale * 0.03, y - scale * 0.11, scale * 0.32, scale * 0.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawBackgroundLayers(time) {
    const { width, height } = viewport;
    const zoomWave = clamp(Math.log10(Math.max(1, state.tree.height)) * 0.08, 0, 0.2);
    for (const cloud of cloudBank) {
      const wrapped = ((cloud.x + time * cloud.speed) % 1 + 1) % 1;
      drawCloud((wrapped - 0.08) * (width * 1.16), cloud.y * height, cloud.size * width * (1 + zoomWave), cloud.alpha);
      if (wrapped < 0.13 || wrapped > 0.9) {
        drawCloud((wrapped + (wrapped < 0.13 ? 0.92 : -0.92)) * (width * 1.16), cloud.y * height, cloud.size * width * (1 + zoomWave), cloud.alpha);
      }
    }

    const horizon = Math.min(scene.baseY + 28, height * 0.75);
    ctx.save();
    ctx.globalAlpha = 0.57;
    ctx.fillStyle = "#0a4d54";
    ctx.beginPath();
    ctx.moveTo(0, horizon + 34);
    ctx.lineTo(0, horizon - 6);
    for (let x = -40; x <= width + 40; x += 28) {
      const wave = Math.sin(x * 0.026 + time * 0.08) * 10 + Math.sin(x * 0.071) * 4;
      ctx.lineTo(x, horizon - 9 - wave);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.48;
    ctx.fillStyle = "#073947";
    ctx.beginPath();
    ctx.moveTo(0, horizon + 38);
    ctx.lineTo(0, horizon + 7);
    for (let x = -40; x <= width + 40; x += 22) {
      const wave = Math.sin(x * 0.055 - time * 0.12) * 6 + Math.sin(x * 0.12) * 3;
      ctx.lineTo(x, horizon + 5 - wave);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function trunkPoint(t, time) {
    const height = state.tree.height;
    const scale = camera.scale;
    const random = seeded(state.tree.genome + 441);
    const bendA = random() * TAU;
    const bendB = random() * TAU;
    const worldSway = height * (
      Math.sin(t * 4.2 + bendA + time * 0.18) * 0.014 * (1 - t * 0.3)
      + Math.sin(t * 9.5 + bendB) * 0.004
    );
    const crownLean = Math.sin(time * 0.11 + bendB) * height * 0.008 * t * t;
    return {
      x: scene.baseX + (worldSway + crownLean) * scale,
      y: scene.baseY - height * t * scale,
    };
  }

  function drawLeafCluster(x, y, radius, index, time, palette, density = 1) {
    const random = seeded(state.tree.genome + index * 1009);
    const count = Math.max(3, Math.round((4 + random() * 4) * density));
    ctx.save();
    for (let leaf = 0; leaf < count; leaf += 1) {
      const angle = random() * TAU;
      const distance = radius * (0.1 + random() * 0.62);
      const bob = Math.sin(time * (0.8 + random() * 0.5) + index + leaf) * 1.1;
      const leafX = x + Math.cos(angle) * distance;
      const leafY = y + Math.sin(angle) * distance * 0.66 + bob;
      const leafW = Math.max(2.5, radius * (0.38 + random() * 0.2));
      const leafH = Math.max(2.2, radius * (0.28 + random() * 0.18));
      ctx.fillStyle = leaf % 4 === 0 ? palette.leafLight : leaf % 3 === 0 ? palette.leafDark : palette.leaf;
      ctx.beginPath();
      ctx.ellipse(leafX, leafY, leafW, leafH, angle * 0.38, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = palette.glowSoft;
    ctx.beginPath();
    ctx.ellipse(x - radius * 0.18, y - radius * 0.22, radius * 0.48, radius * 0.31, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawTree(time) {
    const tree = state.tree;
    const palette = getRarity(tree.rarity);
    const height = tree.height;
    const scale = camera.scale;
    const logHeight = Math.log2(Math.max(2, height));
    const branchCount = Math.floor(clamp(11 + logHeight * 4.2, 12, 39));
    const trunkWidth = clamp((0.32 + Math.log10(Math.max(1, height)) * 0.105) * scale, 2.4, 17);
    const lower = trunkPoint(0, time);
    const top = trunkPoint(1, time);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const auraSize = clamp(75 + logHeight * 22, 70, 210);
    const aura = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, auraSize);
    aura.addColorStop(0, withAlpha(palette.glowSoft, tree.rarity === "common" ? 0.09 : 0.19));
    aura.addColorStop(0.48, withAlpha(palette.glow, 0.055));
    aura.addColorStop(1, withAlpha(palette.glow, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(top.x, top.y, auraSize, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Roots remain visible as the camera pulls away, anchoring an otherwise endless tree.
    ctx.save();
    ctx.lineCap = "round";
    for (let rootIndex = 0; rootIndex < 5; rootIndex += 1) {
      const rootRandom = seeded(tree.genome + rootIndex * 109);
      const side = rootIndex % 2 === 0 ? -1 : 1;
      const rootLength = (0.32 + rootRandom() * 0.38) * height * scale;
      ctx.strokeStyle = palette.trunk;
      ctx.lineWidth = Math.max(1.4, trunkWidth * (0.28 + rootRandom() * 0.15));
      ctx.beginPath();
      ctx.moveTo(lower.x + (rootIndex - 2) * trunkWidth * 0.35, lower.y + 1);
      ctx.quadraticCurveTo(
        lower.x + side * rootLength * 0.32,
        lower.y + rootLength * 0.035,
        lower.x + side * rootLength,
        lower.y + rootLength * (0.025 + rootRandom() * 0.08),
      );
      ctx.stroke();
    }
    ctx.restore();

    // Main trunk halo and body.
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const path = new Path2D();
    const segments = 32;
    for (let segment = 0; segment <= segments; segment += 1) {
      const point = trunkPoint(segment / segments, time);
      if (segment === 0) path.moveTo(point.x, point.y);
      else path.lineTo(point.x, point.y);
    }
    ctx.strokeStyle = withAlpha(palette.glow, 0.17);
    ctx.lineWidth = trunkWidth + 10;
    ctx.shadowColor = withAlpha(palette.glow, 0.45);
    ctx.shadowBlur = 14;
    ctx.stroke(path);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = palette.trunk;
    ctx.lineWidth = trunkWidth;
    ctx.stroke(path);
    ctx.strokeStyle = withAlpha(palette.trunkLight, 0.72);
    ctx.lineWidth = Math.max(0.85, trunkWidth * 0.24);
    ctx.translate(-trunkWidth * 0.14, 0);
    ctx.stroke(path);
    ctx.restore();

    const branchData = [];
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let index = 0; index < branchCount; index += 1) {
      const random = seeded(tree.genome + 7103 + index * 47);
      const ordering = (index + 0.5 + (random() - 0.5) * 0.65) / branchCount;
      const t = 0.11 + Math.pow(clamp(ordering, 0, 1), 0.78) * 0.79;
      const start = trunkPoint(t, time);
      const side = random() > 0.5 ? 1 : -1;
      const branchLength = height * (0.065 + random() * 0.083) * (1.08 - t * 0.39);
      const animatedReach = 0.91 + Math.sin(time * 0.56 + index * 2.17) * 0.035;
      const screenLength = branchLength * scale * animatedReach;
      const up = 0.27 + random() * 0.34;
      const curve = (random() - 0.5) * screenLength * 0.34;
      const controlX = start.x + side * screenLength * (0.43 + random() * 0.08);
      const controlY = start.y - screenLength * (up * 0.44) + curve * 0.16;
      const endX = start.x + side * screenLength;
      const endY = start.y - screenLength * up;
      const width = clamp(trunkWidth * (0.2 + (1 - t) * 0.23), 1, 6.4);

      ctx.strokeStyle = palette.trunk;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(controlX, controlY, endX, endY);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(palette.trunkLight, 0.56);
      ctx.lineWidth = Math.max(0.65, width * 0.25);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y - width * 0.14);
      ctx.quadraticCurveTo(controlX, controlY - width * 0.12, endX, endY);
      ctx.stroke();

      branchData.push({ x: endX, y: endY, radius: clamp(6 + screenLength * 0.29, 7, 27), index, t });
      if (index % 3 === 0) {
        const midX = (start.x + controlX) * 0.5;
        const midY = (start.y + controlY) * 0.5;
        branchData.push({ x: midX, y: midY, radius: clamp(4 + screenLength * 0.16, 5, 15), index: index + 84, t });
      }
    }
    ctx.restore();

    for (const branch of branchData) {
      const depth = 0.72 + branch.t * 0.34;
      drawLeafCluster(branch.x, branch.y, branch.radius, branch.index, time, palette, depth);
    }

    // Crown leaves are a separate live layer, so the top keeps visibly budding as the tree expands.
    const crownRandom = seeded(tree.genome + 1111);
    const crownCount = Math.floor(clamp(10 + logHeight * 2, 12, 24));
    for (let index = 0; index < crownCount; index += 1) {
      const angle = (index / crownCount) * TAU + crownRandom() * 0.38 + time * 0.015;
      const radius = clamp(14 + crownRandom() * 17 + logHeight * 1.8, 15, 36);
      const distance = 10 + crownRandom() * (15 + logHeight * 3);
      const x = top.x + Math.cos(angle) * distance * 1.08;
      const y = top.y + Math.sin(angle) * distance * 0.7 + 9;
      drawLeafCluster(x, y, radius * 0.63, 400 + index, time, palette, 0.86);
    }

    // A little living light runs along the trunk during a held nourish action.
    if (isGrowing || Date.now() < state.fertilizerUntil) {
      const progress = (time * 0.48) % 1;
      const point = trunkPoint(progress, time);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = withAlpha(palette.glowSoft, 0.86);
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2.1 + Math.sin(time * 5) * 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawEffects() {
    const palette = getRarity(state.tree.rarity);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const effect of effects) {
      const life = clamp(1 - effect.age / effect.life, 0, 1);
      const opacity = effect.type === "sun" ? life * 0.9 : life * 0.78;
      ctx.fillStyle = withAlpha(effect.color || palette.glowSoft, opacity);
      ctx.shadowColor = effect.color || palette.glow;
      ctx.shadowBlur = effect.type === "sun" ? 11 : 6;
      ctx.beginPath();
      if (effect.type === "leaf") {
        ctx.ellipse(effect.x, effect.y, effect.size * 0.58, effect.size, effect.rotation, 0, TAU);
      } else {
        ctx.arc(effect.x, effect.y, Math.max(0.6, effect.size * (0.35 + life * 0.65)), 0, TAU);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  function updateEffects(dt) {
    for (let index = effects.length - 1; index >= 0; index -= 1) {
      const effect = effects[index];
      effect.age += dt;
      if (effect.type === "sun") {
        effect.x += effect.vx * dt;
        effect.y += effect.vy * dt;
        effect.vy += 12 * dt;
      } else if (effect.type === "leaf") {
        effect.x += effect.vx * dt + Math.sin(gameClock * 3 + effect.phase) * 0.25;
        effect.y += effect.vy * dt;
        effect.rotation += effect.spin * dt;
      } else {
        effect.x += effect.vx * dt;
        effect.y += effect.vy * dt;
      }
      if (effect.age >= effect.life) effects.splice(index, 1);
    }
  }

  function pushEffect(effect) {
    effects.push(effect);
    if (effects.length > 190) effects.splice(0, effects.length - 190);
  }

  function createSunBurst(x, y, amount = 9) {
    const palette = getRarity(state.tree.rarity);
    for (let index = 0; index < amount; index += 1) {
      const angle = (index / amount) * TAU + Math.random() * 0.35;
      const speed = 16 + Math.random() * 35;
      pushEffect({
        type: "sun",
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 8,
        size: 2 + Math.random() * 2.8,
        color: index % 3 === 0 ? "#fff3a6" : palette.glowSoft,
        age: 0,
        life: 0.65 + Math.random() * 0.4,
      });
    }
  }

  function createNourishTrail() {
    const palette = getRarity(state.tree.rarity);
    const startX = scene.baseX + (Math.random() - 0.5) * 42;
    const startY = scene.baseY + 8;
    const target = trunkPoint(0.2 + Math.random() * 0.75, gameClock);
    const life = 0.55 + Math.random() * 0.38;
    pushEffect({
      type: "spark",
      x: startX,
      y: startY,
      vx: (target.x - startX) / life,
      vy: (target.y - startY) / life,
      size: 1.6 + Math.random() * 2,
      color: palette.glowSoft,
      age: 0,
      life,
    });
    if (Math.random() > 0.58) {
      pushEffect({
        type: "leaf",
        x: target.x,
        y: target.y,
        vx: (Math.random() - 0.5) * 11,
        vy: -7 - Math.random() * 9,
        size: 2.6 + Math.random() * 1.8,
        rotation: Math.random() * TAU,
        spin: (Math.random() - 0.5) * 3,
        phase: Math.random() * TAU,
        color: palette.leafLight,
        age: 0,
        life: 0.8 + Math.random() * 0.5,
      });
    }
  }

  function celebrateMilestone() {
    const palette = getRarity(state.tree.rarity);
    const top = trunkPoint(0.84, gameClock);
    for (let index = 0; index < 26; index += 1) {
      const angle = Math.random() * TAU;
      const speed = 18 + Math.random() * 44;
      pushEffect({
        type: index % 2 ? "sun" : "leaf",
        x: top.x,
        y: top.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 2 + Math.random() * 3.5,
        rotation: Math.random() * TAU,
        spin: (Math.random() - 0.5) * 5,
        phase: Math.random() * TAU,
        color: index % 3 ? palette.glowSoft : "#fff1a4",
        age: 0,
        life: 0.75 + Math.random() * 0.6,
      });
    }
  }

  function updateGame(dt) {
    gameClock += dt;
    state.tapPower = Math.max(0, state.tapPower - dt * 0.43);

    if (!state.paused) {
      const growth = getGrowthRate() * dt;
      state.tree.height += growth;
      state.tree.lifetimeGrowth += growth;
      state.tree.age += dt;
      state.totalHeightGrown += growth;
      state.sapProgress += growth * (1.05 + getRarity(state.tree.rarity).growth * 0.15);
      if (state.sapProgress >= 1) {
        const earned = Math.floor(state.sapProgress);
        state.sap += earned;
        state.sapProgress -= earned;
      }
      const level = getLevelData().ring;
      if (previousLevel !== null && level > previousLevel) {
        celebrateMilestone();
        showToast(`Growth ring ${String(level).padStart(2, "0")} reached — the sky widens.`);
        playTone(698, 0.12, "sine", 0.035);
      }
      previousLevel = level;
    }

    if (isGrowing && gameClock - lastNourishParticle > 0.07) {
      createNourishTrail();
      lastNourishParticle = gameClock;
    }
    updateScene(dt);
    updateEffects(dt);
  }

  function drawFrame() {
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    ctx.clearRect(0, 0, viewport.width, viewport.height);
    drawSky(gameClock);
    drawBackgroundLayers(gameClock);
    drawTree(gameClock);
    drawEffects();
  }

  function updateUI(force = false) {
    if (!force && gameClock - lastUIUpdate < 0.12) return;
    lastUIUpdate = gameClock;
    const tree = state.tree;
    const rarity = getRarity(tree.rarity);
    const trait = getTrait(tree);
    const level = getLevelData();
    const currentRate = state.paused ? 0 : getGrowthRate();
    const fertilizerActive = Date.now() < state.fertilizerUntil;

    elements.treeName.textContent = tree.name;
    elements.treeTrait.textContent = `${trait.name} · ${trait.short}`;
    elements.rarityBadge.textContent = rarity.label;
    elements.rarityBadge.className = `rarity-badge rarity-${rarity.id}`;
    elements.heightValue.textContent = formatDistance(tree.height);
    elements.growthRate.textContent = state.paused ? "growth paused" : formatRate(currentRate);
    const zoomPercent = camera.target > 0 ? Math.round((camera.scale / camera.target - 1) * 100) : 0;
    elements.zoomStatus.textContent = zoomPercent > 3 ? "camera easing out" : "in endless view";
    elements.biomeName.textContent = getBiome(tree.height);
    elements.sapValue.textContent = formatCompact(state.sap);
    elements.levelValue.textContent = String(level.ring).padStart(2, "0");
    elements.levelPct.textContent = `${Math.round(level.progress * 100)}%`;
    elements.levelProgress.style.width = `${Math.max(2, level.progress * 100)}%`;
    elements.currentMilestone.textContent = formatDistance(level.current);
    elements.nextMilestone.textContent = formatDistance(level.next);
    elements.seedCount.textContent = String(state.seeds.length);
    elements.pauseButton.setAttribute("aria-pressed", String(state.paused));
    elements.pauseButton.setAttribute("aria-label", state.paused ? "Resume growth" : "Pause growth");
    elements.pauseIcon.innerHTML = state.paused
      ? '<path d="m8 5.2 10.2 6.8L8 18.8V5.2Z"/>'
      : '<path d="M7.25 4.5h3.1v15h-3.1v-15Zm6.4 0h3.1v15h-3.1v-15Z"/>';
    elements.growButton.classList.toggle("is-growing", isGrowing && !state.paused);
    elements.growLabel.textContent = state.paused ? "GROWTH PAUSED" : isGrowing ? "NOURISHING" : "HOLD TO GROW";
    elements.growSubLabel.textContent = state.paused
      ? "tap pause to resume"
      : fertilizerActive
        ? "sun dew active · +45%"
        : isGrowing
          ? `+ ${Math.round(getGrowthRate() / getBaseGrowthRate() * 100)}% sunlight`
          : "+ 3× sunlight";
  }

  function gameLoop(now) {
    const dt = Math.min(0.06, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    updateGame(dt);
    drawFrame();
    updateUI();
    if (now - lastSaveAt > 5000) {
      saveGame();
      lastSaveAt = now;
    }
    requestAnimationFrame(gameLoop);
  }

  function showToast(message) {
    clearTimeout(toastTimeout);
    elements.toast.textContent = message;
    elements.toast.classList.add("is-showing");
    toastTimeout = setTimeout(() => elements.toast.classList.remove("is-showing"), 2700);
  }

  function setHintVisibility(show) {
    elements.tapHint.classList.toggle("is-visible", show);
  }

  function vibrate(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function startGrowing(event) {
    if (state.paused) {
      showToast("Unpause the garden before nourishing it.");
      return;
    }
    event.preventDefault();
    isGrowing = true;
    elements.growButton.classList.add("is-growing");
    if (event.pointerId !== undefined && elements.growButton.setPointerCapture) {
      try { elements.growButton.setPointerCapture(event.pointerId); } catch (error) { /* ignored */ }
    }
    createSunBurst(scene.baseX, scene.baseY - 24, 6);
    playTone(432, 0.09, "sine", 0.02);
    setHintVisibility(false);
    vibrate(8);
  }

  function stopGrowing() {
    if (!isGrowing) return;
    isGrowing = false;
    elements.growButton.classList.remove("is-growing");
  }

  function handleSkyTap(event) {
    if (modalMode || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    state.tapPower = clamp(state.tapPower + 0.42, 0, 2.4);
    state.settings.hasTapped = true;
    createSunBurst(x, y, 12);
    createSunBurst(scene.baseX, scene.baseY - 36, 5);
    playTone(550 + Math.random() * 120, 0.08, "sine", 0.018);
    setHintVisibility(false);
  }

  function openModal(mode) {
    modalMode = mode;
    renderModal();
    elements.modalBackdrop.classList.remove("is-hidden");
    elements.modalBackdrop.setAttribute("aria-hidden", "false");
    setHintVisibility(false);
    window.setTimeout(() => elements.closeModalButton.focus(), 60);
  }

  function closeModal() {
    modalMode = null;
    elements.modalBackdrop.classList.add("is-hidden");
    elements.modalBackdrop.setAttribute("aria-hidden", "true");
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#039;",
      '"': "&quot;",
    }[character]));
  }

  function seedCard(seed, index) {
    const rarity = getRarity(seed.rarity);
    const trait = getTrait(seed);
    return `
      <article class="seed-item">
        <span class="seed-preview" style="--seed-light:${rarity.seedLight};--seed-dark:${rarity.seedDark}"></span>
        <span>
          <strong>${escapeHTML(seed.name)}</strong>
          <small>${rarity.label} · ${escapeHTML(trait.name)}</small>
        </span>
        <button class="plant-mini" type="button" data-modal-action="plant" data-index="${index}">PLANT</button>
      </article>`;
  }

  function renderModal() {
    if (!modalMode) return;
    const tree = state.tree;
    const rarity = getRarity(tree.rarity);
    const trait = getTrait(tree);
    if (modalMode === "collection") {
      elements.modalKicker.textContent = "YOUR NURSERY";
      elements.modalTitle.textContent = "Seeds & discoveries";
      const seedList = state.seeds.length
        ? state.seeds.map(seedCard).join("")
        : '<p class="modal-intro">Your seed pouch is empty. Call a wild seed below or visit the sap shop.</p>';
      elements.modalContent.innerHTML = `
        <p class="modal-intro">Each seed has a different canopy aura and permanent growth trait. Planting begins a fresh endless skyline.</p>
        <div class="collection-list">${seedList}</div>
        <div class="seed-roll-card">
          <p><b>CALL A WILD SEED</b><br>Let the breeze deliver an unpredictable new genome for 55 sap.</p>
          <button class="primary-modal-button" type="button" data-modal-action="roll" ${state.sap < 55 ? "disabled" : ""}>CALL FOR 55 SAP</button>
        </div>`;
    } else if (modalMode === "details") {
      const level = getLevelData();
      elements.modalKicker.textContent = `${rarity.label} SPECIMEN`;
      elements.modalTitle.textContent = tree.name;
      elements.modalContent.innerHTML = `
        <div class="detail-grid">
          <div class="stat-tile"><small>HEIGHT</small><strong>${formatDistance(tree.height)}</strong></div>
          <div class="stat-tile"><small>GROWTH RING</small><strong>${String(level.ring).padStart(2, "0")}</strong></div>
          <div class="stat-tile"><small>BASE RATE</small><strong>${formatRate(getBaseGrowthRate(tree)).replace("+", "")}</strong></div>
          <div class="stat-tile"><small>TOTAL RAISED</small><strong>${formatDistance(tree.lifetimeGrowth)}</strong></div>
          <div class="stat-tile"><small>TRAIT</small><strong>${escapeHTML(trait.name)}</strong></div>
          <div class="stat-tile"><small>GARDENED</small><strong>${Math.floor(tree.age / 60)}m</strong></div>
        </div>
        <p class="detail-note">${escapeHTML(trait.description)} Your height has no cap: the world camera continuously widens to make room for every new branch.</p>`;
    } else if (modalMode === "shop") {
      const dewDisabled = state.sap < 45 ? "disabled" : "";
      const seedDisabled = state.sap < 80 ? "disabled" : "";
      elements.modalKicker.textContent = `SAP BALANCE · ${formatCompact(state.sap)}`;
      elements.modalTitle.textContent = "Canopy market";
      elements.modalContent.innerHTML = `
        <p class="modal-intro">Trade your steadily gathered sap for gentle boosts. Nothing here limits how far your tree can reach.</p>
        <div class="shop-list">
          <article class="shop-item">
            <span class="shop-icon">☼</span>
            <span><strong>Sun Dew</strong><small>+45% natural growth for 2 minutes</small></span>
            <button class="buy-mini" type="button" data-modal-action="dew" ${dewDisabled}>45 SAP</button>
          </article>
          <article class="shop-item">
            <span class="shop-icon">◒</span>
            <span><strong>Wild Seed</strong><small>Call one random seed to your pouch</small></span>
            <button class="buy-mini" type="button" data-modal-action="wild-seed" ${seedDisabled}>80 SAP</button>
          </article>
        </div>`;
    } else if (modalMode === "help") {
      elements.modalKicker.textContent = "HOW IT GROWS";
      elements.modalTitle.textContent = "An endless little ritual";
      elements.modalContent.innerHTML = `
        <div class="detail-grid">
          <div class="stat-tile"><small>01 · WATCH</small><strong>Live growth</strong></div>
          <div class="stat-tile"><small>02 · TAP</small><strong>Send light</strong></div>
          <div class="stat-tile"><small>03 · HOLD</small><strong>3× nourish</strong></div>
          <div class="stat-tile"><small>04 · DISCOVER</small><strong>New seeds</strong></div>
        </div>
        <p class="detail-note">Your tree never reaches a final height. Tap anywhere in the sky to send sunlight, or hold the central grow button for a bright burst. As the tree rises, the camera takes its time easing outward so you can watch every new crown form.</p>`;
    }
  }

  function plantSeed(index) {
    const seed = state.seeds[index];
    if (!seed) return;
    const previous = state.tree;
    state.archivedTrees += 1;
    state.tree = createTreeFromSeed(seed);
    state.seeds.splice(index, 1);
    previousLevel = getLevelData().ring;
    scene = getScene();
    camera.target = calculateTargetScale();
    camera.scale = camera.target * 1.2;
    celebrateMilestone();
    playTone(624, 0.18, "sine", 0.04);
    showToast(`${seed.name} has taken root.`);
    closeModal();
    updateUI(true);
    saveGame();
  }

  function callWildSeed(cost = 55) {
    if (state.sap < cost) {
      showToast(`You need ${cost} sap to call a seed.`);
      return;
    }
    state.sap -= cost;
    const seed = createSeed();
    state.seeds.unshift(seed);
    createSunBurst(viewport.width * 0.5, viewport.height * 0.43, 22);
    playTone(seed.rarity === "mythic" ? 880 : 660, 0.17, "triangle", 0.04);
    showToast(`${getRarity(seed.rarity).label} seed found: ${seed.name}`);
    renderModal();
    updateUI(true);
    saveGame();
  }

  function buyDew() {
    if (state.sap < 45) {
      showToast("Not enough sap for Sun Dew.");
      return;
    }
    state.sap -= 45;
    state.fertilizerUntil = Math.max(Date.now(), state.fertilizerUntil) + 120000;
    createSunBurst(scene.baseX, scene.baseY - 110, 19);
    playTone(740, 0.15, "sine", 0.04);
    showToast("Sun Dew is glowing in the roots for 2 minutes.");
    renderModal();
    updateUI(true);
    saveGame();
  }

  function togglePause() {
    state.paused = !state.paused;
    stopGrowing();
    showToast(state.paused ? "The garden is resting." : "The garden is growing again.");
    updateUI(true);
    saveGame();
  }

  function snapshot() {
    try {
      const link = document.createElement("a");
      link.download = `evergreen-${Math.floor(state.tree.height)}m.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      showToast("A canopy snapshot was saved.");
      playTone(720, 0.08, "sine", 0.025);
    } catch (error) {
      showToast("Snapshot ready in your browser's image menu.");
    }
  }

  function setupAudio() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    if (!audioContext) {
      audioContext = new AudioCtor();
      audioMaster = audioContext.createGain();
      audioMaster.gain.value = 0.35;
      audioMaster.connect(audioContext.destination);
    }
    if (audioContext.state === "suspended") audioContext.resume();
    return true;
  }

  function playTone(frequency, length = 0.1, type = "sine", volume = 0.025) {
    if (!state.settings.sound || !setupAudio()) return;
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 0.85), now + length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    oscillator.connect(gain);
    gain.connect(audioMaster);
    oscillator.start(now);
    oscillator.stop(now + length + 0.02);
  }

  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    if (state.settings.sound) {
      setupAudio();
      playTone(523.25, 0.13, "sine", 0.035);
      showToast("Garden chimes are on.");
    } else {
      showToast("Garden chimes are off.");
    }
    elements.soundButton.setAttribute("aria-pressed", String(state.settings.sound));
    elements.soundButton.setAttribute("aria-label", state.settings.sound ? "Turn ambient sound off" : "Turn ambient sound on");
    saveGame();
  }

  function handleModalAction(event) {
    const actionElement = event.target.closest("[data-modal-action]");
    if (!actionElement || actionElement.disabled) return;
    const action = actionElement.dataset.modalAction;
    if (action === "plant") plantSeed(Number(actionElement.dataset.index));
    if (action === "roll") callWildSeed(55);
    if (action === "dew") buyDew();
    if (action === "wild-seed") {
      if (state.sap < 80) {
        showToast("Not enough sap for a wild seed.");
      } else {
        state.sap -= 80;
        const seed = createSeed();
        state.seeds.unshift(seed);
        createSunBurst(viewport.width * 0.5, viewport.height * 0.43, 18);
        showToast(`${getRarity(seed.rarity).label} seed tucked into your pouch.`);
        playTone(640, 0.14, "triangle", 0.035);
        renderModal();
        updateUI(true);
        saveGame();
      }
    }
  }

  function attachEvents() {
    window.addEventListener("resize", resizeCanvas, { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 120), { passive: true });
    window.addEventListener("beforeunload", saveGame);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") saveGame();
      lastFrame = performance.now();
    });

    canvas.addEventListener("pointerdown", handleSkyTap);
    elements.growButton.addEventListener("pointerdown", startGrowing);
    elements.growButton.addEventListener("pointerup", stopGrowing);
    elements.growButton.addEventListener("pointercancel", stopGrowing);
    elements.growButton.addEventListener("lostpointercapture", stopGrowing);
    window.addEventListener("pointerup", stopGrowing);
    elements.pauseButton.addEventListener("click", togglePause);
    elements.photoButton.addEventListener("click", snapshot);
    elements.helpButton.addEventListener("click", () => openModal("help"));
    elements.detailsButton.addEventListener("click", () => openModal("details"));
    elements.collectionButton.addEventListener("click", () => openModal("collection"));
    elements.marketButton.addEventListener("click", () => openModal("shop"));
    elements.sapButton.addEventListener("click", () => openModal("shop"));
    elements.soundButton.addEventListener("click", toggleSound);
    elements.closeModalButton.addEventListener("click", closeModal);
    elements.modalContent.addEventListener("click", handleModalAction);
    elements.modalBackdrop.addEventListener("click", (event) => {
      if (event.target === elements.modalBackdrop) closeModal();
    });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modalMode) closeModal();
      if (event.code === "Space" && !modalMode) {
        event.preventDefault();
        if (event.type === "keydown" && !event.repeat) startGrowing(event);
      }
    });
    window.addEventListener("keyup", (event) => {
      if (event.code === "Space") stopGrowing();
    });
  }

  function initialize() {
    resizeCanvas();
    previousLevel = getLevelData().ring;
    elements.soundButton.setAttribute("aria-pressed", String(state.settings.sound));
    elements.soundButton.setAttribute("aria-label", state.settings.sound ? "Turn ambient sound off" : "Turn ambient sound on");
    updateUI(true);
    attachEvents();
    if (!state.settings.hasTapped) {
      hintTimeout = setTimeout(() => setHintVisibility(true), 1450);
    }
    requestAnimationFrame(gameLoop);
  }

  initialize();
})();
