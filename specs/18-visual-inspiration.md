# Spec 18: `inspiration` — Browser Visual Research & Candidate Style Directions (Part C)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Use a controlled local browser workflow (dedicated Chrome profile, slow human pacing, immediate stop on login wall/captcha/warning) to collect ~20 real vertical motion-design references, distill concrete visual & motion rules into `references/STYLE_NOTES.md`, and propose **3 candidate style directions** for user selection before finalizing the `theme.ts` look.

## Inputs
- Search queries on Pinterest (and Dribbble / Behance if helpful):
  - `motion graphics explainer vertical`
  - `kinetic typography`
  - `dark UI motion design`
  - `tiktok explainer animation`
  - `app promo motion design`
- Dedicated browser session (Playwright MCP or local Chrome browser automation on a dedicated profile — never main account).

## Outputs
- `references/` directory (gitignored for raw third-party images or stored locally with `references/SOURCES.md` + `ASSETS.md` attribution, never reusing third-party images/footage in videos):
  - ~20 reference images/screenshots saved locally in `references/images/`
  - `references/SOURCES.md` listing each reference's filename, search term, source URL, and observation notes
- `references/STYLE_NOTES.md`:
  - Concrete, measurable patterns observed across the best references: typography sizes/weights, element count per frame, entrance curves/motion types, hold durations, camera drift/zoom behavior, and color contrast ratios.
  - **3 Candidate Style Directions** (each specifying palette hexes, bold + mono font pairing, panel geometry, glow/shadow treatment, and pacing feel).
- **Mandatory User Choice Gate**:
  - Present `references/STYLE_NOTES.md` and the 3 candidate style directions to the user and **wait for the user to pick one** before applying that style to `video/src/theme.ts`.

## Error Cases
- Login wall, captcha, rate-limit, or unusual-activity warning on Pinterest/Dribbble/Behance -> **stop immediately**, save whatever was safely collected so far, report the block honestly to the user, and never attempt to bypass or work around it.
- Attempting to reuse/embed reference images inside rendered videos -> forbidden by spec (references are strictly for studying layout, spacing, color, and motion).

## How It Will Be Tested
- Verification checks:
  - `references/SOURCES.md` maps every saved reference file in `references/images/` to its original source URL.
  - `references/STYLE_NOTES.md` documents concrete numeric rules (font scale, element budget, hold time, camera motion) and exactly 3 candidate style directions.
  - User explicitly confirms 1 of the 3 directions before `video/src/theme.ts` is updated to match it.
