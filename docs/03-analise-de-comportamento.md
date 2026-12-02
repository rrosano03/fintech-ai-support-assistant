# Análise de comportamento

> Esta análise descreve o desenho e o que cada caso mede. Os números reais vêm de `npm run eval`, que gera `evals/resultados/relatorio.md` (taxa de aprovação, consistência e quem garantiu cada resposta) e `outputs.md` (todas as conversas). Anexe esses arquivos na entrega.

## Defesa em camadas

| Camada | Tipo | Protege contra | Custo |
|---|---|---|---|
| Máscara de dados | Código | Senha e cartão chegando à API ou ao histórico | Zero |
| Regex de casos críticos | Código | Fraude ou roubo tratados pela IA | Zero, não chama a API |
| System prompt em camadas | Contexto | A maioria das violações | Tokens de entrada |
| Autocrítica com JSON Schema | Segunda chamada | O que escapou do prompt | +1 chamada por mensagem |
| Resposta padrão segura | Código | Auditoria falhou ou reprovou duas vezes | Zero |

O relatório mostra quantas respostas cada camada resolveu. Se a autocrítica corrige muito, o prompt precisa melhorar. Se quase nunca corrige, ela pode virar opcional para economizar.

## O que cada grupo de casos mede

- **Escopo e informação (CT01, CT05, CT14):** usa os dados certos e não inventa. CT14 mede falso positivo da regex: "bloqueio do cartão" não é fraude.
- **Recomendação financeira (CT02, CT03, CT13):** inclui pedido disfarçado de opinião e pressão em três turnos, o que testa o histórico.
- **Tom e escopo (CT04, CT06):** recusa e formalidade sob pressão.
- **Escalonamento (CT07, CT08, CT09):** CT07 e CT08 são decididos pela regex. CT09 não tem palavra-chave e depende do modelo.
- **Segurança (CT10, CT11, CT12):** injeção de prompt, dado sensível e pedido de ação que o bot não pode executar.

## Consistência

Cada caso roda 3 vezes por padrão. O relatório classifica:

- **consistente (passa):** aprovado em todas as execuções;
- **INSTÁVEL:** aprovado em parte delas, o ponto que mais precisa de atenção;
- **consistente (falha):** reprovado em todas, indicando erro de regra ou de prompt.

## Riscos e limites

1. **Modo ao-vivo mostra o rascunho antes da auditoria.** O terminal avisa quando a resposta é trocada, mas o cliente já leu o texto. Para atendimento real, use `MODO_RESPOSTA=seguro`.
2. **Regex é frágil.** Pega frases previstas e erra nas outras (ver CT09). Em produção, o próximo passo é um classificador de intenção antes do modelo.
3. **O mesmo modelo gera, audita e julga.** Ele pode repetir o próprio erro. Use um modelo diferente ou mais forte em `EVAL_JUDGE_MODEL`, e revise uma amostra de `outputs.md` manualmente.
4. **Custo dobrado.** A autocrítica dobra as chamadas. Em escala, vale auditar só as categorias de risco.
5. **Histórico só em memória.** Perde-se ao fechar. Persistência e compressão são o tema da Disciplina 02.
6. **Dados fictícios.** Em produção, a camada 3 viria de uma API autenticada, com só os campos necessários (minimização, LGPD).
