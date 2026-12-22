/**
 * Grupo campanhas (DEC-462), perfil CAMPAIGNS (a conta de teste é dona no staging, DEC-468). NADA É GRAVADO:
 * o formulário só é aberto, preenchido e cancelado; o erro de validação nasce no navegador, antes de ir ao Backend.
 * Pausar, encerrar, liberar ou marcar pago mexem nas campanhas que as outras equipes usam: ficam anotados.
 * Itens do 🧪 Teste: simulacao-da-campanha, painel-erro-leva-ao-campo, painel-link-sem-campos-de-cupom,
 * painel-icone-i-nos-campos, tooltip-do-funil-cortado, calculadora-de-campanha, campanha-balanco.
 */
const assert = require("assert");
const { By } = require("selenium-webdriver");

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

const existe = async (ctx, testID) => (await ctx.driver.findElements(By.css(`[data-testid="${testID}"]`))).length > 0;
const texto = async (ctx, testID) => (await ctx.textoDe(testID)).replace(/\u00a0/g, " ").replace(/\s+/g, " ");

/** Abre "Criar campanha" na lista; o formulário nunca é salvo. */
async function abrirFormulario(ctx) {
  await abrir(ctx, "campanhas");
  await ctx.apertar("criar");
  await ctx.ver("nome");
}

async function cancelarFormulario(ctx) {
  await ctx.apertar("cancelar");
  await ctx.ver("criar");
}

/** Abre o ⓘ e confere que o balão aparece inteiro, à vista. */
async function abrirDica(ctx, rotulo) {
  await ctx.apertar(`info-${rotulo}`);
  const balao = await ctx.ver(`dica-${rotulo}`);
  const aVista = await ctx.driver.executeScript(
    "const r = arguments[0].getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth;",
    balao,
  );
  // Por cima do resto: o centro do balão é dele, não de um cartão vizinho.
  const porCima = await ctx.aVista(balao);
  return { balao, aVista: aVista && porCima };
}

/** Os ids das campanhas na lista (campanha-<id>), sem os outros testID que começam igual. */
async function campanhas(ctx) {
  const ids = await idsQueComecamCom(ctx, "campanha-");
  return ids.map((t) => t.slice("campanha-".length)).filter((id) => id && !id.includes("-form"));
}

