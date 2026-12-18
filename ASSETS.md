# Third-Party Assets & Licenses

Every external asset, icon set, sound pack, and media dependency used by Soctra is recorded here with its exact source, pinned version/commit, and verified license.

| Asset | Purpose | Source | Pinned Version / Commit | License |
| --- | --- | --- | --- | --- |
| **SFX Kit by Wyzowl** | 320 original WAV sound effects (48 kHz, 24-bit) with JSON sync/loudness metadata (`assets/sfx/`) | https://github.com/wyzowl/sfx-kit | `92780e7ab0cdfb557497a988089c7412` (`v1.0.0`) | **CC0-1.0** (Public domain dedication; free for any commercial/personal use, no attribution required) |
| **Lucide React (`lucide-react`)** | Animated vector icon set for scenes (`video/package.json`) | https://github.com/lucide-icons/lucide | `^1.94.0` | **ISC** (with **MIT** for Feather-derived subset; see `video/node_modules/lucide-react/LICENSE`) |
| **Kokoro-82M** (`kokoro-v1.0.onnx`, `voices-v1.0.bin`) | Local CPU text-to-speech weights | https://github.com/thewh1teagle/kokoro-onnx | `model-files-v1.0` | **Apache-2.0** |
| **Faster-Whisper** (`small` / Whisper weights) | Local CPU speech-to-text & word timestamps | https://github.com/SYSTRAN/faster-whisper | `>=1.0.0` | **MIT** |
| **Background Music (BGM)** | Optional background bed under voiceover | *(Not yet added — awaiting verified CC0/commercial source approval)* | — | — |

## Curated Visual Asset Library (`assets/library/`)

| Source | Purpose & Count | Official Source / Pack | Download Date | Verified License & Proof |
| --- | --- | --- | --- | --- |
| **Open Doodles** (Pablo Stanley) | 61 sketchy hand-drawn people, scenes & objects (`people/`, `scenes/`, `objects/`) | https://www.opendoodles.com/about (official Dropbox archive) | `2026-12-18` | **CC0-1.0** — [opendoodles.com/about](https://www.opendoodles.com/about), local proof: [open-doodles.txt](assets/library/licenses/open-doodles.txt) |
| **Tabler Icons** (`@iconify-json/tabler`) | 62 stroked outline UI/tech/money/security icons (`icons/tabler/`) | https://www.npmjs.com/package/@iconify-json/tabler | `2026-12-18` | **MIT** — [Tabler LICENSE](https://github.com/tabler/tabler-icons/blob/master/LICENSE), local proof: [tabler.txt](assets/library/licenses/tabler.txt) |
| **Phosphor Icons** (`@iconify-json/ph`) | 35 clean flat UI/AI/object icons (`icons/phosphor/`) | https://www.npmjs.com/package/@iconify-json/ph | `2026-12-18` | **MIT** — [Phosphor LICENSE](https://github.com/phosphor-icons/core/blob/main/LICENSE), local proof: [phosphor.txt](assets/library/licenses/phosphor.txt) |

### Excluded / Pending Sources
- **Open Peeps (SVGs)**: SVG pack on Pixels Market sits behind a free-account login wall — intentionally not bypassed; drop manually downloaded SVGs into `assets/inbox/open-peeps/` for import later.
- **Humaaans**: Uses a non-standard "free for commercial use" license (not CC0/MIT/ISC) — skipped per license policy.
- **unDraw**: Official license ([undraw.co/license](https://undraw.co/license)) prohibits automated scraping/pack redistribution without written consent — not bulk-downloaded.
