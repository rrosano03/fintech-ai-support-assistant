export interface Mensagem { role: 'user' | 'assistant'; content: string }

/** Histórico em memória, válido apenas durante a sessão. */
export class Historico {
  private mensagens: Mensagem[] = [];

  constructor(private readonly maxTurnos = 10) {}

  adicionarTurno(usuario: string, assistente: string): void {
    this.mensagens.push({ role: 'user', content: usuario }, { role: 'assistant', content: assistente });
    // Remove sempre o par inteiro, para nunca sobrar resposta sem pergunta.
    while (this.mensagens.length > this.maxTurnos * 2) this.mensagens.splice(0, 2);
  }

  listar(): Mensagem[] { return this.mensagens.map((m) => ({ ...m })); }
  limpar(): void { this.mensagens = []; }
}
