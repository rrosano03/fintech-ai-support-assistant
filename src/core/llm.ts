import OpenAI, { APIConnectionError, APIError } from 'openai';
import type { RateLimiter } from './rateLimiter.ts';
import { comRetry, erroTransitorio, type OpcoesRetry } from './retry.ts';

type Msg = OpenAI.Chat.Completions.ChatCompletionMessageParam;
type Formato = OpenAI.Chat.Completions.ChatCompletionCreateParams['response_format'];

export interface Avisos {
  aoEsperarLimite?: (ms: number) => void;
  aoRepetir?: (tentativa: number, ms: number) => void;
}

export interface OpcoesChamada {
  aoReceber?: (trecho: string) => void;
  formato?: Formato;
}

export class ClienteLLM {
  private readonly openai: OpenAI;
  /** Consumo acumulado da sessão. */
  readonly uso = { chamadas: 0, tokensEntrada: 0, tokensSaida: 0 };

  constructor(
    private readonly opcoes: {
      apiKey: string;
      modelo: string;
      reasoningEffort?: string | undefined;
      limiter: RateLimiter;
      baseURL?: string;
      retry?: OpcoesRetry;
      avisos?: Avisos;
    },
  ) {
    // maxRetries: 0 para não somar o retry interno do SDK com o nosso.
    this.openai = new OpenAI({ apiKey: opcoes.apiKey, baseURL: opcoes.baseURL, maxRetries: 0, timeout: 60_000 });
  }

  /** Sempre usa stream. Retorna o texto completo. */
  async gerar(mensagens: Msg[], { aoReceber, formato }: OpcoesChamada = {}): Promise<string> {
    let jaExibiu = false;
    const { limiter, modelo, reasoningEffort, retry, avisos } = this.opcoes;

    return comRetry(
      async () => {
        // Dentro do retry: cada nova tentativa também consome vaga no rate limit.
        await limiter.adquirir(avisos?.aoEsperarLimite);
        this.uso.chamadas++;
        const stream = await this.openai.chat.completions.create({
          model: modelo,
          messages: mensagens,
          stream: true,
          stream_options: { include_usage: true },
          max_completion_tokens: 2000,
          ...(reasoningEffort
            ? { reasoning_effort: reasoningEffort as OpenAI.Chat.Completions.ChatCompletionCreateParams['reasoning_effort'] }
            : {}),
          ...(formato ? { response_format: formato } : {}),
        });

        let texto = '';
        let fim: string | null = null;
        for await (const parte of comoFalhaDeConexao(stream)) {
          if (parte.usage) {
            this.uso.tokensEntrada += parte.usage.prompt_tokens;
            this.uso.tokensSaida += parte.usage.completion_tokens;
          }
          const escolha = parte.choices[0];
          if (!escolha) continue;
          fim = escolha.finish_reason ?? fim;
          const trecho = escolha.delta.content;
          if (!trecho) continue;
          texto += trecho;
          if (aoReceber) {
            jaExibiu = true;
            aoReceber(trecho);
          }
        }
        // Sem finish_reason: o stream foi cortado, o que é uma falha transitória.
        if (fim === null) throw new APIConnectionError({ message: 'Stream interrompido antes do fim.' });
        if (fim !== 'stop') throw new Error(`Resposta incompleta (finish_reason: ${fim}).`);
        if (!texto.trim()) throw new Error('O modelo retornou uma resposta vazia.');
        return texto;
      },
      {
        ...retry,
        // Se parte do texto já apareceu na tela, repetir duplicaria a resposta.
        podeRepetir: (erro) => !jaExibiu && erroTransitorio(erro),
        aoRepetir: (tentativa, ms) => avisos?.aoRepetir?.(tentativa, ms),
      },
    );
  }
}

/** Queda de rede no meio do stream chega como erro genérico; aqui vira erro de conexão. */
async function* comoFalhaDeConexao<T>(stream: AsyncIterable<T>): AsyncGenerator<T> {
  try {
    yield* stream;
  } catch (erro) {
    if (erro instanceof APIError) throw erro;
    throw new APIConnectionError({ message: 'Conexão perdida durante o stream.', cause: erro as Error });
  }
}
