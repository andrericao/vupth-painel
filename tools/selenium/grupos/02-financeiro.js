/**
 * Grupo financeiro (DEC-462), perfil FINANCE, SÓ LEITURA: nada de marcar pago, estornar, confirmar ou ligar o Asaas,
 * que mexem no dinheiro do staging que as outras equipes usam. O que pede essas ações fica anotado no relatório.
 * Itens do 🧪 Teste: aba-totais-e-contas, aba-asaas, recursos-sem-as-duas-chaves, confirmar-pagamento-de-multa,
 * pagamentos-contestados, multas-contestadas, a-pagar-da-semana, a-pagar-e-pagos, quem-realmente-cortou,
 * teto-de-busca-12-meses.
 */
const assert = require("assert");
const { By } = require("selenium-webdriver");

const AVISO_TAXAS = "Taxas não cobradas";

async function abrir(ctx, rota) {
  await ctx.irPara(rota);
  await ctx.ver("menu-lateral");
  await ctx.esperarCarregar(60000);
}

async function idsQueComecamCom(ctx, prefixo) {
  const els = await ctx.driver.findElements(By.css(`[data-testid^="${prefixo}"]`));
  const ids = [];
  for (const el of els) ids.push(await el.getAttribute("data-testid"));
  return ids;
}

async function textoDaPagina(ctx) {
  return ctx.driver.findElement(By.css("body")).getText();
}

/** A lista mostra linhas ou o "vazio" da tela: nunca as duas coisas, nunca nenhuma. */
async function listaOuVazio(ctx, prefixo, vazio = "vazio") {
  const linhas = await idsQueComecamCom(ctx, prefixo);
  const temVazio = (await ctx.driver.findElements(By.css(`[data-testid="${vazio}"]`))).length > 0;
  assert.ok(linhas.length > 0 !== temVazio, `${prefixo}: ${linhas.length} linhas e vazio=${temVazio}`);
  return linhas;
}

