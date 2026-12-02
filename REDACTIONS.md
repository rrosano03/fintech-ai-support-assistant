# Redactions and changes from the submitted package

This repository contains the M3D1 code package as submitted, plus its evaluation outputs. It differs from the submitted package only in the changes listed here.

## Redaction: customer name

The customer's name in the fictional customer record was replaced everywhere it appears. **"Lucas Andrade" is a fictional name invented for this repository.** It does not refer to any real person.

| File | Change | Occurrences |
|---|---|---|
| `src/context/dados-cliente.json` | Full name → `Lucas Andrade` (fictional) | 1 |
| `evals/resultados/resultados.json` | First name → `Lucas` (in "Senhor …" and "senhor …" in model answers, drafts and judge justifications) | 61 |
| `evals/resultados/outputs.md` | First name → `Lucas` (same contexts) | 38 |

No other text was changed:
- The replacement name has the same grammatical gender as the original, so the surrounding forms of address ("Senhor", "o senhor") are still correct.
- Model output that was already inconsistent stays as generated. For example, one CT11 draft addresses the customer as "a senhora".
- `relatorio.md` contained no occurrence and is unchanged.

**Verification:**
- **Test behavior is preserved.** No test or evaluation case refers to the customer's name. `npm test` passes 16/16 on both the original and the redacted code.
- **Evaluation totals are unchanged.** They were recomputed from `resultados.json` before and after the change, with identical results: 39/42 passed, statuses 33/9/0/6/0, CT12 0/3, and every other case 3/3. The results match `relatorio.md`.
- **The JSON files are still valid.**

## Added

| Path | Origin |
|---|---|
| `evals/resultados/outputs.md`, `relatorio.md`, `resultados.json` | Author's working copy (see Provenance). Not in the submitted package |
| `README.md` | New English README |
| `docs/README.md`, `docs/architecture.md`, `docs/context-engineering.md`, `docs/guardrails-and-safety.md`, `docs/testing-and-evaluation.md`, `docs/evaluation-report.md`, `docs/limitations.md` | New English documentation |
| `REDACTIONS.md` | This file |
| `.github/workflows/ci.yml` | Offline CI added after submission (Dec 2026): runs the tests, type check and a documentation link check on every push and pull request. No API key, no model calls. Verifies only; never regenerates or commits files. |
| `.github/scripts/check_links.py` | Offline CI added after submission (Dec 2026): runs the tests, type check and a documentation link check on every push and pull request. No API key, no model calls. Verifies only; never regenerates or commits files. |

## Renamed

| Submitted path | Path here | Content |
|---|---|---|
| `README.md` (Portuguese) | `README.pt-BR.md` | Three lines edited (see below) |

## Edited for publication

| File | Change | Reason |
|---|---|---|
| `README.pt-BR.md` | Heading "Requisitos da aula e onde estão" → "Funcionalidades e onde estão", column "Requisito" → "Funcionalidade", row "Casos de teste (mín. 10)" → "Casos de teste" | Removes wording taken from the course assignment. The table content (features and file locations) is unchanged |
| `.gitignore` | Added `.DS_Store` (submission). Added `.env.*`, `!.env.example`, `coverage/`, `dist/` and `*.log` (post-submission, Dec 2026) | Keeps macOS metadata files out of the repository. The later entries keep local secrets, build output and log output out of the repository |

No code, test, data or evaluation file is affected. The submitted originals are kept unmodified outside this repository.

## Not included

| Item | Reason |
|---|---|
| `.env` | Holds the author's API key. It is never copied, and `.gitignore` excludes it. `.env.example` (no key) is included |
| `node_modules/` | Installed with `npm ci` from `package-lock.json` |

## Provenance

- **Submitted package:** course ZIP, SHA-256 `bb06ae6d91559d569888f7118621f926f9c8f4e1b3b1ed3045dccebdb8ee3117`, kept unmodified by the author. It contains 27 files. Apart from `src/context/dados-cliente.json` (redacted), `README.md` (renamed and lightly edited) and `.gitignore` (entries added), all of them are byte-identical here.
- **Evaluation outputs:**
  - `npm run eval` produced them in the author's working copy. The report timestamp is 2026-11-30T21:11:54Z. The files were written at 18:11:54 local time (UTC−3), the same instant.
  - They are dated after the files in the submitted package and were not part of it.
  - **Correspondence with the code, as checked on 2 Dec 2026:**
    - Every code and data file in the working copy is byte-identical to the submitted package (27/27).
    - The last modification of any of those files (17:57:12) precedes the run.
    - The installed `openai`, `tsx` and `typescript` versions equal `package-lock.json`.
    - All 42 recorded questions are identical to `evals/casos.json`.
    - The case categories and rules in `relatorio.md` match `casos.json`.
    - The report's fixed text matches the template in `evals/run.ts`.
  - **Limitation.** These checks show consistency, not proof. File modification times can be changed, and the result files do not record a hash or version of the code that produced them. Model settings other than the model names came from the author's local `.env`, which was not read or published, so they are unknown.
  - Checksums of the three files before redaction are kept privately by the author and are not published.
