# Spec 14: `publish` — TikTok Publishing Prep & Mandatory Approval Gate (Part 5)

## Branch
`feat/publish-tiktok` → `develop`

## Purpose
Prepare a finished `PipelineResult` for TikTok browser upload (via Playwright MCP on the dedicated Chrome profile) and enforce a **strict human-approval gate** so nothing can ever be published without explicit confirmation.

## Inputs
- `pipeline_result: PipelineResult` (or `video_path: Path` + `caption: str` + `approved: bool`)
- Optional `hashtags: list[str]`
- `confirm_fn: Callable[[PublishPreview], bool] | None` (optional interactive confirmation callback; if `None` and `approved` is `False`, publishing is blocked)

## Outputs
- `soctra/publish.py`:
  - `ApprovalRequiredError(SoctraError)` — raised whenever publishing is attempted without explicit human approval (`approved=True` or `confirm_fn` returning `True`).
  - `PublishPreview(video_path: Path, caption: str, check_frames: list[Path], upload_url: str)`
  - `PublishPackage(video_path: Path, formatted_caption: str, upload_url: str, approved: bool)`
  - `prepare_tiktok_publish(pipeline_result: PipelineResult, hashtags: list[str] | None = None) -> PublishPreview`:
    - Verifies `video_path` exists and is non-empty, formats caption + hashtags within TikTok's limit (2200 chars), and returns `PublishPreview` for human review.
  - `authorize_tiktok_publish(preview: PublishPreview, approved: bool = False, confirm_fn: Callable[[PublishPreview], bool] | None = None) -> PublishPackage`:
    - Enforces human approval: raises `ApprovalRequiredError` unless `approved=True` or `confirm_fn(preview)` returns `True`.
    - Returns `PublishPackage` ready for the agent to upload through the browser (`https://www.tiktok.com/tiktokstudio/upload`), still requiring the agent to stop immediately on any captcha/warning/login challenge.

## Error Cases
- Missing or empty `.mp4` file -> raise `SoctraError`.
- Empty caption after formatting -> raise `SoctraError`.
- `approved=False` and no `confirm_fn` (or `confirm_fn` returns `False`) -> raise `ApprovalRequiredError("TikTok publishing requires explicit human approval.")`.

## How It Will Be Tested
- Unit tests (`tests/test_publish.py`):
  - `prepare_tiktok_publish` validates video file, appends deduplicated hashtags, and caps caption length at 2200 chars.
  - `authorize_tiktok_publish` raises `ApprovalRequiredError` when `approved=False` or `confirm_fn` returns `False`.
  - `authorize_tiktok_publish` returns `PublishPackage(approved=True)` only when explicitly approved.
