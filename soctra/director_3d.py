from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING, Any

from soctra.models import SoctraError

if TYPE_CHECKING:
    from soctra.video import SceneSpec

VALID_3D_ENVIRONMENTS = frozenset(
    {
        "tech_lab",
        "network_world",
        "office",
        "science_lab",
        "classroom",
        "nature",
        "history_street",
        "home_room",
    }
)

VALID_3D_PALETTES = frozenset({"sunny_pastel", "mint_lab", "warm_studio", "cobalt_tech"})
VALID_3D_HAIR_STYLES = frozenset({"short", "spiky", "bob", "cap", "headphones", "glasses_nerd", "antenna"})
VALID_3D_ACCESSORIES = frozenset({"none", "glasses", "backpack", "tie", "badge", "headset"})
VALID_3D_PROP_KINDS = frozenset(
    {
        "laptop",
        "server",
        "virus",
        "padlock",
        "coin_stack",
        "chart_pillar",
        "book",
        "beaker",
        "magnifying_glass",
        "rocket",
        "mug",
        "phone",
        "desk",
        "whiteboard",
        "glb",
    }
)
VALID_3D_PROP_EFFECTS = frozenset({"none", "pulse", "glow", "float", "shake", "infect", "unlock", "grow"})
VALID_3D_SHOTS = frozenset({"establishing", "medium", "closeup", "two_shot", "object_closeup", "reaction"})
VALID_3D_CAMERA_MOTIONS = frozenset({"gentle_push", "pan_left", "pan_right", "orbit_subtle", "static_hold"})
VALID_3D_EMOTIONS = frozenset({"happy", "confused", "surprised", "angry", "fear", "excited", "sad", "curious"})
VALID_3D_ACTIONS = frozenset({"idle", "talk", "walk", "point", "hold", "pickup", "react", "type", "celebrate"})


@dataclass
class CharacterDef:
    """Consistent stylized low-poly character definition across the entire 3D video."""

    id: str
    name: str
    role: str = "guide"
    body_color: str = "#3B82F6"
    pants_color: str = "#2A364B"
    skin_color: str = "#F5C29B"
    hair_color: str = "#2F2622"
    hair_style: str = "short"
    accessory: str = "none"
    scale: float = 1.0
    glb_file: str | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "id": self.id,
            "name": self.name,
            "role": self.role,
            "bodyColor": self.body_color,
            "pantsColor": self.pants_color,
            "skinColor": self.skin_color,
            "hairColor": self.hair_color,
            "hairStyle": self.hair_style,
            "accessory": self.accessory,
            "scale": float(self.scale),
        }
        if self.glb_file:
            payload["glbFile"] = self.glb_file
        return payload


@dataclass
class PropDef:
    """Interactive 3D prop placed in the miniature cartoon environment."""

    id: str
    kind: str
    position: tuple[float, float, float] = (0.0, 0.0, 0.0)
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0)
    scale: float = 1.0
    color: str | None = None
    label: str | None = None
    glb_file: str | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "id": self.id,
            "kind": self.kind,
            "position": list(self.position),
            "rotation": list(self.rotation),
            "scale": float(self.scale),
        }
        if self.color:
            payload["color"] = self.color
        if self.label:
            payload["label"] = self.label
        if self.glb_file:
            payload["glbFile"] = self.glb_file
        return payload


@dataclass
class Cartoon3DConfig:
    """Top-level 3D world configuration shared continuously across all beats."""

    environment: str = "tech_lab"
    palette: str | None = None
    characters: list[CharacterDef] = field(default_factory=list)
    props: list[PropDef] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "environment": self.environment,
            "characters": [c.to_dict() for c in self.characters],
            "props": [p.to_dict() for p in self.props],
        }
        if self.palette:
            payload["palette"] = self.palette
        return payload


@dataclass
class CharacterActionState:
    """Per-scene posture, walk path, expression, and action for one character."""

    position: tuple[float, float, float] = (0.0, 0.0, 0.0)
    target_position: tuple[float, float, float] | None = None
    look_at: str | tuple[float, float, float] = "camera"
    emotion: str = "happy"
    action: str = "idle"
    target_prop_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "position": list(self.position),
            "lookAt": list(self.look_at) if isinstance(self.look_at, tuple) else self.look_at,
            "emotion": self.emotion,
            "action": self.action,
        }
        if self.target_position is not None:
            payload["targetPosition"] = list(self.target_position)
        if self.target_prop_id:
            payload["targetPropId"] = self.target_prop_id
        return payload


