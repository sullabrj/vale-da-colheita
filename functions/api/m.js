// Contador próprio do Vale da Colheita (sem cookie, sem dado pessoal).
// POST /api/m  {t:'ini'|'pulso'|'fim', j:<id aleatório do aparelho>, s:<id da sessão>, n:<nível>, seg:<segundos jogados>, c:<compartilhou nesta sessão>, o:<origem utm>, tela:'pc'|'cel', tut:0-4 passo do tutorial | 5 completou | 9 pulou}
// Grava em D1 (binding DB). Dia contado no fuso de Brasília, pelo relógio do servidor.
const ID = /^[a-z0-9]{8,32}$/;
const diaBR = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const int = (v, max) => { v = Math.floor(Number(v) || 0); return v < 0 ? 0 : v > max ? max : v };
export async function onRequestPost({ request, env }) {
  try {
    if (Number(request.headers.get('content-length') || 0) > 600) return new Response('grande', { status: 413 });
    const txt = await request.text(); if (txt.length > 600) return new Response('grande', { status: 413 });
    const b = JSON.parse(txt), agora = Date.now(), dia = diaBR(agora);
    if (!ID.test(b.j || '') || !ID.test(b.s || '')) return new Response('id', { status: 400 });
    const n = int(b.n, 150), seg = int(b.seg, 4 * 3600), c = int(b.c, 50);
    const tut = (b.tut === null || b.tut === undefined || b.tut === '') ? null : int(b.tut, 9);
    const o = String(b.o || '').replace(/[^\w.-]/g, '').slice(0, 40) || null, tela = b.tela === 'cel' ? 'cel' : 'pc';
    const db = env.DB;
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO jogadores (id, primeiro_dia, origem, criado) VALUES (?1, ?2, ?3, ?4)').bind(b.j, dia, o, agora),
      db.prepare('UPDATE jogadores SET origem = ?2 WHERE id = ?1 AND (origem IS NULL OR origem = \'\') AND ?2 IS NOT NULL').bind(b.j, o),
      db.prepare(`INSERT INTO sessoes (id, jogador, dia, inicio, segundos, nivel_ini, nivel_fim, compart, tela, atualizado, tutorial)
                  VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?8, ?4, ?9)
                  ON CONFLICT(id) DO UPDATE SET segundos = MAX(segundos, excluded.segundos), nivel_fim = MAX(nivel_fim, excluded.nivel_fim),
                  compart = MAX(compart, excluded.compart), atualizado = excluded.atualizado,
                  tutorial = CASE WHEN excluded.tutorial IS NULL THEN tutorial WHEN tutorial IS NULL THEN excluded.tutorial ELSE MAX(tutorial, excluded.tutorial) END`).bind(b.s, b.j, dia, agora, seg, n, c, tela, tut)
    ]);
    return new Response(null, { status: 204 });
  } catch (e) { return new Response('erro', { status: 400 }) }
}
export const onRequestGet = () => new Response('use POST', { status: 405 });
