# Custom Remotion Scene Sandbox (`video/src/custom/`)

Place agent-authored hero Remotion components here and register them in `registry.ts` under a unique `customId`.
Reference them from Python or JSON with:

```python
SceneSpec(type="custom_motion", custom_id="my_hero_scene", title="...", start=0.0, end=3.5)
```

For standard multi-beat custom motion without authoring TSX, use declarative `motion_tracks` directly on `SceneSpec(type="custom_motion", motion_tracks=[...])`.

See `.agents/skills/motion-craft/SKILL.md` for mandatory determinism & choreography rules.
