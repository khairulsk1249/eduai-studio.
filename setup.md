# Setup

Check first, install only what is missing:
```
ffmpeg -version | head -1                      # FFmpeg 6+
node -v                                        # Node 18+
python3 -c "import numpy; print('py ok')"
node -e "require('playwright')" 2>/dev/null || echo "no playwright"
python3 -c "import mlx_whisper" 2>/dev/null || python3 -c "import faster_whisper" 2>/dev/null || echo "no whisper"
```

## On the user's own computer
Never install without a clear yes. In one Hindi message say what is missing (name, purpose, size) and ask "Kya main ye install kar doon?" `[wait]`. Commands that need a password: give them in a code block for the user's own terminal.
- System: Node.js, FFmpeg, Python 3.10+ (macOS `brew install node ffmpeg python`; Windows `winget install OpenJS.NodeJS.LTS Gyan.FFmpeg Python.Python.3.12`).
- In WORK:
  ```
  npm init -y && npm i playwright && npx playwright install chromium     # renderer's browser, ~170 MB
  python3 -m venv .venv && . .venv/bin/activate                           # Windows: .venv\Scripts\activate
  pip install numpy
  pip install mlx-whisper        # Apple Silicon Mac (M1/M2/M3/M4) — fastest
  pip install faster-whisper     # every other computer
  ```
  The Whisper model (large-v3-turbo, about 1–1.6 GB) downloads on the first transcription.
- Disk: ~3 GB setup, plus ~1 GB per hour of video while rendering.

## Time estimates (tell the user once)
- Transcription of 30 min audio: about 2–5 min on an Apple Silicon Mac with mlx-whisper; 10–25 min with faster-whisper on a CPU.
- Rendering: frames where nothing is being written are reused, so a 30 min video usually renders in about 10–30 min on a normal laptop (`--workers 3`; more workers on a strong machine).

## In a cloud sandbox
Install what is missing (`pip install --break-system-packages ...`, `npm i playwright`). If the Whisper model download is blocked, say so plainly: the transcription has to run on the user's computer (or they can provide a transcript with timestamps).

Fonts are bundled (SIL OFL): Kalam handwriting for the board in `SKILL/engine/fonts/`, Mukta for the PDF in `SKILL/assets/pdf-fonts/`. The PDF and the thumbnail use the same Playwright browser as the renderer.

Web search is needed for the answer check; if the session has none, say so and skip that step (status `not_found` for all).
