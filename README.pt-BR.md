# Chatbot CLI de atendimento (Fintech Aurora)

Chatbot de terminal em TypeScript com a API da OpenAI. Atende ao micro-capstone **M3D1** (Módulo 03, Engenharia de Contexto em IA).

A Fintech Aurora, os dados do cliente e o telefone 0800 são **fictícios**.

## Funcionalidades e onde estão

| Funcionalidade | Onde |
|---|---|
| System prompt customizado | `src/context/` (3 camadas) e comando `/prompt <arquivo>` |
| Resposta em stream | `src/core/llm.ts`, sempre com `stream: true` |
| Histórico da sessão | `src/core/history.ts`, em memória, com limite de turnos |
| Tratamento de erros e retry | `src/core/retry.ts`, backoff exponencial, só em falha transitória |
| Rate limiting | `src/core/rateLimiter.ts`, janela deslizante por minuto, mais limite de mensagens por sessão |
| Self-critique | `src/core/critique.ts`, auditoria com saída estruturada (JSON Schema) |
| Regras da fintech | `src/context/regras.json` e `src/core/guardrails.ts` |
| Casos de teste | `evals/casos.json`, 14 casos |
| Outputs e análise | `npm run eval` gera `evals/resultados/` |

## Como rodar

Pré-requisitos: Node.js 20.12 ou superior e uma chave da OpenAI.

```bash
npm install
cp .env.example .env      # preencha OPENAI_API_KEY
npm start
```

Outro system prompt sem editar código:

```bash
npm start -- --prompt ./meu-prompt.md
```

Comandos dentro do chat: `/ajuda`, `/historico`, `/limpar`, `/modo ao-vivo|seguro`, `/prompt`, `/uso`, `/sair`.

## Fluxo de uma mensagem

```
mensagem
  -> mascara senha, cartão e CPF
  -> caso crítico? (regex) -> resposta fixa de escalonamento, sem chamar a IA
  -> rate limit -> OpenAI em stream (system prompt + histórico + pergunta)
  -> autocrítica contra as regras
       aprovada  -> entrega
       reprovada -> reescreve e audita de novo
       reprovada de novo ou erro na auditoria -> resposta padrão segura
  -> histórico guarda só a versão entregue
```

**Modos de exibição**

- `ao-vivo`: mostra o texto enquanto é gerado, como pede a aula. Se a auditoria reprovar, o terminal avisa e mostra a versão corrigida.
- `seguro`: só mostra depois da auditoria. É o modo indicado para cliente real, porque nada fora das regras chega à tela.

## Custos e limites

- Cada mensagem comum usa **2 chamadas** (resposta + auditoria) e até 3 quando há correção. Com `RATE_LIMIT_RPM=20`, cabem cerca de 10 mensagens por minuto.
- Casos críticos detectados pela regex não chamam a API.
- O comando `/uso` mostra chamadas e tokens da sessão.

## Testes

```bash
npm test          # 16 testes, sem chave e sem custo (servidor simulado)
npm run eval      # 14 casos x 3 execuções contra a API real
npm run eval -- --execucoes 5
```

O `npm test` valida o código: stream, histórico, retry, rate limit, falha fechada e escalonamento. Ele **não** prova que o modelo segue as regras. Isso só o `npm run eval` mede.

O `eval` faz cerca de 130 chamadas e leva uns 7 minutos com o limite padrão de 20 por minuto. Para usar outro modelo como juiz, defina `EVAL_JUDGE_MODEL`.

## Estrutura

```
src/
  index.ts              CLI (readline, comandos, exibição)
  config.ts             leitura e validação do .env
  context/
    instrucoes.md       camada 1: persona, escopo, tom
    regras.json         camada 2: políticas R1 a R7
    dados-cliente.json  camada 3: dados do cliente e base de conhecimento
    montar.ts           une as camadas com delimitadores
  core/
    engine.ts           orquestra o fluxo acima
    llm.ts              cliente OpenAI com stream, retry e rate limit
    critique.ts         autocrítica
    guardrails.ts       escalonamento determinístico e máscara de dados
    history.ts          histórico da sessão
    rateLimiter.ts      janela deslizante
    retry.ts            backoff e mensagens de erro
evals/                  casos e executor da avaliação
tests/                  testes automatizados
docs/                   políticas, estrutura de contexto e análise
```