module.exports = {
  nome: "campanhas",
  janela: { largura: 1366, altura: 900 },
  casos: [
    {
      item: "simulacao-da-campanha",
      async rodar(ctx) {
        await abrirFormulario(ctx);
        await ctx.digitar("nome", "Selenium (não salvar)");
        await ctx.apertar("sim-alternar");
        await ctx.ver("sim-corte");
        await ctx.ver("sim-cortes");
        await ctx.ver("sim-pessoas");
        await ctx.ver("sim-nova");
        const total = await texto(ctx, "sim-total");
        for (const rotulo of ["Desconto total", "Bonificação total", "Ganho total", "Saldo total", "Teto total"])
          assert.ok(total.includes(rotulo.toUpperCase()) || total.includes(rotulo), `sem ${rotulo} no total`);
        for (const rotulo of ["Desconto nova", "Ganho do app nova", "Saldo nova", "Teto nova"]) await ctx.achar(`info-${rotulo}`);
        const desconto = await abrirDica(ctx, "Desconto nova");
        assert.ok(desconto.aVista, "o balão do i do Desconto sai da janela ou fica coberto");
        const ativas = (await idsQueComecamCom(ctx, "sim-ativa-")).length;
        await ctx.print("simulacao");
        await cancelarFormulario(ctx);
        ctx.anotar(`total soma a nova e ${ativas} ativa(s); nada foi salvo (Cancelar)`);
      },
    },
    {
      item: "painel-erro-leva-ao-campo",
      async rodar(ctx) {
        await abrirFormulario(ctx);
        await ctx.driver.executeScript("window.scrollTo(0, document.body.scrollHeight)");
        await ctx.apertar("salvar");
        // Nome vazio é o primeiro erro: a tela rola até ele e o foca (validação no navegador, nada vai ao Backend).
        await ctx.driver.wait(
          async () => (await ctx.driver.executeScript("return document.activeElement && document.activeElement.getAttribute('data-testid')")) === "nome",
          10000,
          "o foco não foi ao campo Nome",
        );
        const nome = await ctx.achar("nome");
        // A rolagem é suave: dá tempo de ela chegar ao campo.
        await ctx.driver.wait(() => ctx.aVista(nome), 5000).catch(() => null);
        assert.ok(await ctx.aVista(nome), "o campo Nome com erro não ficou à vista");
        await ctx.print("erro-no-nome");
        await cancelarFormulario(ctx);
      },
    },
    {
      item: "painel-link-sem-campos-de-cupom",
      async rodar(ctx) {
        await abrirFormulario(ctx);
        assert.ok(await existe(ctx, "visibilidade"), "o cupom deveria ter Visibilidade");
        await ctx.apertar("modo-link");
        await ctx.ver("parametros-bonificacao");
        assert.ok(!(await existe(ctx, "visibilidade")), "o link ainda mostra Visibilidade");
        assert.ok(!(await existe(ctx, "codigo")), "o link ainda mostra o Código do cupom");
        await ctx.print("link-sem-cupom");
        await cancelarFormulario(ctx);
      },
    },
    {
      item: "painel-icone-i-nos-campos",
      async rodar(ctx) {
        await abrirFormulario(ctx);
        await ctx.apertar("modo-link");
        await ctx.ver("parametros-bonificacao");
        const icones = await idsQueComecamCom(ctx, "info-");
        assert.ok(icones.includes("info-Teto de gasto"), `sem o i do Teto; vieram ${icones.join(", ")}`);
        assert.ok(icones.includes("info-Bonificação"), "sem o i da Bonificação");
        const { aVista } = await abrirDica(ctx, "Teto de gasto");
        assert.ok(aVista, "o balão do Teto sai da janela ou fica coberto");
        await ctx.print("icone-i-teto");
        await cancelarFormulario(ctx);
        ctx.anotar(`ícones i: ${icones.map((i) => i.slice(5)).join(", ")}`);
      },
    },
    {
      item: "tooltip-do-funil-cortado",
      async rodar(ctx) {
        await abrir(ctx, "campanhas");
        const ids = await campanhas(ctx);
        if (!ids.length) {
          ctx.anotar("nenhuma campanha no staging: o funil não tem onde abrir (criar uma mexeria no staging)");
          throw new Error("sem campanha no staging para abrir o funil");
        }
        await ctx.apertar(`funil-abrir-${ids[0]}`);
        await ctx.esperarCarregar(60000);
        const desktop = await abrirDica(ctx, "Funil da campanha");
        assert.ok(desktop.aVista, "desktop: o balão do funil sai da janela ou fica coberto");
        await ctx.print("funil-desktop");
        await ctx.driver.manage().window().setRect({ width: 390, height: 844 });
        try {
          await ctx.driver.actions().sendKeys("\uE00C").perform();
          const celular = await abrirDica(ctx, "Funil da campanha");
          assert.ok(celular.aVista, "celular: o balão do funil sai da janela");
          await ctx.print("funil-celular");
        } finally {
          await ctx.driver.manage().window().setRect({ width: 1366, height: 900 });
        }
      },
    },
    {
      item: "calculadora-de-campanha",
      async rodar(ctx) {
        await abrir(ctx, "calculadora");
        // Custo fixo de R$ 100 por mês, serviço de R$ 50 com 2% da VUPTH: ganho R$ 1,00, equilíbrio em 100 serviços.
        await ctx.apertar("custo-adicionar");
        const linha = (await idsQueComecamCom(ctx, "custo-nome-")).pop().slice("custo-nome-".length);
        await ctx.digitar(`custo-nome-${linha}`, "Selenium");
        await ctx.digitar(`custo-valor-${linha}`, "10000");
        await ctx.digitar("preco", "5000");
        await ctx.esperarTexto("100 serviços");
        // Fidelidade: 10 cortes de R$ 50 a 2% rendem R$ 10, e R$ 10 de desconto é 20% de um corte (saldo zero).
        await ctx.digitar("fid-v", "5000");
        await ctx.digitar("fid-y", "1000");
        const fid = await texto(ctx, "numero-Desconto");
        assert.match(fid, /R\$ ?10,00 \(20,0% de um corte\)/, `fidelidade: ${fid}`);
        assert.match(await texto(ctx, "numero-Saldo por ciclo"), /R\$ ?0,00/);
        await ctx.print("calculadora");
        // Os custos ficam no navegador; o resto some ao sair.
        await abrir(ctx, "campanhas");
        await abrir(ctx, "calculadora");
        assert.strictEqual(await (await ctx.ver(`custo-nome-${linha}`)).getAttribute("value"), "Selenium", "o custo não ficou guardado");
        assert.strictEqual(await (await ctx.ver("preco")).getAttribute("value"), "", "o preço deveria sumir ao sair");
        await ctx.print("calculadora-voltou");
        await ctx.apertar(`custo-tirar-${linha}`);
      },
    },
    {
      item: "campanha-balanco",
      async rodar(ctx) {
        await abrir(ctx, "campanhas");
        await ctx.apertar("visao-balanco");
        await ctx.esperarCarregar(60000);
        for (const rotulo of ["Gerado", "Travado", "A pagar", "Pago"]) await ctx.ver(`numero-${rotulo}`);
        const opcoes = (await idsQueComecamCom(ctx, "balanco-campanha-")).filter((t) => t !== "balanco-campanha");
        const linhas = (await idsQueComecamCom(ctx, "balanco-")).filter((t) => !t.startsWith("balanco-campanha"));
        const vazio = await existe(ctx, "vazio-balanco");
        assert.ok(linhas.length > 0 !== vazio, `${linhas.length} linhas e vazio=${vazio}`);
        await ctx.print("balanco-todas");
        if (opcoes.length > 1) {
          await ctx.apertar(opcoes[1]);
          await ctx.esperarCarregar(60000);
          const filtradas = (await idsQueComecamCom(ctx, "balanco-")).filter((t) => !t.startsWith("balanco-campanha"));
          assert.ok(filtradas.length <= 1, `filtro por campanha trouxe ${filtradas.length} linhas`);
          await ctx.print("balanco-uma");
        }
        ctx.anotar(`${opcoes.length} opções no filtro, ${linhas.length} campanhas com prêmio; liberar e marcar pago não foram feitos (mexem no staging)`);
      },
    },
  ],
};
