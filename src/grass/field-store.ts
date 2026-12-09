import { create } from "zustand";

export type RepMode =
  | "hybrid"
  | "blades"
  | "tufts"
  | "texture"
  | "strands"
  | "shells"
  | "impostors"
  | "fins"
  | "volume";
export type ToolMode = "look" | "bend";
export type SpeciesId =
  | "lawn"
  | "meadow"
  | "prairie"
  | "wheat"
  | "savanna"
  | "reeds"
  | "tundra"
  | "tropical"
  | "dew";
export type StudyId =
  | "optimal"
  | "sward"
  | "bezier"
  | "fbm"
  | "coast"
  | "tsushima"
  | "infinite"
  | "euler"
  | "layers"
  | "geo";

export type FieldSettings = {
  rep: RepMode;
  tool: ToolMode;
  species: SpeciesId;
  windStrength: number;
  windDir: number;
  gust: number;
  windSpeed: number;
  sunElev: number;
  sunAzim: number;
  sunIntensity: number;
  translucency: number;
  bladeHeight: number;
  bladeWidth: number;
  density: number;
  baseA: string;
  baseB: string;
  tipA: string;
  tipB: string;
  flower: string;
  sky: string;
  fog: string;
  sunColor: string;
  headRate: number;
  dew: number;
  study: StudyId;
};

type Runtime = {
  fps: number;
  blades: number;
  tufts: number;
  ready: boolean;
  error: string | null;
};

type Actions = {
  update: (partial: Partial<FieldSettings>) => void;
  applySpecies: (id: SpeciesId) => void;
  applyStudy: (id: StudyId) => void;
  resetSettings: () => void;
};

const KEY = "sward-field-v2";

const meadow: FieldSettings = {
  rep: "blades",
  tool: "look",
  species: "meadow",
  windStrength: 0.55,
  windDir: 36,
  gust: 0.48,
  windSpeed: 1.15,
  sunElev: 0.36,
  sunAzim: 42,
  sunIntensity: 1.05,
  translucency: 0.72,
  bladeHeight: 1,
  bladeWidth: 1,
  density: 0.9,
  baseA: "#1a4628",
  baseB: "#2f6b34",
  tipA: "#b7dc72",
  tipB: "#e7f6b4",
  flower: "#f4f0e4",
  sky: "#8eb7d8",
  fog: "#e5d5b0",
  sunColor: "#ffe2b5",
  headRate: 0.045,
  dew: 0.08,
  study: "optimal",
};

