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
  | "stat"
  | "apple_hero"
  | "apple_callout"
  | "apple_stat"
  | "apple_compare"
  | "apple_mockup"
  | "apple_outro"
  | "desk_strike_swap"
  | "desk_repo_card"
  | "desk_monitor"
  | "desk_terminal_install"
  | "desk_torn_paper"
  | "desk_key_card"
  | "desk_fallback_diagram"
  | "desk_social_cta"
  | "visual_hero"
  | "visual_spotlight"
  | "visual_stat"
  | "visual_compare"
  | "visual_gallery"
  | "visual_cta"
  | "default_phone_scroll"
  | "default_window_click"
  | "default_cartridge"
  | "default_command_palette"
  | "default_url_extract"
  | "default_grid_scan"
  | "default_profile_stack"
  | "default_message_compose"
  | "default_copy_send"
  | "default_cta_tiles"
  | "creator_meme_hook"
  | "creator_title_bumper"
  | "creator_ui_zoom"
  | "creator_code_walkthrough"
  | "creator_file_tree"
  | "creator_split_reaction"
  | "creator_outro_cta";

export type AvatarPose =
  | "neutral"
  | "pointing_both"
  | "shrug"
  | "crossed_arms"
  | "thinking"
  | "facepalm"
  | "shocked"
  | "sad"
  | "pointing_one"
  | "smirk"
  | "hidden";

export interface CreatorInsertLine {
  afterLine: number;
  text: string;
  delaySec?: number;
}

export interface CreatorCodeAnnotation {
  kind: "arrow" | "box" | "oval";
  line: number;
  endLine?: number;
  label?: string;
  side?: "top" | "bottom" | "left" | "right";
  delaySec?: number;
}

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

export interface CalloutItem {
  label: string;
  detail?: string;
}

export interface TileItem {
  icon: string;
  label: string;
}

export type IllustrationAnimation = "draw-on" | "pop-in" | "idle" | "sticker-slide";

export interface ResolvedAssetPayload {
  id: string;
  svg?: string;
  family: string;
  inkColor?: string | null;
  accentColor?: string | null;
  recolorable: boolean;
  drawable: boolean;
  lucideIcon?: string | null;
}

export interface SceneSpec {
  type: SceneType;
  title: string;
  start: number;
  end: number;
  ghost?: string;
  invert?: boolean;
  illustrationId?: string;
  illustrationAnimation?: IllustrationAnimation;
  opensLoop?: string;
  closesLoop?: string;
  revealWord?: string;
  revealTime?: number;
  loopTease?: string;
  layout?: "centered" | "asymmetric" | "mockup" | "compare";
  mockup?: "browser" | "phone" | "screenshot";
  screenshot?: string;
  sublabel?: string;
  compareLeft?: string[];
  compareRight?: string[];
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
  callouts?: CalloutItem[];
  accentColor?: "blue" | "purple" | "amber" | "silver" | "electric" | "coral" | "emerald" | "gold" | "violet";
  talkingHeadMode?: "full" | "pip_top" | "pip_corner" | "hidden";
  transition?: "focus_fade" | "match_zoom" | "mask_wipe";
  visualKind?: "none" | "icon" | "screenshot" | "badge_grid" | "chart" | "orb";
  screenKind?: "app" | "code" | "inbox" | "chart" | "calendar" | "screenshot";
  inkMarkup?: "auto" | "strike" | "circle" | "underline" | "double_underline" | "cross_x" | "arrow" | "none";
  deskMeta?: Record<string, unknown>;
  imagePath?: string;
  imageMode?: "cutout" | "framed" | "full";
  avatarPose?: AvatarPose;
  avatarScale?: number;
  mediaPath?: string;
  stampText?: string;
  highlightLines?: number[];
  insertLines?: CreatorInsertLine[];
  codeAnnotations?: CreatorCodeAnnotation[];
  partBadge?: string;
}

export type ExplainerProps = {
  title: string;
  audioFile: string;
  totalDuration: number;
  themeMode: ThemeMode;
  fps?: number;
  sourceVideo?: string;
  presenterImage?: string;
  avatarCols?: number;
  avatarRows?: number;
  avatarBodiesImage?: string;
  avatarBodiesCols?: number;
  avatarBodiesRows?: number;
  avatarEmotionsImage?: string;
  avatarEmotionsCols?: number;
  avatarEmotionsRows?: number;
  appleAccent?: "blue" | "purple" | "amber" | "silver";
  scenes: SceneSpec[];
  words: WordTiming[];
  resolvedAssets?: Record<string, ResolvedAssetPayload>;
};
