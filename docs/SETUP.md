# Run LearnLens locally

## Windows and VS Code

Use Python 3.11, Git, Node, FFmpeg including ffprobe, and [Ollama](https://ollama.com/download). Install Tesseract with language files if using images or scans. Add binaries to PATH, restart the terminal and verify with ffmpeg -version, ffprobe -version and tesseract --version. Python runs the API and worker. FFmpeg decodes speech. Whisper runs on CPU. Ollama provides vectors and generation. First downloads require internet, several GB of free disk and time.

Open the LearnLens folder in VS Code. Keep all terminals at the project root unless instructed otherwise. On Windows PowerShell use these commands. Skip the copy if you already have an .env.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item -LiteralPath .env.example -Destination .env
.\.venv\Scripts\python.exe -m server.db
ollama pull all-minilm
ollama pull llama3.2
npm.cmd --prefix web ci
```

Start Ollama from its desktop app, or use ollama serve if it is not running. In three separate terminals run one command each.

```powershell
.\.venv\Scripts\python.exe -m uvicorn server.main:app --port 8000
.\.venv\Scripts\python.exe -m server.worker
npm.cmd --prefix web run dev
```

Open http://localhost:5173/signup. Use a disposable development email and a unique password. Local email ownership is unverified. Never expose local authentication publicly. No API key or database password is required in this mode. Local admin access requires setting LOCAL_ADMIN to an exact lowercase test address and restarting the API. Register that address first. Close servers with Ctrl+C.

## WSL Ubuntu, Linux and macOS

Keep Python, FFmpeg, Node, the repository and Ollama on the same side of WSL to avoid path and loopback mismatches. In WSL use VS Code's WSL window. On Ubuntu install system dependencies with the following command.

```sh
sudo apt update && sudo apt install ffmpeg tesseract-ocr tesseract-ocr-hin libgomp1
```

On macOS use brew install python@3.11 ffmpeg tesseract node ollama. Install a Python 3.11 runtime with venv support, Node 24+ and Ollama for your platform. The following assumes python3.11 is available.

```sh
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python -m server.db
ollama pull all-minilm
ollama pull llama3.2
npm --prefix web ci
# Each of the following runs in its own terminal
.venv/bin/python -m uvicorn server.main:app --port 8000
.venv/bin/python -m server.worker
npm --prefix web run dev
```

## First study session

1. Create Operating Systems. Optionally choose a goal and exam date.
2. Generate a synthetic PDF with python -m server.fixture demo.pdf using the virtual environment. Upload it with a short spoken lecture you have permission to use. Video analysis uses audio only. The first transcription downloads the multilingual tiny model.
3. Wait for Ready. Ask “What is deadlock?” Inspect the retrieved passages. Citations identify retrieved evidence. Relevance and factual entailment still need human checking.
4. Use Study notes and Practice quiz. Enter Deadlock as the topic. Start with one Recall question. Submit and check Progress.
5. Choose Syllabus before uploading a file with one topic per line. Choose Past paper for each paper. Include years in filenames and explicit marks near each question. Correct the proposed topics in Exam readiness. Open Study planner and choose a future date.
6. For a safe reset stop both processes, change DATA_DIR to a fresh folder, leave DATABASE_URL unset and rerun python -m server.db. This preserves the previous data. Never reuse a production bucket in development.

## Configuration

See [.env.example](../.env.example). Keep secrets server-side. Never prefix credentials with VITE_. Use an isolated development database and API instance. Hosted mode requires PILOT_EMAILS with approved verified accounts. The browser build reads VITE_API_ORIGIN from the web build environment. Set FRONTEND_ORIGIN on the API to the exact frontend origin. Leave these unset for local Vite proxy mode.

|Setting|Meaning|
|---|---|
|DATA_DIR, DATABASE_URL|Persistent local files, SQLite by default. For PostgreSQL use postgresql+psycopg://user:password@host:5432/database with TLS on a remote database|
|OLLAMA_URL, LLM_MODEL, EMBED_MODEL|Ollama endpoint and models. The schema requires 384-dimensional embeddings. Use all-minilm, or a compatible local encoder. The legacy bge-m3 does not fit unchanged|
|EMBED_URL, EMBED_VERSION|Optional trusted local OpenAI-compatible embedding endpoint and index label. Increment version after any encoder or chunking change. Use Manage source → Retry / reindex on each file, then wait for Ready. Do not change models during processing|
|CHAT_URL, API_KEY, CLOUD|Optional OpenAI-compatible /v1/chat/completions endpoint and server token. For remote generation set CLOUD=1 and obtain each user's consent in Settings. Do not point embedding calls at an external service|
|WHISPER_MODEL, OCR_LANG|tiny or local faster-whisper directory. Try base for quality if memory allows. OCR defaults to eng. Use eng+hin with both language packs. English embeddings may miss Hindi matches|
|MAX_MB, CHUNK_CHARS, TOP_K|Per-upload cap, approximate character window and retrieved passage count. Defaults 200, 600 and 5. Shorten the window for dense notation. Overlap about one seventh. Token limits depend on the encoder|
|PRODUCTION, SUPABASE_URL, SUPABASE_ANON_KEY, GOOGLE_AUTH, ADMIN_IDS|Use PRODUCTION=1 with HTTPS, project URL, public auth key and comma-separated verified admin UUIDs. Enable Google only after configuring its provider. Leave LOCAL_ADMIN empty|
|STORAGE_BUCKET, STORAGE_SERVICE_KEY|Optional private Supabase bucket and server-only service role key. Blank uses durable filesystem shared by API and worker|
|DB_PASSWORD, READINESS_WEIGHTS|Compose password and configurable quiz, assessment coverage and task weights|

### Models and credentials

For a smaller Ollama setup pull llama3.2:1b and set LLM_MODEL accordingly. Only one chat provider is used. The original Ollama embedding request is adapted from the CLI. See [Ollama embed](https://docs.ollama.com/api/embed). The alternative tested locally used llama.cpp servers with a 384-dimensional BGE-small-en-v1.5 GGUF and Qwen2.5-0.5B-Instruct Q4_K_M GGUF. If you have the model files, run each command separately.

```sh
llama-server -m embed.gguf --port 18082 --embedding --pooling cls -c 2048 -b 2048 -ub 2048
llama-server -m q.gguf --port 18081 -c 4096 -t 4
```

Set EMBED_URL=http://127.0.0.1:18082/v1/embeddings, EMBED_MODEL=bge-small, CHAT_URL=http://127.0.0.1:18081/v1/chat/completions and LLM_MODEL=qwen. Keep model servers on loopback. Check model licenses before redistribution. No weights are committed.

For optional paid cloud generation obtain a project key from the [OpenAI platform](https://platform.openai.com/api-keys), set API_KEY, CHAT_URL=https://api.openai.com/v1/chat/completions, CLOUD=1 and an available LLM_MODEL. Keep embeddings local. Questions and retrieved text will leave the machine. Confirm spending limits and data terms first. No billing or hosted account was configured.

## Tests and builds

Activate the virtual environment or substitute its full Python path. Use a disposable database for the Chrome journeys. The public sample and offline recovery test can also run with just the Vite frontend. Use a clean development setup. pytest creates temporary SQLite accounts and files. The default run substitutes the model functions. The live run needs running model servers and environment variables exported in the shell, because tests ignore .env.

```sh
python -m pytest server -q
python evaluation/verify.py
node --test supabase/enrollment.test.mjs
ruff check server evaluation
ruff format --check server evaluation
npm --prefix web run lint
npm --prefix web test
npm --prefix web run build
```

To repeat live verification create a short spoken MP4 named demo.mp4 explaining deadlock in the project root. Use Chrome and the running frontend, worker and API with a disposable database. For Windows use the following. For bash replace the first two assignments with export LIVE_VIDEO="$PWD/demo.mp4" and export PDF="$PWD/demo.pdf" and use npx.

```powershell
$env:LIVE_VIDEO = "$PWD/demo.mp4"
$env:PDF = "$PWD/demo.pdf"
.\.venv\Scripts\python.exe -m server.fixture demo.pdf
.\.venv\Scripts\python.exe -m pytest server -q -s
Set-Location web
npx.cmd playwright test flow.spec.mjs planner.spec.mjs --workers=1
```

## Docker and deployment

Copy .env.example to .env and give DB_PASSWORD a unique long alphanumeric value. Compose overrides the DB, data path and Ollama endpoint. Leave local endpoint overrides blank.

```sh
docker compose up -d --build
docker compose exec ollama ollama pull all-minilm
docker compose exec ollama ollama pull llama3.2
docker compose logs -f worker api
```

Visit http://localhost:8080. Stop with docker compose down. Volumes retain data. The migrate service initializes the schema. See [hosting, operations and pilot checklist](DEPLOYMENT.md) for Supabase, Vercel and VPS options. Docker was unavailable for verification.

### Troubleshooting

Queued files need a running worker using the same database. Failed embeddings require a healthy endpoint and a 384-dimensional model. For failed media check ffprobe, speech volume and the Whisper cache. Empty scanned PDFs need Tesseract. If uploads fail at a proxy check its request limits and the plan cap. A blank private viewer can mean session expiry or unsupported media codecs. Reauthenticate, then try the original download. Use Retry after fixing processing errors. On Windows use npm.cmd if execution policy blocks PowerShell shims.

## Optional GitHub Actions

The [CI template](ci.yml.example) runs the checks above on Linux. To enable it, review and copy it to .github/workflows/ci.yml using an account with workflow permissions. The published repository leaves it inactive.
