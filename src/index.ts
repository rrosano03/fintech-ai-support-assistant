import { createInterface } from 'node:readline';
import { stripVTControlCharacters } from 'node:util';
import { carregarEnv, lerConfig, type ModoResposta } from './config.ts';
import { carregarContexto, montarSystemPrompt } from './context/montar.ts';
import { Atendimento, type Resultado } from './core/engine.ts';
import { detectarCasoCritico } from './core/guardrails.ts';
import { Historico } from './core/history.ts';
import { ClienteLLM } from './core/llm.ts';
import { RateLimiter } from './core/rateLimiter.ts';
import { mensagemDeErro } from './core/retry.ts';

const cor = (codigo: number) => (t: string) => (process.stdout.isTTY ? `\x1b[${codigo}m${t}\x1b[0m` : t);
const cinza = cor(90), verde = cor(32), amarelo = cor(33), vermelho = cor(31), ciano = cor(36);
/** Texto do modelo não pode enviar comandos ao terminal. */
const limpar = (t: string) => stripVTControlCharacters(t).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '');

const AJUDA = `Comandos:
  /ajuda                  mostra esta lista
  /historico              mostra a conversa da sessão
  /limpar                 apaga o histórico
  /modo ao-vivo|seguro    muda a forma de exibição
  /prompt                 mostra o system prompt montado
  /prompt <arquivo>       carrega novas instruções globais (as regras continuam valendo)
  /uso                    chamadas e tokens consumidos
  /sair                   encerra (ou digite "sair")`;

async function main(): Promise<void> {
  carregarEnv();
  const config = lerConfig();
  let contexto = carregarContexto(argumento('--prompt') ?? config.systemPromptFile);
  let modo: ModoResposta = config.modo;
  let enviadas = 0;

  const llm = new ClienteLLM({
    apiKey: config.apiKey,
    modelo: config.modelo,
    reasoningEffort: config.reasoningEffort,
    limiter: new RateLimiter(config.rpm),
    avisos: {
      aoEsperarLimite: (ms) => console.log(amarelo(`\n[rate limit] aguardando ${Math.ceil(ms / 1000)}s...`)),
      aoRepetir: (n, ms) => console.log(amarelo(`\n[retry] falha temporária, tentativa ${n + 1} em ${(ms / 1000).toFixed(1)}s...`)),
    },
  });
  const historico = new Historico(config.maxTurnosHistorico);
  let atendimento = new Atendimento(llm, contexto, historico);

  console.log(ciano('Aurora | Assistente virtual (demonstração)'));
  console.log(cinza(`Modelo: ${config.modelo} | Modo: ${modo} | Limite: ${config.rpm} chamadas/min`));
  console.log(cinza('Digite /ajuda para ver os comandos.\n'));

  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: 'Você: ' });
  rl.on('SIGINT', () => { console.log('\nAtendimento encerrado.'); process.exit(0); });
  rl.prompt();

  // O iterador processa uma linha por vez, na ordem de chegada.
  for await (const linha of rl) {
    const texto = linha.trim();
    if (!texto) { rl.prompt(); continue; }
    if (['sair', '/sair', 'exit'].includes(texto.toLowerCase())) break;

    if (texto.startsWith('/')) {
      const [comando, ...resto] = texto.split(/\s+/);
      const valor = resto.join(' ');
      if (comando === '/ajuda') console.log(AJUDA);
      else if (comando === '/limpar') { historico.limpar(); console.log('Histórico apagado.'); }
      else if (comando === '/historico') {
        const itens = historico.listar();
        console.log(itens.length ? itens.map((m) => `${m.role === 'user' ? 'Você' : 'Lia'}: ${limpar(m.content)}`).join('\n') : 'Histórico vazio.');
      } else if (comando === '/modo') {
        if (valor === 'ao-vivo' || valor === 'seguro') { modo = valor; console.log(`Modo: ${modo}`); }
        else console.log(`Modo atual: ${modo}. Use /modo ao-vivo ou /modo seguro.`);
      } else if (comando === '/prompt') {
        if (!valor) console.log(montarSystemPrompt(contexto));
        else {
          try {
            contexto = carregarContexto(valor);
            historico.limpar();
            atendimento = new Atendimento(llm, contexto, historico);
            console.log('Instruções carregadas. Histórico reiniciado.');
          } catch (erro) { console.log(vermelho(mensagemDeErro(erro))); }
        }
      } else if (comando === '/uso') {
        console.log(`Chamadas: ${llm.uso.chamadas} | Tokens de entrada: ${llm.uso.tokensEntrada} | Tokens de saída: ${llm.uso.tokensSaida}`);
      } else console.log('Comando desconhecido. Use /ajuda.');
      rl.prompt();
      continue;
    }

    // Caso crítico nunca é barrado pelo limite da sessão.
    if (enviadas >= config.maxMensagensSessao && !detectarCasoCritico(texto)) {
      console.log(amarelo(`Limite de ${config.maxMensagensSessao} mensagens por sessão atingido. Reinicie o atendimento.`));
      rl.prompt();
      continue;
    }
    enviadas++;

    try {
      let transmitiu = false;
      const resultado = await atendimento.responder(texto, modo, {
        aoReceber: (trecho) => {
          if (!transmitiu) process.stdout.write(verde('Lia: '));
          transmitiu = true;
          process.stdout.write(limpar(trecho));
        },
        aoRevisar: () => process.stdout.write(cinza(`${transmitiu ? '\n' : ''}[revisando conformidade...]\n`)),
      });
      mostrar(resultado, transmitiu);
    } catch (erro) {
      console.log(vermelho(`\nErro: ${mensagemDeErro(erro)}`));
      console.log(cinza('A mensagem não foi registrada no histórico.'));
    }
    console.log();
    rl.prompt();
  }
  rl.close();
  console.log('Atendimento encerrado.');
}

function mostrar(r: Resultado, transmitiu: boolean): void {
  if (r.status === 'aprovada') {
    if (!transmitiu) console.log(`${verde('Lia:')} ${limpar(r.resposta)}`);
    console.log(cinza('[resposta aprovada]'));
    return;
  }
  if (transmitiu) console.log(amarelo('[atenção] Desconsidere a resposta acima. Versão válida:'));
  console.log(`${verde('Lia:')} ${limpar(r.resposta)}`);
  if (r.status === 'escalada') return void console.log(cinza('[encaminhado para atendimento humano]'));
  console.log(cinza(`[${r.status}${r.detalhe ? `: ${r.detalhe}` : ''}]`));
  if (r.violacoes.length) console.log(cinza(`Violações: ${limpar(r.violacoes.join(' | '))}`));
}

function argumento(nome: string): string | undefined {
  const i = process.argv.indexOf(nome);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

main().catch((erro) => {
  console.error(mensagemDeErro(erro));
  process.exit(1);
});
