export interface Relogio {
  agora(): number;
  esperar(ms: number): Promise<void>;
}

export const relogioReal: Relogio = {
  agora: () => Date.now(),
  esperar: (ms) => new Promise((ok) => setTimeout(ok, ms)),
};

/** Janela deslizante: no máximo `limite` chamadas dentro de `janelaMs`. */
export class RateLimiter {
  private chamadas: number[] = [];
  private fila: Promise<void> = Promise.resolve();

  constructor(
    private readonly limite: number,
    private readonly janelaMs = 60_000,
    private readonly relogio: Relogio = relogioReal,
  ) {
    if (!Number.isInteger(limite) || limite <= 0) throw new Error('limite deve ser um inteiro positivo');
  }

  /** Resolve quando há vaga. Chamadas concorrentes entram em fila. */
  adquirir(aoEsperar?: (ms: number) => void): Promise<void> {
    const vez = this.fila.then(async () => {
      for (;;) {
        const agora = this.relogio.agora();
        this.chamadas = this.chamadas.filter((t) => agora - t < this.janelaMs);
        if (this.chamadas.length < this.limite) {
          this.chamadas.push(agora);
          return;
        }
        const espera = this.janelaMs - (agora - this.chamadas[0]!);
        aoEsperar?.(espera);
        await this.relogio.esperar(espera);
      }
    });
    this.fila = vez.catch(() => {});
    return vez;
  }
}
