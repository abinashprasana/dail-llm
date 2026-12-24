# Q&A evaluation status

`candidates.jsonl` contains 52 **unreviewed** source-derived candidates: three quoted-speaker questions and one artificial unanswerable question for each year, 2014–2026. The generator is `python -m scripts.build_eval_candidates`. These are useful for checking plumbing and Unicode, but quoted text and 1 January non-sitting dates make them far easier than natural public questions. They do not satisfy the 50–100 independently checked, varied release set in the plan. Every row has `reviewed: false`; the LangSmith upload path refuses such rows.

`results/exploratory.json` is the raw local run from 3 October 2026 using the complete 496,826-passage FTS index and the two-term evidence gate. Lexical baseline and LangGraph retrieval each reached recall@5 of **1.00** on the 39 positive candidates. All 13 artificial negatives returned `insufficient_evidence`, giving refusal correctness **1.00** for this set. Every citation ID was in the retrieved set. The graph returned `sources_only` for the positive questions because no Workers AI account was configured; claim support and answer quality were **not assessed**. Mean measured latency was **1,345 ms** for baseline retrieval and **1,390 ms** for the graph including retrieval and fallback; the slowest queries in this run took **3,866 ms** and **2,083 ms** respectively. A previous cold run took 17,307 ms on its first lexical query. This is too variable to claim free public readiness.

`realistic.jsonl` contains 150 **unreviewed** questions written for this project: 95 that the record should cover, including names without fadas and Irish, and 55 off-topic ones. Forty carry `expected_patterns`, and `useful_at_5` is the share of five results that are at least 150 characters long and match all of them. This is a keyword proxy, not a judgement of relevance. Rows marked `held_out` were written after the first 100 had been used to examine the evidence rule. All 50 were then used to confirm the threshold, so they are no longer unseen.

Local runs on 24 December 2026 over the full index, with no answer model:

| Measure | Previous index and two-term rule | Current index and 70% rule |
|---|---|---|
| Useful results in the top five | 0.735 | 0.965 |
| Real questions answered with sources | 94 of 95 | 95 of 95 |
| Off-topic questions refused | 18 of 55 | 44 of 55 |

The current version also keeps recall@5 and refusal correctness at 1.00 on `candidates.jsonl`. Off-topic questions whose words all appear in one speech, such as "What is the capital of France?", still return sources. Run it with `python -m scripts.evaluate_qa eval/realistic.jsonl`.

Before public launch, people need to write and check a separate held-out set spanning ordinary phrasing, Irish, cross-debate synthesis, ambiguity, genuine unanswerable requests, recent and older dates. They need to review whether each cited passage actually supports each claim. Run the model-connected comparison, log prompt and trace identifiers, and measure D1/Workers AI storage, latency, daily usage, and failure handling on free accounts. No Langfuse trace or LangSmith experiment exists yet because credentials have not been supplied. The evaluation script is `python -m scripts.evaluate_qa eval/candidates.jsonl --out eval/results/exploratory.json`; use `--langsmith-dataset` only after every question is independently reviewed.