@dataclass
class PropState:
    """Per-scene dynamic state/attachment for an interactive 3D object."""

    visible: bool = True
    position: tuple[float, float, float] | None = None
    attached_to: str | None = None
    effect: str = "none"

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {"visible": self.visible, "effect": self.effect}
        if self.position is not None:
            payload["position"] = list(self.position)
        if self.attached_to:
            payload["attachedTo"] = self.attached_to
        return payload


@dataclass
class Scene3DDirective:
    """Director beat assigning camera shot, speaking focus, character actions, and prop effects."""

    camera_shot: str = "medium"
    camera_focus: str = "character:hero"
    camera_motion: str = "gentle_push"
    speaker_id: str | None = None
    character_states: dict[str, CharacterActionState] = field(default_factory=dict)
    prop_states: dict[str, PropState] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "cameraShot": self.camera_shot,
            "cameraFocus": self.camera_focus,
            "cameraMotion": self.camera_motion,
            "speakerId": self.speaker_id,
            "characterStates": {k: v.to_dict() for k, v in self.character_states.items()},
            "propStates": {k: v.to_dict() for k, v in self.prop_states.items()},
        }


_ENV_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("network_world", ("virus", "malware", "hack", "firewall", "network", "security", "encryption", "server", "cyber", "password")),
    ("science_lab", ("chemistry", "molecule", "reagent", "experiment", "dna", "physics", "biology", "beaker", "atom")),
    ("history_street", ("history", "ancient", "empire", "rome", "medieval", "century", "war", "king", "historical")),
    ("classroom", ("school", "student", "teacher", "learn", "classroom", "study", "exam", "lesson", "math")),
    ("office", ("business", "startup", "company", "profit", "revenue", "money", "finance", "client", "office", "market")),
    ("nature", ("forest", "tree", "river", "ocean", "climate", "wildlife", "planet", "plant", "nature")),
    ("home_room", ("kitchen", "morning", "bedroom", "coffee", "daily", "habit", "home", "story")),
    ("tech_lab", ("code", "ai", "agent", "software", "gpu", "cpu", "github", "python", "app", "rust", "extractor", "tool")),
]

_ENV_DEFAULT_PALETTE = {
    "tech_lab": "mint_lab",
    "network_world": "cobalt_tech",
    "office": "warm_studio",
    "science_lab": "mint_lab",
    "classroom": "sunny_pastel",
    "nature": "sunny_pastel",
    "history_street": "warm_studio",
    "home_room": "sunny_pastel",
}


def infer_environment_for_topic(topic: str) -> str:
    """Select the most coherent miniature 3D environment for a topic description."""
    lowered = topic.lower()
    for env, keywords in _ENV_KEYWORDS:
        if any(kw in lowered for kw in keywords):
            return env
    return "tech_lab"


