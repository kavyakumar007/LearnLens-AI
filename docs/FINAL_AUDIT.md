# Release review · LearnLens AI

**Verdict** · Publishable portfolio MVP. The walkthrough uses synthetic content. Schedule a supervised student pilot only after a fresh hosted access and deletion check. Keep the laptop service private outside scheduled sessions.

## Final verification

| Check | Observed result |
|---|---|
| FastAPI and worker | 28 passed with the standard fixtures, then 28 passed with local models and a spoken MP4 enabled. These executions cover the same tests. |
| Retrieval | All eight expected sources ranked first on the small local retrieval fixture. |
| Browser | Three Chrome scenarios passed. Sample and offline recovery, private PDF and video study flow, planner persistence and isolation. |
| Web build | Six Vitest tests passed, Prettier and TypeScript passed, production builds passed in the public and pilot copies. Vite warned about a lazy answer bundle over 500 kB and dependency directives. |
| Python quality | Ruff lint and formatting passed. |
| Other checks | One Node enrollment contract passed. npm audit reported zero known issues in the frontend dependency tree at review time. This covers neither Python packages nor a full security review. |
| AI | [Release comparison](../evaluation/RELEASE.md) covers 25 synthetic workspaces with three prompts each. The 100 expected access denials cover selected routes. |

## What changed in the final pass

| Priority | Finding | Fix and remaining risk |
|---|---|---|
| High | A word-set check accepted role reversal, omitted negation and numeric sign changes. Answers could combine words from separate sentences. | Check one sentence at a time with ordered terms, negation and signed numeric tokens. Regression fixtures pass. This is a lexical screen with limited English coverage. |
| High | Five plausible unsupported prompts produced unrelated quotations. | Require relation or year evidence for supported question patterns. All 25 were refused on replay. More diverse unseen tests remain necessary. |
| Medium | Public pages depended on a live API, and the scheduled pilot advertised open registration. | Skip public-page configuration calls. Give private routes a timeout and recovery link. Show the demo and pilot instructions on the scheduled deployment. |
| Medium | Invalid embedding vectors could produce undefined ranking or division errors. | Reject zero and nonfinite vector norms before storing or comparing them. |
| Medium | Generic query verbs could hide useful sources. | Relax only the labeled excerpt rule. Keep those events separate from successful answers. |

## Earlier checks and context

**Decision** · Suitable for a portfolio walkthrough with synthetic content. Public enrollment and real classroom use remain unverified. The public repository is a standalone export with blank deployment settings. The deployed demo has fixed sample content and may differ from this revision.

| Risk | Observation and cause | Action and verification |
|---|---|---|
| High · misleading answers | A supported cache question was refused. The strict evidence check discarded the references. | Preserve one matching passage under a separate label and analytics event. Added a regression test for that case. The median example failed in an early run and later passed. Model outputs vary. |
| High · private data | Copying a working deployment would carry configuration and historical files into a public repository. | Fresh Git history, blank pilot configuration, example domains, synthetic fixtures and separate local secrets. Hosted permissions require independent validation. |
| High · authorization | Separate learners could be affected by a missing owner check. | Checked adjacent accounts' workspace items, file bytes and extracted text plus admin access. Browser planner test also switched identities. This covers selected endpoints only. |
| Medium · misleading measurement | A passage can help even when the model fails. Counting it as a verified answer would inflate the result. | Report direct hits, related excerpts and unresolved questions separately. Inspect [measurement definitions](METRICS.md). |
| Medium · performance | Build reported chunks over 500 kB. Large media and simultaneous inference can add latency. | Measure time to first usable answer and mobile download cost before scaling. Consider loading heavy viewers on demand. |

## Earlier Windows run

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
