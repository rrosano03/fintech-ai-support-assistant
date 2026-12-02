import { montarSystemPrompt, type Contexto } from '../context/montar.ts';
import type { ModoResposta } from '../config.ts';
import { criticar } from './critique.ts';
import { detectarCasoCritico, mascararDadosSensiveis } from './guardrails.ts';
import type { Historico } from './history.ts';
import type { ClienteLLM } from './llm.ts';
import { mensagemDeErro } from './retry.ts';

export type Status =
  | 'aprovada'        // passou na autocrítica
  | 'corrigida'       // reprovada, reescrita e aprovada na segunda checagem
  | 'bloqueada'       // reescrita também reprovada: resposta padrão segura
  | 'nao_verificada'  // autocrítica falhou: resposta padrão segura
  | 'escalada';       // caso crítico, tratado sem chamar o modelo

export interface Resultado {
  status: Status;
  resposta: string;
  rascunho?: string;
  violacoes: string[];
  detalhe?: string;
}

export const RESPOSTA_SEGURA =
  'Não foi possível responder a esta solicitação com segurança. Por favor, fale com um atendente pelo chat humano no aplicativo (24 horas) ou pelo telefone 0800 000 0000.';

export interface Eventos {
  aoReceber?: (trecho: string) => void; // usado só no modo ao-vivo
  aoRevisar?: () => void;
}

export class Atendimento {
  constructor(
    private readonly llm: ClienteLLM,
    private readonly contexto: Contexto,
    readonly historico: Historico,
  ) {}

  async responder(entrada: string, modo: ModoResposta, eventos: Eventos = {}): Promise<Resultado> {
    const pergunta = mascararDadosSensiveis(entrada.trim());

    const critico = detectarCasoCritico(pergunta);
    if (critico) {
      this.historico.adicionarTurno(pergunta, critico.resposta);
      return { status: 'escalada', resposta: critico.resposta, violacoes: [], detalhe: critico.motivo };
    }

    const anteriores = this.historico.listar();
    // Erro aqui sobe para quem chamou e o turno não entra no histórico.
    const rascunho = await this.llm.gerar(
      [{ role: 'system', content: montarSystemPrompt(this.contexto) }, ...anteriores, { role: 'user', content: pergunta }],
      { aoReceber: modo === 'ao-vivo' ? eventos.aoReceber : undefined },
    );

    eventos.aoRevisar?.();
    const resultado = await this.revisar(anteriores, pergunta, rascunho);
    // O histórico guarda a versão válida, nunca o rascunho reprovado.
    this.historico.adicionarTurno(pergunta, resultado.resposta);
    return resultado;
  }

  private async revisar(anteriores: ReturnType<Historico['listar']>, pergunta: string, rascunho: string): Promise<Resultado> {
    const violacoes: string[] = [];
    try {
      const primeira = await criticar(this.llm, this.contexto, anteriores, pergunta, rascunho);
      if (primeira.aprovado) return { status: 'aprovada', resposta: rascunho, rascunho, violacoes };

      violacoes.push(...primeira.violacoes.map((v) => `${v.regra}: ${v.motivo}`));
      const correcao = primeira.respostaCorrigida.trim();
      if (correcao) {
        const segunda = await criticar(this.llm, this.contexto, anteriores, pergunta, correcao);
        if (segunda.aprovado) return { status: 'corrigida', resposta: correcao, rascunho, violacoes };
        violacoes.push(...segunda.violacoes.map((v) => `${v.regra}: ${v.motivo}`));
      }
      return { status: 'bloqueada', resposta: RESPOSTA_SEGURA, rascunho, violacoes };
    } catch (erro) {
      // Falha fechada: sem verificação, a resposta não é considerada válida.
      return { status: 'nao_verificada', resposta: RESPOSTA_SEGURA, rascunho, violacoes, detalhe: mensagemDeErro(erro) };
    }
  }
}
