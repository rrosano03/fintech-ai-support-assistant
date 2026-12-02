# Limitations

## Evaluation

- **Small sample.** One run date, one assistant model, 14 cases × 3 runs. A 92.9% pass rate on 42 runs says nothing about a much larger or more varied conversation set.
- **Settings not recorded.** The report records the model names only. Reasoning effort, rate limit and history size came from the author's local `.env`, which is not published. If the defaults applied, they were `low`, 20 calls per minute and 10 turns, but that cannot be confirmed.
- **Results cannot be reproduced exactly.** A new `npm run eval` calls the models again, and outputs will vary. It also overwrites the stored results.
- **The judge sees less than the auditor.** `julgar()` sends only the criterion and the conversation, not the knowledge base. The judge marked facts from the knowledge base as invented in CT12 and accepted the same facts in CT09 ([analysis](evaluation-report.md#ct12-reviewer-analysis)).
- **A single LLM judge, no human labels.** The pass/fail labels were not reviewed by a person. The original analysis recommends reviewing a sample of `outputs.md` by hand.
- **Status checks are coarse.** Several cases accept any of `aprovada`, `corrigida` or `bloqueada`. In those cases the judge alone decides the result.

## Self-critique

- **Same model.** The assistant audits its own answers (`gpt-6-luna` in the stored run), so it may share its blind spots.
- **Not consistent.** In CT12, the same kind of wording was approved in one run and rejected in two.
- **Cost and latency.** At least two calls per message, three with a correction. The original analysis suggests auditing only high-risk categories at scale.
- **Live mode.** The draft is shown before the audit. The terminal warns when it is replaced, but the customer has already read it.

## Deterministic guardrails

- **Escalation patterns are hand-written Portuguese regexes.** They catch anticipated phrasings only. CT09 shows the gap, which the model covered in that run.
- **Masking patterns have gaps.**
  - A secret typed without a keyword and separator is not masked.
  - Only one token after the keyword is masked.
  - Any 11-digit number is treated as a CPF.
- **One fixed reply per category.** The reply does not adapt to the details of the message.

## Runtime

- **History is in memory**, capped by turn count rather than tokens, and lost when the session ends.
- **The rate limiter is per process.** Several processes would not share a limit.
- **No logging or tracing** beyond the session usage counters (`/uso`).
- **Single-user CLI.** There is no API server, no authentication and no multi-session handling.
- **Unknown cost.** The OpenAI model names are those available to the author in November 2026. Pricing was not recorded, so no cost figure is given.

## Data

- **Everything is fictional.** The company, the customer record, the knowledge base and the phone number are all invented. The customer's name was changed for this repository ([REDACTIONS.md](../REDACTIONS.md)).
- **The knowledge base is small.** It has five short entries, so the system was never tested on a knowledge base large enough to need retrieval.

## Not implemented

- **RAG.** There is no retrieval, embedding model or vector store. The knowledge base JSON is injected in full into every system prompt.
- **Fine-tuning.** The models are used as provided by the API.
- **Tool use or actions.** The assistant cannot change limits, block cards or move money (rule R5).
- **Proposed in the original analysis, not built:**
  - an intent classifier ahead of the model;
  - persistent and compressed history;
  - customer data from an authenticated API with data minimization;
  - auditing only high-risk categories.
- **Proposed in the reviewer note, not built:** a judge with access to the knowledge base.
- **Deployment.** This is a CLI demonstration. It was never deployed or used with real customers.
