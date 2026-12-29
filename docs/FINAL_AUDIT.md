# Local release checks

**Decision** · Suitable for a portfolio walkthrough with synthetic content. Public enrollment and real classroom use remain unverified. The public repository is a standalone export. The deployed demo has fixed sample content and may differ from this revision.

| Risk | Observation and cause | Action and verification |
|---|---|---|
| High · misleading answers | A supported cache question was refused. The strict evidence check discarded the references. | Preserve one matching passage under a separate label and analytics event. Added a regression test for that case. The median example still shows a limitation. |
| High · private data | Copying a working deployment would carry configuration and historical files into a public repository. | Fresh Git history, blank pilot configuration, example domains, synthetic fixtures and separate local secrets. Hosted permissions require independent validation. |
| High · authorization | Separate learners could be affected by a missing owner check. | Checked adjacent accounts' workspace items, file bytes and extracted text plus admin access. Browser planner test also switched identities. This covers selected endpoints only. |
| Medium · misleading measurement | A passage can help even when the model fails. Counting it as a verified answer would inflate the result. | Report direct hits, related excerpts and unresolved questions separately. Inspect [measurement definitions](METRICS.md). |
| Medium · performance | Build reported chunks over 500 kB. Large media and simultaneous inference can add latency. | Measure time to first usable answer and mobile download cost before scaling. Consider loading heavy viewers on demand. |

## Executed on Windows

| Check | Result |
|---|---|
| Python API and worker suite | 24 passed, including the new excerpt regression. Standard suite uses model doubles. |
| Ruff lint and formatting | Passed |
| Frontend clean dependency installation, Prettier, TypeScript and Vite production build | Passed with build warnings including bundle size |
| Vitest | 4 passed |
| Node enrollment contract | 1 passed with test dependencies. Live Supabase enrollment was outside this check. |
| Chrome via Playwright, production preview, local API and worker | Private learning journey passed in 46.7 s, including a PDF page change, video seek to 2.4 s, practice, planning, mobile layout and sign-out |
| Chrome planner scenario | Passed in 12.6 s, including persistence, isolation and sign-out |
| Interactive hosted sample | PDF page seven and correct quiz feedback observed with fictional content |

The live local browser run used a synthetic PDF, a short spoken MP4, a local Whisper model, local embedding and chat servers, and buffered responses. The [simulation](../evaluation/) provides complementary API measurements. Browser timings are test durations. They do not measure human task completion.

## Readability update

The refreshed chat groups citations by answer and keeps additional retrieval matches in a disclosure. A Chrome test caught a previous PDF page briefly appearing under a new page label. The viewer now hides the old page immediately on navigation. The test verifies that both pages contain rendered text and differ.

The updated frontend passed six unit tests, formatting, TypeScript and a production build with the existing size warnings. Chrome passed both the private learning journey and the planner scenario. The chat checks cover horizontal overflow at 320, 390, 768, 920 and 1280 pixels. This update reuses the original AI evaluation data.

## Before inviting a student

Use the [setup guide](SETUP.md) and [deployment checklist](DEPLOYMENT.md). Configure verified identity, a restricted pilot allowlist, private storage, least-privilege database access, HTTPS and model endpoints. The optional enrollment code requires your own configuration and review. Never expose local signup. Recheck isolation, removal of derived data, backup retention, session expiry, offline behavior and shared-network throttling on the exact deployed version. Verify Docker startup separately. Full accessibility, real-device coverage, long lectures, model safety and learning outcomes are open.