const species: Record<SpeciesId, Partial<FieldSettings> & { species: SpeciesId }> = {
  meadow: { ...meadow },
  prairie: {
    species: "prairie",
    windStrength: 0.9,
    gust: 0.72,
    windSpeed: 1.35,
    sunElev: 0.3,
    sunAzim: 18,
    translucency: 0.42,
    bladeHeight: 1.2,
    bladeWidth: 0.9,
    baseA: "#5a4a22",
    baseB: "#7a6230",
    tipA: "#d6c27a",
    tipB: "#f0e2a8",
    flower: "#f7f1dc",
    sky: "#9eb6c9",
    fog: "#e6d3a8",
    sunColor: "#ffc98a",
    headRate: 0.07,
    dew: 0.02,
  },
  wheat: {
    species: "wheat",
    windStrength: 0.42,
    gust: 0.32,
    windSpeed: 0.85,
    sunElev: 0.58,
    sunAzim: 70,
    translucency: 0.38,
    bladeHeight: 1.55,
    bladeWidth: 0.7,
    baseA: "#6e6228",
    baseB: "#8a7434",
    tipA: "#e6d48a",
    tipB: "#f6efc2",
    flower: "#f3e2a0",
    sky: "#a9c4db",
    fog: "#ead9ae",
    sunColor: "#ffe0b0",
    headRate: 0.62,
    dew: 0.04,
  },
  dew: {
    species: "dew",
    windStrength: 0.26,
    gust: 0.22,
    windSpeed: 0.7,
    sunElev: 0.12,
    sunAzim: 118,
    sunIntensity: 0.9,
    translucency: 1,
    bladeHeight: 0.92,
    bladeWidth: 0.85,
    baseA: "#14352e",
    baseB: "#1d4a40",
    tipA: "#9fd0c4",
    tipB: "#e7fff6",
    flower: "#d5e8ff",
    sky: "#1c3348",
    fog: "#8ea0b4",
    sunColor: "#ffb07a",
    headRate: 0.03,
    dew: 1,
  },
  lawn: {
    species: "lawn",
    windStrength: 0.18,
    gust: 0.12,
    windSpeed: 0.7,
    bladeHeight: 0.34,
    bladeWidth: 0.72,
    translucency: 0.35,
    sunElev: 0.5,
    baseA: "#1c4a22",
    baseB: "#2a6a30",
    tipA: "#7fbf45",
    tipB: "#c6e88a",
    flower: "#e7f0d4",
    sky: "#8eb7d8",
    fog: "#d5e4c8",
    sunColor: "#ffe6c0",
    headRate: 0,
    dew: 0.04,
  },
  savanna: {
    species: "savanna",
    windStrength: 0.7,
    gust: 0.55,
    windSpeed: 1.2,
    bladeHeight: 0.82,
    bladeWidth: 0.62,
    translucency: 0.3,
    sunElev: 0.62,
    sunAzim: 20,
    baseA: "#6a5a28",
    baseB: "#8a7040",
    tipA: "#e2c878",
    tipB: "#f6e8b0",
    flower: "#f3ead0",
    sky: "#d2c4a0",
    fog: "#e6d2a8",
    sunColor: "#ffd0a0",
    headRate: 0.04,
    dew: 0,
  },
  reeds: {
    species: "reeds",
    windStrength: 0.35,
    gust: 0.2,
    windSpeed: 0.75,
    bladeHeight: 1.72,
    bladeWidth: 0.48,
    translucency: 0.45,
    sunElev: 0.32,
    baseA: "#1a4038",
    baseB: "#24584c",
    tipA: "#8ec8a8",
    tipB: "#d8f0e0",
    flower: "#e8f4ee",
    sky: "#7eafc4",
    fog: "#c9d8d0",
    sunColor: "#ffe2c0",
    headRate: 0.12,
    dew: 0.15,
  },
  tundra: {
    species: "tundra",
    windStrength: 1.15,
    gust: 0.8,
    windSpeed: 1.5,
    bladeHeight: 0.28,
    bladeWidth: 0.85,
    translucency: 0.25,
    sunElev: 0.14,
    sunAzim: 200,
    sunIntensity: 0.75,
    baseA: "#3a4638",
    baseB: "#5a6454",
    tipA: "#c5d0b8",
    tipB: "#e8eee0",
    flower: "#e4e8e0",
    sky: "#8aa0b0",
    fog: "#c5d0d4",
    sunColor: "#ffd8c0",
    headRate: 0,
    dew: 0.2,
  },
  tropical: {
    species: "tropical",
    windStrength: 0.4,
    gust: 0.35,
    windSpeed: 0.9,
    bladeHeight: 1.35,
    bladeWidth: 1.55,
    translucency: 0.85,
    sunElev: 0.7,
    sunIntensity: 1.2,
    baseA: "#0e4a28",
    baseB: "#146838",
    tipA: "#3ecf6e",
    tipB: "#b6f5c4",
    flower: "#ff8ab0",
    sky: "#5ec0e0",
    fog: "#c8ead4",
    sunColor: "#fff0c8",
    headRate: 0.18,
    dew: 0.25,
  },
};

export const SPECIES_ORDER: SpeciesId[] = [
  "lawn",
  "meadow",
  "prairie",
  "wheat",
  "savanna",
  "reeds",
  "tundra",
  "tropical",
  "dew",
];

export const SPECIES_LABEL: Record<SpeciesId, string> = {
  lawn: "Lawn",
  meadow: "Meadow",
  prairie: "Prairie",
  wheat: "Wheat",
  savanna: "Savanna",
  reeds: "Reeds",
  tundra: "Tundra",
  tropical: "Tropical",
  dew: "Dew",
};

export const STUDY_ORDER: StudyId[] = [
  "optimal",
  "sward",
  "bezier",
  "fbm",
  "coast",
  "tsushima",
  "infinite",
  "euler",
  "layers",
  "geo",
];

