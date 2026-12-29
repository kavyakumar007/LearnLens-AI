# How the simulation works

For the final validation, see the [release and challenge comparison](RELEASE.md). For the original larger run, see [25 simulated accounts](EXPANDED.md). The original comparison follows.

Ten synthetic accounts run the same workflow with different questions. The script generates each two-page PDF in memory. Page one holds another case's fact and page two holds the expected sentence. Each client uses its own session and workspace. Signups, uploads and worker jobs run sequentially. A barrier starts ten question tasks together through FastAPI TestClient. Each task then asks the same unsupported question, “Explain photosynthesis.” Study actions run sequentially.

| Run | Direct hits | Related excerpts on target | Median seconds | Max seconds |
|---|---:|---:|---:|---:|
| [Baseline](baseline.json) | 9 | 0 | 6.625 | 10.61 |
| [Prompt trial](prompt-trial.json) | 9 | 0 | 8.280 | 10.81 |
| [Final](final.json) | 8 | 1 | 7.085 | 11.95 |

A direct hit requires the [case's required substrings](cohort.py) and at least one numeric citation, with every cited index pointing to page two of the correct file. A related excerpt must contain the expected sentence and have the correct file and page. This check can miss valid paraphrases and accept misleading answers containing the right words. Inspect the JSON to judge the wording. Times cover the supported question on the local machine. The repeated unsupported question tests a narrow refusal path. This exercise cannot estimate real traffic capacity, adoption, general hallucination rates or learning gains.

Each run also checks that every PDF became ready, each quiz hid the key and scored an intentionally wrong response zero, a Good card review set a future due time, and each plan contained three blocks. Each student attempts three reads belonging to the next account and one admin request. All 40 checks per run returned the expected denials. More routes and hosted access policies still need separate testing.

## Result graphics

Run `python evaluation/visuals.py` at the repo root to regenerate the README cover and [results chart](../docs/visuals/release.svg). Tile numbers follow the [case table](EXPANDED.md). The bars use the same colors and are sorted by elapsed time. Each bar covers the first question only.

## Repeat

From the project root run `python evaluation/verify.py` to validate the saved aggregates using the standard library. To regenerate, install the [Python dependencies](../docs/SETUP.md) and start two llama.cpp servers in separate terminals. Supply your own Qwen2.5-0.5B-Instruct Q4_K_M and BGE-small-en-v1.5 F16 GGUF files respectively.

```sh
llama-server -m chat.gguf --host 127.0.0.1 --port 18551 -t 4 -c 4096
llama-server -m embed.gguf --host 127.0.0.1 --port 18552 -t 4 --embedding --pooling cls -c 2048 -b 2048 -ub 2048
```

In a fresh PowerShell terminal with the virtual environment active, run

```powershell
$env:CHAT_URL="http://127.0.0.1:18551/v1/chat/completions"
$env:LLM_MODEL="qwen"
$env:EMBED_URL="http://127.0.0.1:18552/v1/embeddings"
$env:EMBED_MODEL="bge-small"
python -m evaluation.cohort
```

Use Python 3.11. The script uses temporary SQLite and buffered chat. Set EXPERIMENT to baseline or prompt before running to disable the excerpt path or also apply the [prompt change](trial-prompt.txt). Unset it for the final version. Save evaluation/latest.json before repeating. Inference can vary between runs. The original results cover three passes over the same ten cases.
