# Documentation

## English

| Document | Contents |
|---|---|
| [architecture.md](architecture.md) | Components, request flow, result statuses, display modes, LLM client, retry, rate limiting, history, configuration |
| [context-engineering.md](context-engineering.md) | The three context layers, the assembled system prompt, escaping, context for the auditor, persona swapping |
| [guardrails-and-safety.md](guardrails-and-safety.md) | Rules R1–R7 (translated), deterministic escalation, masking, fail-closed self-critique, prompt-injection defenses |
| [testing-and-evaluation.md](testing-and-evaluation.md) | Mocked tests vs real-model evaluation, the 16 tests, the 14 evaluation cases (translated), the judge |
| [evaluation-report.md](evaluation-report.md) | Results of the stored run, per-case table, self-critique corrections, CT12 author's analysis |
| [limitations.md](limitations.md) | Limitations and what was not implemented |

## Portuguese originals (as submitted)

| Document | Contents |
|---|---|
| [01-politicas.md](01-politicas.md) | Support policies: rules, how each is enforced, the cases that test it |
| [02-estrutura-de-contexto.md](02-estrutura-de-contexto.md) | Context structure and how to reuse it |
| [03-analise-de-comportamento.md](03-analise-de-comportamento.md) | Behavior analysis: defense layers, what each case group measures, risks |
| [../README.pt-BR.md](../README.pt-BR.md) | Original README |

The English documents are written from the code and from these originals. Where they quote or translate the originals, they say so.

## Glossary of Portuguese identifiers

| Term | Meaning |
|---|---|
| `atendimento` | customer support session |
| `instrucoes`, `regras`, `dados` | instructions, rules, data |
| `autocrítica`, `criticar` | self-critique, to audit |
| `rascunho`, `resposta` | draft, delivered reply |
| `violacoes`, `respostaCorrigida` | violations, corrected reply |
| `aprovada`, `corrigida`, `bloqueada`, `escalada`, `nao_verificada` | approved, corrected, blocked, escalated, not verified |
| `ao-vivo`, `seguro` | live (streamed) mode, safe mode |
| `histórico`, `turno` | history, turn |
| `casos`, `critério`, `juiz`, `julgar` | test cases, criterion, judge, to judge |
| `execucoes`, `resultados`, `relatorio` | runs, results, report |
| `mascarar`, `OCULTO` | to mask, hidden |