export const STUDY_LABEL: Record<StudyId, string> = {
  optimal: "Optimal",
  sward: "Sward",
  bezier: "Bezier",
  fbm: "FBM",
  coast: "Coast",
  tsushima: "Tsushima",
  infinite: "Infinite",
  euler: "Euler",
  layers: "Layers",
  geo: "Geo",
};

export const STUDY_NOTE: Record<StudyId, string> = {
  optimal: "Curve, gravity, a spring, voronoi clumps, a fold, slope, distance, and a field that follows you.",
  sward: "The older mixed field. Blades near you, tufts in the middle, texture underfoot. The new pipeline is off.",
  bezier: "Bezier stage. Tilt and bend are separate, and light comes through the leaf.",
  fbm: "Noise stage. Layered hills, a bare knoll, and clumps of height and color.",
  coast: "Coast stage. Fine blades in two stacked gusts. The reference film is not in the browser.",
  tsushima: "Clump stage. A voronoi cell shares a lean and a color. Blades turn toward you. Short ones fold into two.",
  infinite: "Follow stage. The patch recenters on the camera. No Unity cull.",
  euler: "Spring stage. Wind, gravity, and a pull back to rest, then a far LOD. Solved on the CPU.",
  layers: "Two stands. A short mat under a taller one. Not a landscape system.",
  geo: "Thin stage. Very narrow blades. WebGL has no geometry shader, so the ribbon is just drawn thin.",
};

const studies: Record<StudyId, Partial<FieldSettings> & { study: StudyId }> = {
  optimal: { ...meadow },
  sward: {
    ...meadow,
    study: "sward",
    rep: "hybrid",
  },
  bezier: {
    study: "bezier",
    species: "meadow",
    rep: "blades",
    windStrength: 0.62,
    gust: 0.55,
    windSpeed: 1.05,
    bladeHeight: 1.08,
    translucency: 1.05,
    sunElev: 0.28,
    baseA: "#14381f",
    baseB: "#1f5a30",
    tipA: "#9ed45a",
    tipB: "#e4f7a8",
    flower: "#f4f0e4",
    sky: "#7eafd4",
    fog: "#d5e4c4",
    sunColor: "#ffe6c0",
    headRate: 0.02,
    dew: 0.05,
  },
  fbm: {
    study: "fbm",
    species: "meadow",
    rep: "blades",
    windStrength: 0.48,
    gust: 0.4,
    windSpeed: 0.9,
    bladeHeight: 1.15,
    translucency: 0.6,
    baseA: "#1c4a22",
    baseB: "#3d7a32",
    tipA: "#c6e06a",
    tipB: "#f3f6c4",
    flower: "#efe8d4",
    sky: "#8eb6c8",
    fog: "#d7e2c4",
    sunColor: "#ffe2b0",
    headRate: 0.04,
    dew: 0.06,
  },
  coast: {
    study: "coast",
    species: "dew",
    rep: "blades",
    windStrength: 0.85,
    gust: 0.78,
    windSpeed: 1.85,
    windDir: 80,
    bladeHeight: 0.7,
    translucency: 0.55,
    sunElev: 0.42,
    baseA: "#1a4a32",
    baseB: "#2f6e48",
    tipA: "#d7f0c4",
    tipB: "#f4ffe8",
    flower: "#f7fff0",
    sky: "#9ec4d8",
    fog: "#e4e8dc",
    sunColor: "#fff0d2",
    headRate: 0.01,
    dew: 0.12,
  },
  tsushima: {
    study: "tsushima",
    species: "prairie",
    rep: "hybrid",
    windStrength: 0.7,
    gust: 0.5,
    windSpeed: 0.95,
    bladeHeight: 1.22,
    translucency: 0.5,
    sunElev: 0.22,
    sunAzim: 24,
    baseA: "#3d4a22",
    baseB: "#6a7030",
    tipA: "#e2d48a",
    tipB: "#f6efc0",
    flower: "#f3ead0",
    sky: "#c4a882",
    fog: "#e6d2a4",
    sunColor: "#ffc48a",
    headRate: 0.08,
    dew: 0.02,
  },
  infinite: {
    study: "infinite",
    species: "meadow",
    rep: "blades",
    windStrength: 0.5,
    gust: 0.42,
    windSpeed: 1.1,
    bladeHeight: 1,
    translucency: 0.7,
    baseA: "#1a4628",
    baseB: "#2f6b34",
    tipA: "#b7dc72",
    tipB: "#e7f6b4",
    flower: "#f4f0e4",
    sky: "#8eb7d8",
    fog: "#e5d5b0",
    sunColor: "#ffe2b5",
    headRate: 0.03,
    dew: 0.05,
  },
  euler: {
    study: "euler",
    species: "meadow",
    rep: "blades",
    windStrength: 1.05,
    gust: 0.35,
    windSpeed: 0.8,
    bladeHeight: 1.12,
    translucency: 0.48,
    baseA: "#173628",
    baseB: "#24543a",
    tipA: "#8fbf78",
    tipB: "#d5efc0",
    flower: "#e7f0dc",
    sky: "#7aa0b8",
    fog: "#c9d5c4",
    sunColor: "#ffe0b8",
    headRate: 0.02,
    dew: 0.04,
  },
  layers: {
    study: "layers",
    species: "wheat",
    rep: "blades",
    windStrength: 0.58,
    gust: 0.45,
    windSpeed: 1,
    bladeHeight: 1.2,
    translucency: 0.4,
    baseA: "#3a4a1e",
    baseB: "#6a6828",
    tipA: "#d2c86a",
    tipB: "#f0e8a4",
    flower: "#f6efc2",
    sky: "#a9c0d4",
    fog: "#e4d6b0",
    sunColor: "#ffe0b0",
    headRate: 0.2,
    dew: 0.03,
  },
  geo: {
    study: "geo",
    species: "meadow",
    rep: "blades",
    windStrength: 0.72,
    gust: 0.6,
    windSpeed: 1.4,
    bladeHeight: 1.35,
    translucency: 0.35,
    sunElev: 0.5,
    baseA: "#0e2e18",
    baseB: "#174828",
    tipA: "#6aaa48",
    tipB: "#c6e090",
    flower: "#e8f0d4",
    sky: "#6f9cbc",
    fog: "#b7c8b4",
    sunColor: "#fff0d0",
    headRate: 0,
    dew: 0,
  },
};