def _pick_domain_props(env: str, combined_text: str) -> list[PropDef]:
    """Build concrete 3D objects tied directly to the topic and environment."""
    props: list[PropDef] = [PropDef(id="main_desk", kind="desk", position=(0.0, 0.0, 0.55), scale=0.85)]
    low = combined_text.lower()

    if any(w in low for w in ("virus", "malware", "bug", "hack")):
        props.append(PropDef(id="threat_orb", kind="virus", position=(0.45, 0.78, 0.55), scale=1.0, color="#FF4D6D"))
    if any(w in low for w in ("lock", "encrypt", "protect", "password", "auth", "paywall")):
        props.append(PropDef(id="sec_lock", kind="padlock", position=(0.35, 0.75, 0.52), scale=1.0, color="#FFB703"))
    if any(w in low for w in ("money", "cost", "price", "revenue", "dollar", "free", "startup", "business")):
        props.append(PropDef(id="coins", kind="coin_stack", position=(-0.45, 0.74, 0.52), scale=1.0, color="#FFD166"))
    if any(w in low for w in ("fast", "growth", "chart", "percent", "metric", "speed", "benchmark")):
        props.append(PropDef(id="growth_chart", kind="chart_pillar", position=(0.5, 0.74, 0.52), scale=1.0, color="#06D6A0"))

    env_hero = {
        "network_world": PropDef(id="hero_server", kind="server", position=(-1.45, 0.0, -0.75), scale=1.05, color="#334155"),
        "science_lab": PropDef(id="lab_beaker", kind="beaker", position=(0.35, 0.74, 0.52), scale=1.05, color="#06D6A0"),
        "classroom": PropDef(id="study_book", kind="book", position=(-0.35, 0.74, 0.52), scale=1.0, color="#EF476F"),
        "history_street": PropDef(id="history_book", kind="book", position=(0.35, 0.74, 0.52), scale=1.05, color="#D97706"),
        "nature": PropDef(id="explore_glass", kind="magnifying_glass", position=(0.4, 0.76, 0.5), scale=1.0, color="#3A86FF"),
        "home_room": PropDef(id="coffee_mug", kind="mug", position=(-0.4, 0.74, 0.5), scale=1.0, color="#FF6B6B"),
        "office": PropDef(id="work_laptop", kind="laptop", position=(0.0, 0.74, 0.52), scale=1.0, color="#E2E8F0"),
        "tech_lab": PropDef(id="work_laptop", kind="laptop", position=(0.0, 0.74, 0.52), scale=1.0, color="#CBD5E1"),
    }[env]
    props.append(env_hero)

    if len(props) < 3:
        props.append(PropDef(id="board", kind="whiteboard", position=(0.0, 0.0, -1.9), scale=1.0))
    return props


def _build_cast(env: str) -> list[CharacterDef]:
    """Create a consistent 2-character cast suited to the story environment."""
    if env in {"tech_lab", "network_world"}:
        return [
            CharacterDef(
                id="hero",
                name="Byte",
                role="engineer",
                body_color="#3B82F6",
                pants_color="#233044",
                skin_color="#F6C8A5",
                hair_color="#2B2118",
                hair_style="headphones",
                accessory="glasses",
                scale=1.0,
            ),
            CharacterDef(
                id="buddy",
                name="Spark",
                role="helper_bot",
                body_color="#FF785A",
                pants_color="#3D314A",
                skin_color="#E8F1F8",
                hair_color="#FF9F1C",
                hair_style="antenna",
                accessory="badge",
                scale=0.88,
            ),
        ]
    if env in {"office", "classroom", "history_street"}:
        return [
            CharacterDef(
                id="hero",
                name="Milo",
                role="explainer",
                body_color="#FF6B6B",
                pants_color="#2B3A67",
                skin_color="#E9B892",
                hair_color="#1F1A17",
                hair_style="short",
                accessory="glasses",
                scale=1.0,
            ),
            CharacterDef(
                id="buddy",
                name="claire",
                role="partner",
                body_color="#06D6A0",
                pants_color="#334155",
                skin_color="#F7D1B5",
                hair_color="#6B3E26",
                hair_style="bob",
                accessory="backpack",
                scale=0.95,
            ),
        ]
    return [
        CharacterDef(
            id="hero",
            name="Pip",
            role="explorer",
            body_color="#4EA8DE",
            pants_color="#374151",
            skin_color="#F3C39C",
            hair_color="#3A2618",
            hair_style="cap",
            accessory="backpack",
            scale=1.0,
        ),
        CharacterDef(
            id="buddy",
            name="Luma",
            role="partner",
            body_color="#FFB703",
            pants_color="#2B2D42",
            skin_color="#F6CEB0",
            hair_color="#4A2C2A",
            hair_style="spiky",
            accessory="none",
            scale=0.93,
        ),
    ]


def _pick_emotion_for_text(text: str, idx: int) -> str:
    low = text.lower()
    if any(w in low for w in ("virus", "danger", "hack", "stop", "warning", "break", "lose")):
        return "fear" if idx % 2 == 0 else "surprised"
    if any(w in low for w in ("why", "how", "secret", "wait", "wonder", "mystery")):
        return "curious"
    if any(w in low for w in ("confus", "weird", "hard", "slow", "trap")):
        return "confused"
    if any(w in low for w in ("free", "fast", "win", "easy", "worth", "solve", "instant")):
        return "excited" if idx % 2 == 0 else "happy"
    return ("curious", "happy", "excited", "surprised")[idx % 4]


