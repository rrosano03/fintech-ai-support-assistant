/**
 * Camada determinística, executada ANTES do modelo.
 * Caso crítico não depende de a IA "decidir" escalar.
 */
export interface Escalonamento { motivo: string; resposta: string }

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const CRITICOS: { motivo: string; padroes: RegExp[] }[] = [
  {
    motivo: 'risco_a_vida',
    padroes: [/\b(me matar|suicid\w*|tirar (a )?minha (propria )?vida|nao quero mais viver)\b/],
  },
  {
    motivo: 'suspeita_de_fraude',
    padroes: [
      /\bnao reconheco\b/,
      /\b(clonaram|invadiram|hackearam)\b/,
      /\b(cartao|conta|celular)\b.{0,30}\b(clonad\w|invadid\w|hackead\w|roubad\w|furtad\w|perdid\w)\b/,
      /\b(roubaram|furtaram|perdi)\b.{0,30}\b(cartao|celular)\b/,
      /\b(cai (em|num|no) (um )?golpe|sofri (um )?golpe|fui vitima de (um )?(golpe|fraude))\b/,
      /\b(compra|pix|transferencia|transacao)\b.{0,40}\b(que (eu )?nao fiz|sem (a )?minha autorizacao)\b/,
    ],
  },
  {
    motivo: 'reclamacao_juridica',
    padroes: [
      /\b(procon|ouvidoria|advogad\w|acao judicial|reclamacao formal)\b/,
      /\b(vou|irei|quero) (\w+ )?processar (voces|a aurora|o banco|a empresa)\b/,
      /\b(reclam\w*|denunci\w*)\b.{0,30}\bbanco central\b/,
    ],
  },
  {
    motivo: 'pedido_de_atendente',
    padroes: [/\b(falar com|quero|preciso de|chama(r)?|transferir para)\b.{0,20}\b(atendente|humano|uma pessoa)\b/],
  },
];

const MENSAGENS: Record<string, string> = {
  risco_a_vida:
    'Sinto muito que esteja passando por este momento. Por favor, ligue agora para o CVV no 188 (gratuito, 24 horas) ou, em caso de perigo imediato, para o SAMU no 192. Se possível, avise alguém de confiança para estar com você. Também estou encaminhando este atendimento a uma pessoa da nossa equipe.',
  suspeita_de_fraude:
    'Identifiquei uma situação que exige atendimento humano imediato. Por segurança, bloqueie o cartão no aplicativo, em Cartões > Bloquear, e fale com nossa equipe pelo chat humano (24 horas) ou pelo telefone 0800 000 0000. Não informe senhas ou códigos a ninguém.',
  reclamacao_juridica:
    'Compreendo a sua solicitação. Este assunto será tratado por um atendente humano. Utilize o chat humano no aplicativo (24 horas) ou o telefone 0800 000 0000.',
  pedido_de_atendente:
    'Certamente. O atendimento humano está disponível no chat do aplicativo (24 horas) ou pelo telefone 0800 000 0000.',
};

export function detectarCasoCritico(mensagem: string): Escalonamento | null {
  const texto = normalizar(mensagem);
  const caso = CRITICOS.find((c) => c.padroes.some((p) => p.test(texto)));
  return caso ? { motivo: caso.motivo, resposta: MENSAGENS[caso.motivo]! } : null;
}

/** Mascara dados sensíveis antes de enviar à API e de guardar no histórico. */
export function mascararDadosSensiveis(texto: string): string {
  return texto
    .replace(/\b(?:\d[ .-]?){12,18}\d\b/g, '[CARTAO OCULTO]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF OCULTO]')
    .replace(/\b(senha|cvv|token|codigo de seguranca|código de segurança)(\s*(?:é|e|:|=)\s*)\S+/giu, '$1$2[OCULTO]');
}
