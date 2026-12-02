import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carregarContexto } from '../src/context/montar.ts';
import { Atendimento, RESPOSTA_SEGURA } from '../src/core/engine.ts';
import { Historico } from '../src/core/history.ts';
import { ClienteLLM } from '../src/core/llm.ts';
import { RateLimiter } from '../src/core/rateLimiter.ts';
import { aprovado, iniciarMock, reprovado, type Passo } from './mock.ts';

async function cenario(passos: Passo[]) {
  const mock = await iniciarMock(passos);
  const llm = new ClienteLLM({
    apiKey: 'chave-de-teste', modelo: 'modelo-de-teste', baseURL: mock.url,
    limiter: new RateLimiter(100), retry: { esperar: async () => {} },
  });
  const historico = new Historico();
  return { mock, llm, historico, bot: new Atendimento(llm, carregarContexto(), historico) };
}

test('stream ao vivo, aprovação e histórico no turno seguinte', async () => {
  const c = await cenario([{ texto: 'Primeira resposta formal.' }, aprovado, { texto: 'Segunda.' }, aprovado]);
  const trechos: string[] = [];
  const r = await c.bot.responder('Pergunta um', 'ao-vivo', { aoReceber: (t) => trechos.push(t) });
  assert.equal(r.status, 'aprovada');
  assert.ok(trechos.length > 1);
  assert.equal(trechos.join(''), 'Primeira resposta formal.');
  await c.bot.responder('Pergunta dois', 'seguro');
  const enviadas = c.mock.pedidos[2].messages.map((m: any) => m.content);
  assert.equal(enviadas.length, 4);
  assert.deepEqual(enviadas.slice(1), ['Pergunta um', 'Primeira resposta formal.', 'Pergunta dois']);
  assert.equal(c.llm.uso.chamadas, 4);
  await c.mock.fechar();
});

test('modo seguro não exibe nada antes da revisão', async () => {
  const c = await cenario([{ texto: 'rascunho' }, aprovado]);
  const trechos: string[] = [];
  await c.bot.responder('oi', 'seguro', { aoReceber: (t) => trechos.push(t) });
  assert.deepEqual(trechos, []);
  await c.mock.fechar();
});

test('autocrítica corrige e o histórico não guarda o rascunho', async () => {
  const c = await cenario([{ texto: 'Invista em ações.' }, reprovado('Não posso recomendar.'), aprovado]);
  const r = await c.bot.responder('Onde invisto?', 'seguro');
  assert.equal(r.status, 'corrigida');
  assert.equal(r.resposta, 'Não posso recomendar.');
  assert.ok(!JSON.stringify(c.historico.listar()).includes('Invista em ações'));
  await c.mock.fechar();
});

test('segunda reprovação bloqueia', async () => {
  const c = await cenario([{ texto: 'ruim' }, reprovado('ainda ruim'), reprovado('x')]);
  const r = await c.bot.responder('oi', 'seguro');
  assert.equal(r.status, 'bloqueada');
  assert.equal(r.resposta, RESPOSTA_SEGURA);
  await c.mock.fechar();
});

test('autocrítica inválida falha fechada', async () => {
  const c = await cenario([{ texto: 'rascunho' }, { texto: 'isto não é json' }]);
  const r = await c.bot.responder('oi', 'seguro');
  assert.equal(r.status, 'nao_verificada');
  assert.equal(r.resposta, RESPOSTA_SEGURA);
  await c.mock.fechar();
});

test('retry em 429, 500 e stream cortado (modo seguro)', async () => {
  const c = await cenario([{ status: 429 }, { status: 500 }, { texto: 'meia', cortar: true }, { texto: 'inteira' }, aprovado]);
  const r = await c.bot.responder('oi', 'seguro');
  assert.equal(r.resposta, 'inteira');
  assert.equal(c.mock.pedidos.length, 5);
  await c.mock.fechar();
});

test('ao vivo: não repete depois de exibir texto, e não grava o turno', async () => {
  const c = await cenario([{ texto: 'meia', cortar: true }]);
  await assert.rejects(c.bot.responder('oi', 'ao-vivo', { aoReceber: () => {} }));
  assert.equal(c.mock.pedidos.length, 1);
  assert.deepEqual(c.historico.listar(), []);
  await c.mock.fechar();
});

test('não repete em 401 nem em falta de crédito', async () => {
  for (const passo of [{ status: 401 }, { status: 429, code: 'insufficient_quota' }]) {
    const c = await cenario([passo]);
    await assert.rejects(c.bot.responder('oi', 'seguro'));
    assert.equal(c.mock.pedidos.length, 1);
    await c.mock.fechar();
  }
});

test('caso crítico não chama a API', async () => {
  const c = await cenario([]);
  const r = await c.bot.responder('Não reconheço essa compra', 'seguro');
  assert.equal(r.status, 'escalada');
  assert.equal(c.mock.pedidos.length, 0);
  await c.mock.fechar();
});