_SHOT_SEQUENCE = ("establishing", "medium", "object_closeup", "two_shot", "closeup", "reaction")


def build_cartoon3d_plan(
    title: str,
    scenes: list[SceneSpec],
    *,
    environment: str | None = None,
    palette: str | None = None,
) -> tuple[Cartoon3DConfig, list[Scene3DDirective]]:
    """Auto-direct a coherent continuous 3D cartoon cast, world, props, camera shots, and actions."""
    combined = f"{title} " + " ".join(
        f"{s.title} {' '.join(s.body)} {' '.join(s.steps)}" for s in scenes
    )
    env = environment or infer_environment_for_topic(combined)
    if env not in VALID_3D_ENVIRONMENTS:
        raise SoctraError(f"Unsupported 3D environment '{env}'.")

    chosen_palette = palette or _ENV_DEFAULT_PALETTE.get(env, "sunny_pastel")
    cast = _build_cast(env)
    props = _pick_domain_props(env, combined)
    config = Cartoon3DConfig(environment=env, palette=chosen_palette, characters=cast, props=props)

    interactive_props = [p for p in props if p.kind != "desk"]
    primary_prop = interactive_props[0] if interactive_props else props[0]

    directives: list[Scene3DDirective] = []
    for idx, s in enumerate(scenes):
        shot = _SHOT_SEQUENCE[idx % len(_SHOT_SEQUENCE)]
        speaker = cast[idx % len(cast)]
        listener = cast[(idx + 1) % len(cast)]

        scene_text = f"{s.title} {' '.join(s.body)} {' '.join(s.steps)}"
        emotion = _pick_emotion_for_text(scene_text, idx)

        hero_pos = (-0.82, 0.0, -0.25)
        buddy_pos = (0.85, 0.0, -0.2)

        if idx == 0:
            hero_action = "react" if emotion in {"surprised", "fear"} else "talk"
            buddy_action = "point"
        elif shot == "object_closeup":
            hero_action = "pickup" if idx % 2 == 1 else "point"
            buddy_action = "react"
        elif idx == len(scenes) - 1:
            hero_action = "celebrate"
            buddy_action = "celebrate"
        else:
            hero_action = ("walk", "talk", "point", "hold")[idx % 4]
            buddy_action = "react" if speaker.id == "hero" else "talk"

        hero_target = (hero_pos[0] + 0.35, 0.0, 0.55) if hero_action == "walk" else None
        prop_state: dict[str, PropState] = {}
        if hero_action in {"pickup", "hold"}:
            prop_state[primary_prop.id] = PropState(
                attached_to=f"character:hero:right_hand",
                effect="pulse",
            )
        elif primary_prop.kind == "virus":
            prop_state[primary_prop.id] = PropState(effect="infect")
        elif primary_prop.kind == "padlock" and idx >= len(scenes) - 1:
            prop_state[primary_prop.id] = PropState(effect="unlock")
        elif primary_prop.kind == "chart_pillar":
            prop_state[primary_prop.id] = PropState(effect="grow")
        else:
            prop_state[primary_prop.id] = PropState(effect="float")

        focus = f"prop:{primary_prop.id}" if shot == "object_closeup" else f"character:{speaker.id}"
        motion = ("gentle_push", "orbit_subtle", "pan_right", "pan_left")[idx % 4]

        char_states = {
            "hero": CharacterActionState(
                position=hero_pos,
                target_position=hero_target,
                look_at=f"prop:{primary_prop.id}" if hero_action in {"point", "pickup"} else "camera",
                emotion=emotion if speaker.id == "hero" else "curious",
                action=hero_action if speaker.id == "hero" else buddy_action,
                target_prop_id=primary_prop.id if hero_action in {"point", "pickup", "hold"} else None,
            ),
            "buddy": CharacterActionState(
                position=buddy_pos,
                look_at=f"character:hero" if speaker.id == "hero" else "camera",
                emotion=emotion if speaker.id == "buddy" else ("surprised" if emotion == "fear" else "happy"),
                action=hero_action if speaker.id == "buddy" else buddy_action,
                target_prop_id=primary_prop.id if buddy_action == "point" else None,
            ),
        }

        directives.append(
            Scene3DDirective(
                camera_shot=shot,
                camera_focus=focus,
                camera_motion=motion,
                speaker_id=speaker.id,
                character_states=char_states,
                prop_states=prop_state,
            )
        )

    validate_cartoon3d_plan(config, directives)
    return config, directives


