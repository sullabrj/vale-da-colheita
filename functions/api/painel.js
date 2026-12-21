// GET /api/painel  -> números agregados por dia (sem nenhum dado de jogador). Lido pelo painel.
const diaBR = ms => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
export async function onRequestGet({ env }) {
  const db = env.DB, ate = diaBR(Date.now()), desde = diaBR(Date.now() - 29 * 864e5);
  const q = (sql, ...p) => db.prepare(sql).bind(...p).all().then(r => r.results);
  const [porDia, novos, d1, d7, niveis, origens, tutorial] = await Promise.all([
    q(`SELECT dia, COUNT(*) sessoes, COUNT(DISTINCT jogador) jogadores, ROUND(AVG(segundos)/60.0, 1) min_medio,
         ROUND(SUM(segundos)/60.0) min_total, SUM(CASE WHEN compart>0 THEN 1 ELSE 0 END) sessoes_compart,
         COUNT(DISTINCT CASE WHEN compart>0 THEN jogador END) jogadores_compart, MAX(nivel_fim) nivel_max, ROUND(AVG(nivel_fim),1) nivel_medio
       FROM sessoes WHERE dia >= ?1 GROUP BY dia ORDER BY dia DESC`, desde),
    q(`SELECT primeiro_dia dia, COUNT(*) novos FROM jogadores WHERE primeiro_dia >= ?1 GROUP BY primeiro_dia`, desde),
    q(`SELECT j.primeiro_dia dia, COUNT(DISTINCT s.jogador) voltaram FROM jogadores j JOIN sessoes s ON s.jogador=j.id
         AND s.dia = date(j.primeiro_dia, '+1 day') WHERE j.primeiro_dia >= ?1 GROUP BY j.primeiro_dia`, desde),
    q(`SELECT j.primeiro_dia dia, COUNT(DISTINCT s.jogador) voltaram FROM jogadores j JOIN sessoes s ON s.jogador=j.id
         AND s.dia = date(j.primeiro_dia, '+7 day') WHERE j.primeiro_dia >= ?1 GROUP BY j.primeiro_dia`, desde),
    q(`SELECT nivel, COUNT(*) jogadores FROM (SELECT jogador, MAX(nivel_fim) nivel FROM sessoes WHERE dia >= ?1 GROUP BY jogador) GROUP BY nivel ORDER BY nivel`, desde),
    q(`SELECT COALESCE(origem,'(direto)') origem, COUNT(*) jogadores FROM jogadores WHERE primeiro_dia >= ?1 GROUP BY origem ORDER BY 2 DESC LIMIT 10`, desde),
    /* Etapa 12: até onde foi o tutorial, por tela (0-4 passo, 5 completou, 9 pulou; sem dado = sessão antiga) */
    q(`SELECT COALESCE(tela,'pc') tela, tutorial, COUNT(*) sessoes FROM sessoes WHERE dia >= ?1 AND tutorial IS NOT NULL GROUP BY 1, 2 ORDER BY 1, 2`, desde)
  ]);
  const ix = (a, k) => Object.fromEntries(a.map(r => [r.dia, r[k]]));
  const N = ix(novos, 'novos'), V1 = ix(d1, 'voltaram'), V7 = ix(d7, 'voltaram');
  const dias = porDia.map(r => ({ ...r, novos: N[r.dia] || 0, d1_voltaram: V1[r.dia] || 0, d7_voltaram: V7[r.dia] || 0 }));
  for (const d in N) if (!dias.find(r => r.dia === d)) dias.push({ dia: d, novos: N[d], d1_voltaram: V1[d] || 0, d7_voltaram: V7[d] || 0 });
  dias.sort((a, b) => a.dia < b.dia ? 1 : -1);
  return new Response(JSON.stringify({ gerado: new Date().toISOString(), hoje: ate, dias, niveis, origens, tutorial }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' } });
}
