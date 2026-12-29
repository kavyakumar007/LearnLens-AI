# When the tutor can’t answer, can the student still find the evidence?

**Product question**
A student reviewing an unfamiliar concept has two jobs. They need an explanation and they need to know whether it matches what their lecturer taught. LearnLens links the explanation to a course page or timestamp, then turns the material into recall practice.

**Who might benefit**
The first audience is an undergraduate revising across PDFs and recorded classes before an exam. A second use case is a student returning to a missed lecture on a phone. These are hypotheses. No interviews or real student outcomes are represented here.

## Decisions before testing

| Priority | Decision | Cost or risk |
|---|---|---|
| First | Preserve the page or timestamp during ingestion and enforce workspace ownership on the server | Extraction and indexing add waiting time |
| First | Let the learner choose files and decline unsupported answers | Conservative checks can hide a useful passage |
| Next | Keep practice, card review and planning in the same workspace | A scheduled block does not establish mastery |
| Later | Explore group work and paid plans after individual repeat use | Collaboration introduces new permission and privacy questions |

## The failure that changed the interface

The [baseline](../evaluation/baseline.json) gave nine direct hits. In the cache case the answer was present on page two.

> A cache stores frequently requested data to reduce access time.

The question was “Why use a cache?” A refusal left the learner without the page. Asking the model for a shorter sentence produced the same miss. The team could have relaxed the evidence rules, which risked showing an unsupported answer. Instead, the [chat service](../server/chat.py) now keeps the first passage when it contains all remaining question terms after filtering. The UI labels it as unverified and the event is recorded separately as `related_passage`.

The fallback recovered the cache passage. In the same run, the median question was refused and “find” was absent from the source. The fallback was too literal to recover it. One changed case in a small repeated sample cannot establish a causal improvement or regression. Keep the label and test paraphrases before widening matching.

## Original ten-case experiment by task

| Simulated account topic | Outcome | Seconds |
|---|---|---:|
| Deadlock | Direct hit | 5.88 |
| Evaporation | Direct hit | 4.49 |
| Opportunity cost | Direct hit | 6.56 |
| Median | Refusal despite available evidence | 11.95 |
| Cache | Labeled passage on page two | 10.59 |
| Inertia | Direct hit | 7.61 |
| Metaphor | Direct hit | 3.94 |
| Break-even | Direct hit | 8.11 |
| Primary key | Direct hit | 8.91 |
| Queue | Direct hit | 4.49 |

[Scoring and raw results](../evaluation/) · [Exact test inputs](../evaluation/cohort.py)

The two slowest responses also produced no direct answer. That makes wait time a usability question worth observing. Nobody has yet reported frustration or satisfaction in a study.

## Expanding to 25 accounts

[The larger run](../evaluation/EXPANDED.md) repeated the ten cases and introduced fifteen new ones. Twelve of the fifteen new questions passed. Mean, density and diffusion joined median as misses. Two questions explicitly asked for calculation methods. Test formula wording and paraphrases separately before changing retrieval or promoting a different model. The median response time of 14.92 seconds also warrants a queue indicator and a repeat test with staggered arrivals. The workload changed along with concurrency, so this comparison cannot isolate the cause of the delay.

## Final review · Can the tutor decline a plausible question?

The initial unrelated prompt was too easy. A second test asked about a missing year, scientist or textbook while keeping the right topic in the question. Five of 25 replies were misleading, including a real chlorophyll quote offered for an inflation question. Showing a citation alone could give students false confidence.

The response checker now compares each claim against a single sentence, preserves content word order and checks numeric signs and negation. The tutor also checks for a matching attribution or date when those cues are present. The excerpt rule ignores generic question verbs while keeping topic terms. After the change, the same 25 on-topic negatives were refused. Direct answers passed on 22 of 25 supported cases, with three labeled excerpts. See the [comparison](../evaluation/RELEASE.md).

These fixtures informed the changes, so the next decision requires unseen examples. Track the cost of false refusals as well as unsupported answers. The current English rules can reject a valid paraphrase. They cannot prove that a sentence actually answers a question.

## Next decisions

1. **Trust.** Build a held-out set of 50 questions including paraphrases, distractors and unsupported prompts. Have two reviewers independently score factual support and citation location. Compare the current rule with semantic matching on identical inputs. Block wider testing on any cross-account disclosure. Reject a variant if it increases unsupported answers.
2. **Usability.** With consent, start with one student and synthetic materials. Ask them to find a fact, show where it came from, then complete one quiz without hints. Repeat with four more only after account isolation and deletion work in the hosted environment. Record anonymous task outcomes, elapsed time, help needed and where the student hesitated. Ask “How did you decide whether to trust that answer?” and “What would you do next?” Avoid recording passwords, course files and raw prompts.
3. **Activation.** Proposed pilot threshold is four of five participants completing the task unaided in ten minutes. If fewer finish, fix the most frequent obstacle before recruiting more. Five observations support qualitative discovery only.
4. **Repeat value.** Proposed weekly measure is unique learners who inspect a source and complete a practice attempt in the same workspace within seven days. Deduplicate by learner. Exclude demo and synthetic accounts. Measure return in the following week separately. Pair with source mismatches, processing failures, latency and deletion failures. Instrument and validate these joins before reporting them.
5. **Learning.** If students return, compare delayed recall on matched topics with and without the workflow. Quiz completion alone cannot show improved learning.
