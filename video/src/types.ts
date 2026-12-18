import type { ThemeMode } from "./theme";

export type SceneType =
  | "kinetic_text"
  | "big_number"
  | "diagram"
  | "code"
  | "terminal"
  | "split"
  | "table"
  | "list"
  | "icon_grid"
  | "quote"
  | "chart"
  | "popup"
  | "panel"
  | "stat";

export interface WordTiming {
  word: string;
  start: number;
  end: number;
  is_keyword?: boolean;
}

export interface StatItem {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
}

export interface BarItem {
  label: string;
  value: number;
  suffix?: string;
}

export interface TileItem {
  icon: string;
  label: string;
}

export interface SceneSpec {
  type: SceneType;
  title: string;
  start: number;
  end: number;
  ghost?: string;
  invert?: boolean;
  layout?: "centered" | "asymmetric" | "mockup" | "compare";
  mockup?: "browser" | "phone" | "screenshot";
  screenshot?: string;
  sublabel?: string;
  compareLeft?: string[];
  compareRight?: string[];
  revealWord?: string;
  icon?: string;
  body?: string[];
  code?: string;
  language?: string;
  command?: string;
  output?: string[];
  headers?: string[];
  rows?: string[][];
  badge?: string;
  steps?: string[];
  stepIcons?: string[];
  stats?: StatItem[];
  number?: number;
  prefix?: string;
  suffix?: string;
  bars?: BarItem[];
  before?: string[];
  after?: string[];
  tiles?: TileItem[];
  quoteAuthor?: string;
}

export type ExplainerProps = {
  title: string;
  audioFile: string;
  totalDuration: number;
  themeMode: ThemeMode;
  scenes: SceneSpec[];
  words: WordTiming[];
};