function save(state: FieldSettings) {
  try {
    const {
      rep, tool, species: id, windStrength, windDir, gust, windSpeed,
      sunElev, sunAzim, sunIntensity, translucency, bladeHeight, bladeWidth, density,
      baseA, baseB, tipA, tipB, flower, sky, fog, sunColor, headRate, dew, study,
    } = state;
    localStorage.setItem(
      KEY,
      JSON.stringify({
        rep, tool, species: id, windStrength, windDir, gust, windSpeed,
        sunElev, sunAzim, sunIntensity, translucency, bladeHeight, bladeWidth, density,
        baseA, baseB, tipA, tipB, flower, sky, fog, sunColor, headRate, dew, study,
      }),
    );
  } catch {
    /* private mode */
  }
}

export function defaultSettings(): FieldSettings {
  return { ...meadow };
}

export const useField = create<FieldSettings & Runtime & Actions>((set, get) => ({
  ...meadow,
  fps: 0,
  blades: 0,
  tufts: 0,
  ready: false,
  error: null,
  update: (partial) => {
    set(partial);
    save(get());
  },
  applySpecies: (id) => {
    set({ ...species[id] });
    save(get());
  },
  applyStudy: (id) => {
    const tool = get().tool;
    const density = get().density;
    set({ ...studies[id], tool, density, bladeWidth: studies[id].bladeWidth ?? 1 });
    save(get());
  },
  resetSettings: () => {
    set({ ...meadow });
    save(get());
  },
}));

export function hydrateField() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        useField.setState({ windStrength: 0.12, gust: 0.08 });
      }
      return;
    }
    const data = JSON.parse(raw) as Partial<FieldSettings>;
    if (!data || typeof data !== "object") return;
    if (data.study && !STUDY_ORDER.includes(data.study)) data.study = "optimal";
    if (data.species && !SPECIES_ORDER.includes(data.species)) delete data.species;
    if (typeof data.bladeWidth !== "number") data.bladeWidth = 1;
    useField.setState(data);
  } catch {
    /* ignore broken saves */
  }
}
