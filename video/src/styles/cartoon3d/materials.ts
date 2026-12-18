import type { EnvironmentKind, PastelPaletteName } from "./types";

export interface WorldPalette {
  sky: string;
  floor: string;
  floorAlt: string;
  wall: string;
  trim: string;
  accent: string;
  accent2: string;
  keyLight: string;
  hemiSky: string;
  hemiGround: string;
  rimLight: string;
}

export const WORLD_PALETTES: Record<PastelPaletteName, WorldPalette> = {
  sunny_pastel: {
    sky: "#DCEFFF",
    floor: "#F7EDE2",
    floorAlt: "#EEDCC8",
    wall: "#FFF8F0",
    trim: "#FF9F68",
    accent: "#FF6B6B",
    accent2: "#4EA8DE",
    keyLight: "#FFF3E0",
    hemiSky: "#FFFDF7",
    hemiGround: "#E6D5C3",
    rimLight: "#AEE2FF",
  },
  mint_lab: {
    sky: "#DFF7F3",
    floor: "#EEF7F5",
    floorAlt: "#D7ECE8",
    wall: "#F7FCFB",
    trim: "#52B788",
    accent: "#3A86FF",
    accent2: "#FF7B54",
    keyLight: "#FFF8EB",
    hemiSky: "#F4FFFD",
    hemiGround: "#CFE3DF",
    rimLight: "#BDE0FE",
  },
  warm_studio: {
    sky: "#FDECD8",
    floor: "#EFE2D3",
    floorAlt: "#E1CDB8",
    wall: "#FFF9F2",
    trim: "#E07A5F",
    accent: "#F28482",
    accent2: "#3D405B",
    keyLight: "#FFF0DC",
    hemiSky: "#FFFDF8",
    hemiGround: "#D9C3B0",
    rimLight: "#CBE8F5",
  },
  cobalt_tech: {
    sky: "#DCE6FB",
    floor: "#E6ECFA",
    floorAlt: "#D2DDF6",
    wall: "#F3F6FE",
    trim: "#4CC9F0",
    accent: "#4361EE",
    accent2: "#FF4D6D",
    keyLight: "#FFF4E6",
    hemiSky: "#F8FAFF",
    hemiGround: "#C5D0EC",
    rimLight: "#9BF6FF",
  },
};

export const ENV_DEFAULT_PALETTE: Record<EnvironmentKind, PastelPaletteName> = {
  tech_lab: "mint_lab",
  network_world: "cobalt_tech",
  office: "warm_studio",
  science_lab: "mint_lab",
  classroom: "sunny_pastel",
  nature: "sunny_pastel",
  history_street: "warm_studio",
  home_room: "sunny_pastel",
};

export function getWorldPalette(env: EnvironmentKind, requested?: PastelPaletteName): WorldPalette {
  const key = requested ?? ENV_DEFAULT_PALETTE[env] ?? "sunny_pastel";
  return WORLD_PALETTES[key] ?? WORLD_PALETTES.sunny_pastel;
}

export const TOY_MAT = {
  skin: { roughness: 0.78, metalness: 0.02 },
  cloth: { roughness: 0.85, metalness: 0.03 },
  hair: { roughness: 0.82, metalness: 0.04 },
  plastic: { roughness: 0.62, metalness: 0.06 },
  prop: { roughness: 0.65, metalness: 0.1 },
  wood: { roughness: 0.86, metalness: 0.02 },
} as const;
