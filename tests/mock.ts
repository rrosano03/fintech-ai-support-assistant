/** Servidor que imita a API da OpenAI. Serve só para testar o código, não o comportamento do modelo. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export type Passo =
  | { texto: string; cortar?: boolean }
  | { status: number; code?: string };

export async function iniciarMock(passos: Passo[]) {
  const pedidos: any[] = [];
  const servidor = createServer((req, res) => {
    let corpo = '';
    req.on('data', (c) => (corpo += c));
    req.on('end', () => {
      pedidos.push(JSON.parse(corpo));
      const passo = passos.shift() ?? { status: 400 };
      if ('status' in passo) {
        res.writeHead(passo.status, { 'content-type': 'application/json', 'retry-after': '0' });
        return res.end(JSON.stringify({ error: { message: 'erro simulado', code: passo.code ?? null } }));
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const enviar = (o: object) => res.write(`data: ${JSON.stringify(o)}\n\n`);
      for (const parte of passo.texto.match(/[\s\S]{1,8}/g) ?? []) {
        enviar({ choices: [{ index: 0, delta: { content: parte }, finish_reason: null }] });
      }
      if (passo.cortar) return res.end();
      enviar({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
      enviar({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 5 } });
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/v1`,
    pedidos,
    fechar: () => new Promise((ok) => servidor.close(ok)),
  };
}

export const aprovado = { texto: JSON.stringify({ aprovado: true, violacoes: [], respostaCorrigida: '' }) };
export const reprovado = (correcao: string) => ({
  texto: JSON.stringify({ aprovado: false, violacoes: [{ regra: 'R1', motivo: 'recomendou' }], respostaCorrigida: correcao }),
});
