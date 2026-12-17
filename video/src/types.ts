import type { ThemeMode } from "./theme";

export type SceneType = "panel" | "code" | "table" | "popup";

export interface WordTiming {
  word: string;
  start: number;
  end: number;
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
}

export interface ExplainerProps {
  title: string;
  audioFile: string;
  totalDuration: number;
  themeMode: ThemeMode;
  scenes: SceneSpec[];
  words: WordTiming[];
}
