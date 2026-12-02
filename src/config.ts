export type ModoResposta = 'ao-vivo' | 'seguro';

export interface Config {
  apiKey: string;
  modelo: string;
  reasoningEffort: string | undefined;
  modo: ModoResposta;
  rpm: number;
  maxMensagensSessao: number;
  maxTurnosHistorico: number;
  systemPromptFile: string | undefined;
}

function inteiroPositivo(nome: string, padrao: number): number {
  const bruto = process.env[nome]?.trim();
  if (!bruto) return padrao;
  const n = Number(bruto);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${nome} deve ser um inteiro positivo. Recebido: "${bruto}"`);
  }
  return n;
}

export function carregarEnv(): void {
  for (const arquivo of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(arquivo); // não sobrescreve variáveis já definidas
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro;
    }
  }
}

export function lerConfig(): Config {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY ausente. Copie .env.example para .env e preencha a chave.');
  }
  const modo = process.env.MODO_RESPOSTA?.trim() || 'ao-vivo';
  if (modo !== 'ao-vivo' && modo !== 'seguro') {
    throw new Error(`MODO_RESPOSTA deve ser "ao-vivo" ou "seguro". Recebido: "${modo}"`);
  }
  return {
    apiKey,
    modelo: process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna',
    reasoningEffort: (process.env.REASONING_EFFORT ?? 'low').trim() || undefined,
    modo,
    rpm: inteiroPositivo('RATE_LIMIT_RPM', 20),
    maxMensagensSessao: inteiroPositivo('MAX_MENSAGENS_SESSAO', 50),
    maxTurnosHistorico: inteiroPositivo('MAX_TURNOS_HISTORICO', 10),
    systemPromptFile: process.env.SYSTEM_PROMPT_FILE?.trim() || undefined,
  };
}
