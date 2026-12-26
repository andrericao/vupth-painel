#!/usr/bin/env node
/**
 * DEC-462: roda os grupos de testes do Painel no Selenium e grava prints e relatorio.txt em .selenium/<rodada>/.
 *   bash tools/selenium.sh            todos os grupos
 *   bash tools/selenium.sh navegacao  só os grupos pedidos
 * Cada item do 🧪 Teste é um caso dentro de um grupo; o relatório diz ADM-apelido · passou | falhou, com os prints.
 */
/* global __dirname */
const fs = require("fs");
const path = require("path");
const { abrirNavegador, criarContexto, entrar, lerEnvDoPainel, pastaDaRodada } = require("./base");

const GRUPOS = fs
  .readdirSync(path.join(__dirname, "grupos"))
  .filter((f) => f.endsWith(".js"))
  .sort()
  .map((f) => require(path.join(__dirname, "grupos", f)));

async function rodarGrupo(grupo, pasta, env) {
  const driver = await abrirNavegador(grupo.janela);
  const ctx = criarContexto(driver, path.join(pasta, grupo.nome));
  fs.mkdirSync(ctx.pasta, { recursive: true });
  const resultados = [];
  try {
    if (grupo.entrar !== false) await entrar(ctx, env);
    for (const caso of grupo.casos) {
      const prints = [];
      const antes = ctx.print;
      ctx.print = async (nome) => {
        const a = await antes(`${caso.item}-${nome}`);
        prints.push(a);
        return a;
      };
      ctx.linhas.length = 0;
      try {
        await caso.rodar(ctx);
        resultados.push({ item: caso.item, ok: true, prints, notas: [...ctx.linhas] });
      } catch (e) {
        try {
          await ctx.print("falha");
        } catch {
          /* o print da falha é só ajuda */
        }
        resultados.push({ item: caso.item, ok: false, erro: e.message.split("\n")[0], prints, notas: [...ctx.linhas] });
      } finally {
        ctx.print = antes;
      }
    }
  } catch (e) {
    resultados.push({ item: `${grupo.nome} (entrada)`, ok: false, erro: e.message.split("\n")[0], prints: [] });
  } finally {
    await driver.quit();
  }
  return resultados;
}

async function main() {
  const pedidos = process.argv.slice(2);
  const grupos = pedidos.length ? GRUPOS.filter((g) => pedidos.includes(g.nome)) : GRUPOS;
  if (!grupos.length) throw new Error(`grupo desconhecido; há: ${GRUPOS.map((g) => g.nome).join(", ")}`);
  const env = lerEnvDoPainel();
  const pasta = pastaDaRodada();
  const linhas = [];
  let falhas = 0;
  for (const g of grupos) {
    for (const r of await rodarGrupo(g, pasta, env)) {
      if (!r.ok) falhas += 1;
      const prints = r.prints.length ? ` (${g.nome}/${r.prints.join(", ")})` : "";
      linhas.push(`ADM ${r.item} · ${r.ok ? "passou" : `FALHOU: ${r.erro}`}${prints}`);
      for (const n of r.notas ?? []) linhas.push(`    · ${n}`);
    }
  }
  const relatorio = `Selenium do Painel · ${new Date().toISOString()}\n${linhas.join("\n")}\n${falhas ? `${falhas} falha(s)` : "tudo verde"}\n`;
  fs.writeFileSync(path.join(pasta, "relatorio.txt"), relatorio);
  console.log(relatorio);
  console.log(`Prints e relatório: ${pasta}`);
  process.exit(falhas ? 1 : 0);
}

main().catch((e) => {
  console.error(`Falhou: ${e.message}`);
  process.exit(1);
});