module.exports = {
  nome: "financeiro",
  janela: { largura: 1366, altura: 900 },
  casos: [
    {
      item: "aba-totais-e-contas",
      async rodar(ctx) {
        await abrir(ctx, "contas");
        const abas = await idsQueComecamCom(ctx, "aba-");
        assert.ok(abas.includes("aba-all"), "sem a aba Totais");
        assert.ok(abas.length >= 3, `esperava Totais, Asaas e PJ; vieram ${abas.join(", ")}`);
        for (const aba of abas) {
          await ctx.apertar(aba);
          await ctx.esperarCarregar(60000);
          await ctx.print(aba);
        }
        ctx.anotar(`abas: ${abas.join(", ")}`);
      },
    },
    {
      item: "aba-asaas",
      async rodar(ctx) {
        await abrir(ctx, "asaas");
        const conexao = await ctx.textoDe("conexao");
        assert.match(conexao, /Conectado|Desconectado/);
        assert.match(conexao, /Sandbox|Real/);
        const cobrancas = await listaOuVazio(ctx, "cobranca-");
        const diferencas = await idsQueComecamCom(ctx, "diferenca-");
        await ctx.print("asaas");
        ctx.anotar(`conexão: ${conexao.replace(/\s+/g, " ")}; ${cobrancas.length} cobranças, ${diferencas.length} com diferença`);
      },
    },
    {
      item: "recursos-sem-as-duas-chaves",
      async rodar(ctx) {
        await abrir(ctx, "asaas");
        const ligado = /(^|\s)Conectado/.test(await ctx.textoDe("conexao"));
        for (const rota of ["saldo", "dividas"]) {
          await abrir(ctx, rota);
          const avisa = (await textoDaPagina(ctx)).includes(AVISO_TAXAS);
          assert.strictEqual(avisa, !ligado, `${rota}: aviso=${avisa} com o Asaas ${ligado ? "ligado" : "desligado"}`);
          await ctx.print(`${rota}-asaas-${ligado ? "ligado" : "desligado"}`);
        }
        ctx.anotar(`Asaas ${ligado ? "ligado" : "desligado"} no staging: só esse lado conferido (ligar mexe no staging de todos)`);
      },
    },
    {
      item: "confirmar-pagamento-de-multa",
      async rodar(ctx) {
        await abrir(ctx, "multas-a-confirmar");
        const linhas = await listaOuVazio(ctx, "pagamento-");
        await ctx.print("lista");
        ctx.anotar(`${linhas.length} a confirmar; “confirmar” não apertado (mexe no staging)`);
      },
    },
    {
      item: "pagamentos-contestados",
      async rodar(ctx) {
        await abrir(ctx, "pagamentos-contestados");
        const linhas = await listaOuVazio(ctx, "contestado-");
        await ctx.digitar("loja", "zzz-loja-que-nao-existe");
        await ctx.esperarCarregar(60000);
        if (linhas.length) assert.strictEqual((await idsQueComecamCom(ctx, "contestado-")).length, 0, "o filtro por loja não filtrou");
        await ctx.print("filtro-loja");
        ctx.anotar(`${linhas.length} contestados`);
      },
    },
    {
      item: "multas-contestadas",
      async rodar(ctx) {
        await abrir(ctx, "multas-contestadas");
        const linhas = await listaOuVazio(ctx, "multa-");
        for (const l of linhas.slice(0, 1)) {
          const id = l.slice("multa-".length);
          await ctx.ver(`manter-${id}`);
          await ctx.ver(`anular-${id}`);
        }
        await ctx.print("lista");
        ctx.anotar(`${linhas.length} contestadas; manter/anular à vista, não apertados`);
      },
    },
    {
      item: "a-pagar-da-semana",
      async rodar(ctx) {
        await abrir(ctx, "a-pagar");
        const pessoas = await listaOuVazio(ctx, "pessoa-", "vazio-a-pagar");
        await ctx.print("a-pagar");
        ctx.anotar(`${pessoas.length} pessoas na semana fechada; a rota pede closed_week=true (teste do jest)`);
      },
    },
    {
      item: "a-pagar-e-pagos",
      async rodar(ctx) {
        await abrir(ctx, "a-pagar");
        await ctx.apertar("aba-pagos");
        await ctx.esperarCarregar(60000);
        const pagos = await listaOuVazio(ctx, "pago-", "vazio-pagos");
        await ctx.print("pagos");
        ctx.anotar(`${pagos.length} pagos; marcar pago e estornar não apertados (mexem no staging)`);
      },
    },
    {
      item: "quem-realmente-cortou",
      async rodar(ctx) {
        await abrir(ctx, "premios");
        await ctx.apertar("visao-cortes");
        await ctx.esperarCarregar(60000);
        const total = await ctx.textoDe("numero-Valor real");
        await ctx.apertar("testes-com");
        await ctx.esperarCarregar(60000);
        assert.strictEqual(await ctx.textoDe("numero-Valor real"), total, "Mostrar testes mudou o total");
        await ctx.print("com-testes");
        await ctx.apertar("testes-sem");
        for (const estado of await idsQueComecamCom(ctx, "estado-")) {
          await ctx.apertar(estado);
          await ctx.esperarCarregar(60000);
        }
        await ctx.print("filtros");
      },
    },
    {
      item: "teto-de-busca-12-meses",
      async rodar(ctx) {
        for (const [rota, antes] of [
          ["premios", "visao-cortes"],
          ["a-pagar", "aba-pagos"],
        ]) {
          await abrir(ctx, rota);
          await ctx.apertar(antes);
          await ctx.esperarCarregar(60000);
          await ctx.ver("atalho-30dias");
          // Abre nos últimos 30 dias: De = hoje − 29, Até = hoje (dd/mm/aaaa, no fuso do Brasil).
          const br = (d) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
          const hoje = new Date();
          const de = new Date(hoje.getTime() - 29 * 86400000);
          assert.strictEqual(await (await ctx.ver("de")).getAttribute("value"), br(de), `${rota}: De não é hoje − 29`);
          assert.strictEqual(await (await ctx.ver("ate")).getAttribute("value"), br(hoje), `${rota}: Até não é hoje`);
          await ctx.digitar("de", "01/01/2024");
          await ctx.esperarTexto("Para períodos maiores, peça ao Suporte");
          await ctx.print(rota);
        }
      },
    },
  ],
};
