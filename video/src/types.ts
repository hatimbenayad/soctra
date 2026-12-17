import type { ThemeMode } from "./theme";

export type SceneType = "panel" | "code" | "table" | "popup" | "diagram" | "stat";

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface StatItem {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
}

export interface SceneSpec {
  type: SceneType;
  title: string;
  start: number;
  end: number;
  body?: string[];
  code?: string;
  language?: string;
  headers?: string[];
  rows?: string[][];
  badge?: string;
  steps?: string[];
  stats?: StatItem[];
}

export type ExplainerProps = {
  title: string;
  audioFile: string;
  totalDuration: number;
  themeMode: ThemeMode;
  scenes: SceneSpec[];
  words: WordTiming[];
};
