# Spec 02: `url_parser`

## Purpose
Detect the social media platform from a user-supplied URL, normalize the URL, and extract a stable `video_id` for caching and media fetching.

## Inputs
- `url: str` — Raw URL string pasted by the user.

## Outputs
- `VideoRef(platform: str, video_id: str, url: str)` where `platform` is one of `"youtube"`, `"instagram"`, `"tiktok"`, `"x"`.

Supported URL patterns:
- **YouTube**:
  - `youtube.com/watch?v=<id>`
  - `youtu.be/<id>`
  - `youtube.com/shorts/<id>`
  - `youtube.com/embed/<id>`
  - `m.youtube.com/watch?v=<id>`
- **Instagram**:
  - `instagram.com/reel/<shortcode>/...`
  - `instagram.com/reels/<shortcode>/...`
  - `instagram.com/p/<shortcode>/...`
  - `instagram.com/tv/<shortcode>/...`
- **TikTok**:
  - `tiktok.com/@<user>/video/<id>`
  - `vm.tiktok.com/<short_id>` or `vt.tiktok.com/<short_id>` (extract short code as `video_id` or resolve if needed)
- **X (Twitter)**:
  - `x.com/<user>/status/<id>`
  - `twitter.com/<user>/status/<id>`

## Error Cases
- Empty/whitespace string or non-HTTP(S) URL -> raise `UnsupportedURLError("Please provide a valid http(s) video link.")`.
- Unsupported domain (e.g., `vimeo.com`, `facebook.com`) -> raise `UnsupportedURLError("Unsupported link. Soctra supports YouTube, Instagram, TikTok, and X video links.")`.
- Supported domain but missing video ID (e.g., `https://youtube.com/`, `https://instagram.com/username/`) -> raise `UnsupportedURLError("Could not find a video ID in this <platform> link.")`.

## How It Will Be Tested
- Unit tests (`tests/test_url_parser.py`):
  - All supported URL variants for YouTube, Instagram, TikTok, and X (including tracking query params like `?si=...`, `?igsh=...`, `?s=20`) parse to the expected `platform` and `video_id`.
  - Empty strings, malformed URLs, unsupported domains, and profile-only URLs raise `UnsupportedURLError` with clear messages.