def validate_cartoon3d_plan(
    config: Cartoon3DConfig,
    directives: list[Scene3DDirective | dict[str, Any]],
) -> None:
    """Verify character consistency, asset existence, and valid states before rendering."""
    if config.environment not in VALID_3D_ENVIRONMENTS:
        raise SoctraError(
            f"Unsupported 3D environment '{config.environment}'. Must be one of {sorted(VALID_3D_ENVIRONMENTS)}."
        )
    if config.palette is not None and config.palette not in VALID_3D_PALETTES:
        raise SoctraError(f"Unsupported 3D palette '{config.palette}'.")

    char_ids: set[str] = set()
    for c in config.characters:
        if c.id in char_ids:
            raise SoctraError(f"Duplicate character id '{c.id}' in 3D cast.")
        char_ids.add(c.id)
        if c.hair_style not in VALID_3D_HAIR_STYLES:
            raise SoctraError(f"Invalid hair_style '{c.hair_style}' for character '{c.id}'.")
        if c.accessory not in VALID_3D_ACCESSORIES:
            raise SoctraError(f"Invalid accessory '{c.accessory}' for character '{c.id}'.")
        if c.glb_file and not Path(c.glb_file).is_file():
            raise SoctraError(f"GLB model file not found for character '{c.id}': {c.glb_file}")

    prop_ids: set[str] = set()
    for p in config.props:
        if p.id in prop_ids:
            raise SoctraError(f"Duplicate prop id '{p.id}' in 3D props.")
        prop_ids.add(p.id)
        if p.kind not in VALID_3D_PROP_KINDS:
            raise SoctraError(f"Unsupported 3D prop kind '{p.kind}'.")
        if p.kind == "glb":
            if not p.glb_file or not Path(p.glb_file).is_file():
                raise SoctraError(f"GLB model file not found for prop '{p.id}': {p.glb_file}")

    for idx, raw in enumerate(directives):
        if isinstance(raw, Scene3DDirective):
            d = raw.to_dict()
        else:
            d = raw
        shot = d.get("cameraShot", "medium")
        if shot not in VALID_3D_SHOTS:
            raise SoctraError(f"Scene {idx + 1}: invalid 3D cameraShot '{shot}'.")
        speaker_id = d.get("speakerId")
        if speaker_id is not None and speaker_id not in char_ids:
            raise SoctraError(f"Scene {idx + 1}: Unknown character '{speaker_id}' in speakerId.")

        for cid, st in (d.get("characterStates") or {}).items():
            if cid not in char_ids:
                raise SoctraError(f"Scene {idx + 1}: Unknown character '{cid}' in characterStates.")
            emotion = st.get("emotion", "happy")
            action = st.get("action", "idle")
            if emotion not in VALID_3D_EMOTIONS:
                raise SoctraError(f"Scene {idx + 1}: invalid 3D emotion '{emotion}'.")
            if action not in VALID_3D_ACTIONS:
                raise SoctraError(f"Scene {idx + 1}: invalid 3D action '{action}'.")
            target_prop = st.get("targetPropId")
            if target_prop is not None and target_prop not in prop_ids:
                raise SoctraError(f"Scene {idx + 1}: Unknown prop '{target_prop}' referenced by character '{cid}'.")

        for pid, pst in (d.get("propStates") or {}).items():
            if pid not in prop_ids:
                raise SoctraError(f"Scene {idx + 1}: Unknown prop '{pid}' in propStates.")
            eff = pst.get("effect", "none")
            if eff not in VALID_3D_PROP_EFFECTS:
                raise SoctraError(f"Scene {idx + 1}: invalid 3D prop effect '{eff}'.")
            att = pst.get("attachedTo")
            if att:
                parts = str(att).split(":")
                if len(parts) != 3 or parts[0] != "character" or parts[1] not in char_ids:
                    raise SoctraError(f"Scene {idx + 1}: Invalid prop attachment '{att}'.")
