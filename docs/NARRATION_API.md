# Narration-only API

This API wraps the existing `copySourceText`, optional `cleanCompleteText`/`translate`,
`processTextToSpeech`, and `concatenateAudioFiles` functions without changing them or
the normal upload flow. It skips OCR, emails, and production file transfer. Files stay
isolated under `API_REQUESTS_DIR/narrations/<jobId>`.

All routes use the existing `X-API-Key` authentication:

- `GET /api/narrations/settings`: returns `voices` and `languages` directly from the
  existing transformation validator, plus `defaults: {voice: "echo", language: "", sanitize: false}`.
  This static route is registered before the `:id` status route.
- `POST /api/narrations`: JSON up to 8 MiB with `jobId` (32 lowercase hexadecimal
  characters), either `content` (whole nonempty document) or `url` (public HTTP(S)
  web page), `voice` (existing voice, default
  `echo`), optional `language` (translation target, default no translation), and
  `sanitize` (boolean, default false). Settings are validated by the existing validator.
  HTTP 202 after preparing/persisting the job. Reusing an ID returns the same
  job rather than creating another paid narration.
  URL requests are fetched server-side with redirects and addresses checked against
  private networks. Extraction uses the existing 100,000-character limit; status
  includes `title` and `truncated` for URL jobs. URL fetching currently requires IPv4.
- `GET /api/narrations/:id`: status, phase, progress, optional remaining-time estimate;
  finished jobs include `fileSize`. Also returns selected `voice`, `language`, and `sanitize`.
  Phases include `sanitizing`, `translating`, `speech`, and `concatenating` as appropriate.
  Speech progress is based on audio files actually saved; preprocessing has phase labels
  rather than a fabricated ETA. Unknown time remaining is null.
- `GET /api/narrations/:id/audio`: only available after TTS and concatenation finish
  successfully. Returns the entire final `audio/mpeg` MP3, not chunks, text, or a ZIP.
  Running/failed jobs return HTTP 409.

FFmpeg is required as with the existing normal pipeline. An isolated child worker
uses the normal TTS/concatenation implementation; it shuts down if its parent server
disconnects. Failed and interrupted jobs are not silently retried or billed again;
the caller may request a new job ID. Finished files/status persist across restarts.

Intermediate working files are deleted once a job finishes or fails. Finished MP3s
and status remain on disk for recovery; manage retention of this directory. Jobs run
independently of normal uploads and may share OpenAI rate limits. Never expose API
keys to browsers. The Zapohteh integration downloads the finished MP3 server-to-server
and saves it inside that Virtual's `sounds/narration.mp3`.

When both sanitization and translation are selected, the API-only worker supplies the
sanitized text to the existing translator. It then uses the translated output and chosen
voice for TTS, and concatenates the matching language-specific output to the final MP3.
No source Virtual Markdown is changed; sanitization and translation only affect narration.