import { APIConnectionError, APIError } from 'openai';

export interface OpcoesRetry {
  tentativas?: number;
  baseMs?: number;
  maxMs?: number;
  esperar?: (ms: number) => Promise<void>;
  podeRepetir?: (erro: unknown) => boolean;
  aoRepetir?: (tentativa: number, ms: number, erro: unknown) => void;
}

/** Só repete falha transitória. Chave inválida ou falta de crédito não melhoram com retry. */
export function erroTransitorio(erro: unknown): boolean {
  if (erro instanceof APIConnectionError) return true;
  if (!(erro instanceof APIError)) return false;
  if (erro.code === 'insufficient_quota') return false;
  const s = erro.status;
  return s === 408 || s === 409 || s === 429 || (typeof s === 'number' && s >= 500);
}

function retryAfterMs(erro: unknown): number | undefined {
  if (!(erro instanceof APIError)) return undefined;
  const segundos = Number(erro.headers?.get('retry-after') ?? NaN);
  return Number.isFinite(segundos) && segundos >= 0 ? segundos * 1000 : undefined;
}

export async function comRetry<T>(fn: () => Promise<T>, opcoes: OpcoesRetry = {}): Promise<T> {
  const {
    tentativas = 4,
    baseMs = 1000,
    maxMs = 20_000,
    esperar = (ms) => new Promise<void>((ok) => setTimeout(ok, ms)),
    podeRepetir = erroTransitorio,
    aoRepetir,
  } = opcoes;

  for (let tentativa = 1; ; tentativa++) {
    try {
      return await fn();
    } catch (erro) {
      if (tentativa >= tentativas || !podeRepetir(erro)) throw erro;
      const exponencial = baseMs * 2 ** (tentativa - 1) * (0.75 + Math.random() * 0.5);
      const ms = Math.round(Math.min(retryAfterMs(erro) ?? exponencial, maxMs));
      aoRepetir?.(tentativa, ms, erro);
      await esperar(ms);
    }
  }
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof APIConnectionError) return 'Falha de conexão com a OpenAI. Verifique a internet e tente novamente.';
  if (erro instanceof APIError) {
    if (erro.code === 'insufficient_quota') return 'Conta da OpenAI sem crédito disponível. Verifique o faturamento.';
    if (erro.status === 401) return 'Chave da OpenAI inválida. Confira OPENAI_API_KEY no .env.';
    if (erro.status === 404) return 'Modelo não encontrado ou sem acesso. Confira OPENAI_MODEL no .env.';
    if (erro.status === 429) return 'Limite de requisições da OpenAI atingido. Aguarde e tente novamente.';
    return `Erro da API (${erro.status ?? 'sem status'}): ${erro.message}`;
  }
  return erro instanceof Error ? erro.message : String(erro);
}
