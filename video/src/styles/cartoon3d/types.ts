export type EnvironmentKind =
  | "tech_lab"
  | "network_world"
  | "office"
  | "science_lab"
  | "classroom"
  | "nature"
  | "history_street"
  | "home_room";

export type PastelPaletteName = "sunny_pastel" | "mint_lab" | "warm_studio" | "cobalt_tech";
export type HairStyle = "short" | "spiky" | "bob" | "cap" | "headphones" | "glasses_nerd" | "antenna";
export type AccessoryKind = "none" | "glasses" | "backpack" | "tie" | "badge" | "headset";
export type PropKind =
  | "laptop"
  | "server"
  | "virus"
  | "padlock"
  | "coin_stack"
  | "chart_pillar"
  | "book"
  | "beaker"
  | "magnifying_glass"
  | "rocket"
  | "mug"
  | "phone"
  | "desk"
  | "whiteboard"
  | "glb";
export type PropEffect = "none" | "pulse" | "glow" | "float" | "shake" | "infect" | "unlock" | "grow";
export type CameraShot = "establishing" | "medium" | "closeup" | "two_shot" | "object_closeup" | "reaction";
export type CameraMotion = "gentle_push" | "pan_left" | "pan_right" | "orbit_subtle" | "static_hold";
export type EmotionType = "happy" | "confused" | "surprised" | "angry" | "fear" | "excited" | "sad" | "curious";
export type ActionType = "idle" | "talk" | "walk" | "point" | "hold" | "pickup" | "react" | "type" | "celebrate";

export type Vec3 = [number, number, number];

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  bodyColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  accessory: AccessoryKind;
  scale: number;
  glbFile?: string;
}

export interface PropDef {
  id: string;
  kind: PropKind;
  position: Vec3;
  rotation?: Vec3;
  scale?: number;
  color?: string;
  label?: string;
  glbFile?: string;
}

export interface CharacterActionState {
  position: Vec3;
  targetPosition?: Vec3;
  lookAt?: string | Vec3;
  emotion: EmotionType;
  action: ActionType;
  targetPropId?: string;
}

export interface PropState {
  visible?: boolean;
  position?: Vec3;
  attachedTo?: string;
  effect?: PropEffect;
}

export interface Scene3DDirective {
  cameraShot: CameraShot;
  cameraFocus: string | Vec3;
  cameraMotion: CameraMotion;
  speakerId?: string | null;
  characterStates: Record<string, CharacterActionState>;
  propStates?: Record<string, PropState>;
}

export interface Cartoon3DConfig {
  environment: EnvironmentKind;
  palette?: PastelPaletteName;
  characters: CharacterDef[];
  props: PropDef[];
}
