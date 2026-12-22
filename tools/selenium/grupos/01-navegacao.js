/**
 * Grupo navegação (DEC-462): menu, recolher, tema claro e escuro e o rodapé dos Termos.
 * Itens do 🧪 Teste: alertas-de-seguranca, botao-colapsar-sumiu, tema-claro-sem-piscar, tokens-escuro-grafite,
 * termos-sempre-no-rodape.
 */
const assert = require("assert");
const { By, until } = require("selenium-webdriver");

const FUNDO = { claro: "rgb(255, 255, 255)", escuro: "rgb(14, 14, 14)" }; // tokens.json: background claro e escuro

async function fundoDaPagina(driver) {
  return driver.executeScript("return getComputedStyle(document.body).backgroundColor");
}

/** Salva o tema como o botão faria e recarrega a página do zero. */
async function recarregarCom(ctx, tema) {
  await ctx.driver.executeScript("localStorage.setItem('vupth-painel:tema', arguments[0])", tema);
  await ctx.driver.navigate().refresh();
  await ctx.ver("menu-lateral");
}

module.exports = {
  nome: "navegacao",
  janela: { largura: 1366, altura: 768 },
  casos: [
    {
      item: "alertas-de-seguranca",
      async rodar(ctx) {
        const itens = await ctx.driver.findElements(By.css('[data-testid^="menu-/"]'));
        const rotas = [];
        for (const el of itens) rotas.push((await el.getAttribute("data-testid")).slice(5));
        assert.ok(rotas.length >= 10, `menu com poucas telas: ${rotas.length}`);
        for (const rota of rotas) {
          await ctx.apertar(`menu-${rota}`);
          await ctx.driver.wait(async () => (await ctx.driver.getCurrentUrl()).endsWith(rota === "/" ? "/" : rota), 20000, `não abriu ${rota}`);
          await ctx.ver("menu-lateral");
          try {
            await ctx.esperarCarregar();
          } catch {
            ctx.anotar(`${rota}: ainda carregando no print`);
          }
          await ctx.print(`tela${rota === "/" ? "-hoje" : rota.replace(/\//g, "-")}`);
        }
        ctx.anotar(`${rotas.length} telas abertas pelo menu`);
      },
    },
    {
      item: "botao-colapsar-sumiu",
      async rodar(ctx) {
        const recolher = await ctx.ver("recolher-menu");
        const dentro = await ctx.driver.executeScript(
          "const r = arguments[0].getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight;",
          recolher,
        );
        assert.ok(dentro, "Recolher fora da janela de 768 px");
        await ctx.print("recolher-a-vista");
        await ctx.apertar("recolher-menu");
        const item = await ctx.ver("menu-/dividas");
        await ctx.driver.actions().move({ origin: item }).perform();
        const dica = await ctx.ver("dica-menu-/dividas");
        assert.strictEqual(await dica.getText(), "Dívidas");
        await ctx.print("dica-inteira");
        assert.ok(await ctx.aVista(dica), "a dica existe, mas não fica à vista (fora da janela, coberta ou cortada)");
        // Recolhido, o rodapé dos Termos cabe na faixa de ícones.
        const links = await ctx.ver("links-legais");
        const cabe = await ctx.driver.executeScript(
          "return [...arguments[0].querySelectorAll('*')].every((e) => { const r = e.getBoundingClientRect(); return r.width === 0 || r.left >= 0; });",
          links,
        );
        await ctx.apertar("recolher-menu");
        assert.ok(cabe, "recolhido, o rodapé dos Termos sai cortado pela borda esquerda");
      },
    },
    {
      item: "tema-claro-sem-piscar",
      async rodar(ctx) {
        // O tema.js é síncrono no <head>: marca o data-tema antes da primeira pintura.
        const sincrono = await ctx.driver.executeScript(
          "const s = document.head.querySelector('script[src=\"/tema.js\"]'); return !!s && !s.async && !s.defer;",
        );
        assert.ok(sincrono, "tema.js ausente ou assíncrono no <head>");
        for (const tema of ["claro", "escuro"]) {
          await recarregarCom(ctx, tema);
          assert.strictEqual(await ctx.driver.executeScript("return document.documentElement.getAttribute('data-tema')"), tema);
          assert.strictEqual(await fundoDaPagina(ctx.driver), FUNDO[tema]);
          await ctx.print(`recarregado-${tema}`);
        }
      },
    },
    {
      item: "tokens-escuro-grafite",
      async rodar(ctx) {
        await recarregarCom(ctx, "escuro");
        assert.strictEqual(await fundoDaPagina(ctx.driver), FUNDO.escuro, "o fundo escuro não é o grafite do tokens.json");
        const links = await ctx.ver("links-legais");
        const folga = await ctx.driver.executeScript("return window.innerHeight - arguments[0].getBoundingClientRect().bottom", links);
        assert.ok(folga >= 0 && folga < 80, `rodapé dos Termos longe do fim da janela (${folga} px)`);
        await ctx.print("escuro-grafite");
        await recarregarCom(ctx, "claro");
      },
    },
    {
      item: "termos-sempre-no-rodape",
      async rodar(ctx) {
        const { driver } = ctx;
        const rodape = await ctx.ver("rodape-lateral");
        assert.ok(await rodape.findElement(By.css('[data-testid="links-legais"]')), "Termos fora do rodapé lateral");
        await ctx.print("rodape-lateral");
        const principal = await driver.getWindowHandle();
        for (const pagina of ["termos", "privacidade"]) {
          await ctx.apertar(`link-${pagina}`);
          await driver.wait(async () => (await driver.getAllWindowHandles()).length > 1, 10000, `o link ${pagina} não abriu`);
          const nova = (await driver.getAllWindowHandles()).find((h) => h !== principal);
          await driver.switchTo().window(nova);
          await driver.wait(until.urlContains(`suporte.vupth.com/${pagina}`), 20000);
          await ctx.print(`suporte-${pagina}`);
          await driver.close();
          await driver.switchTo().window(principal);
        }
        // Celular: os Termos são o último item da tela.
        await driver.manage().window().setRect({ width: 390, height: 844 });
        await ctx.ver("rodape-celular");
        await ctx.print("rodape-celular");
        await driver.manage().window().setRect({ width: 1366, height: 768 });
        // Entrar: abaixo do cartão.
        await ctx.apertar("sair");
        await ctx.ver("entrar");
        const ordem = await driver.executeScript(
          "const c = document.querySelector('[data-testid=\"entrar\"]').getBoundingClientRect();" +
            "const l = document.querySelector('[data-testid=\"links-legais\"]').getBoundingClientRect(); return l.top >= c.bottom;",
        );
        assert.ok(ordem, "no Entrar os Termos não ficam abaixo do cartão");
        await ctx.print("entrar");
      },
    },
  ],
};
