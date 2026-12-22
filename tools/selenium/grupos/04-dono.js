/**
 * Grupo dono (DEC-462), perfis ALERTS e dono (a conta de teste é dona no staging, DEC-468). NADA É GRAVADO:
 * as chaves de Recursos e o tempo de sessão valem para todas as equipes no staging, então o teste vai até a
 * tela de confirmação e volta sem confirmar (o código do Authenticator nunca é digitado).
 * Itens do 🧪 Teste: ligar-os-alertas-de-push-e-5xx, menu-recursos, recurso-encaixe, inicios-sem-codigo,
 * configuracoes-tempo-de-sessao.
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
const textoDaPagina = async (ctx) => (await ctx.driver.findElement(By.css("body")).getText()).replace(/\u00a0/g, " ");
/**
 * A pílula marcada: a de fundo diferente das irmãs (a Pilulas não expõe "selecionada" no HTML).
 * `grupo` é o testID das pílulas; devolve o testID da marcada, ou null.
 */
async function marcada(ctx, grupo) {
  const els = await ctx.driver.findElements(By.css(`[data-testid^="${grupo}-"]`));
  const fundos = [];
  for (const el of els) fundos.push([await el.getAttribute("data-testid"), await el.getCssValue("background-color")]);
  const conta = {};
  for (const [, f] of fundos) conta[f] = (conta[f] || 0) + 1;
  const unica = fundos.filter(([, f]) => conta[f] === 1);
  return fundos.length > 1 && unica.length === 1 ? unica[0][0] : null;
}
const desativado = async (ctx, testID) => {
  const el = await ctx.achar(testID);
  return (await el.getAttribute("aria-disabled")) === "true" || (await el.getAttribute("disabled")) !== null;
};

module.exports = {
  nome: "dono",
  janela: { largura: 1366, altura: 900 },
  casos: [
    {
      item: "ligar-os-alertas-de-push-e-5xx",
      async rodar(ctx) {
        await abrir(ctx, "alertas");
        const pagina = await textoDaPagina(ctx);
        assert.ok(!/Ainda não medido pelo Backend:.*(Push recusado|5xx)/.test(pagina), "push ou 5xx ainda “não medidos”");
        await ctx.ver("serie-push");
        await ctx.ver("serie-5xx");
        const em24 = (await idsQueComecamCom(ctx, "barra-push")).length;
        await ctx.print("alertas-24h");
        await ctx.apertar("horas-168");
        await ctx.esperarCarregar(60000);
        await ctx.ver("serie-push");
        const em7d = (await idsQueComecamCom(ctx, "barra-push")).length;
        assert.ok(em7d >= em24, `7 dias com menos barras (${em7d}) que 24 h (${em24})`);
        await ctx.print("alertas-7d");
        ctx.anotar(`barras de push: ${em24} em 24 h, ${em7d} em 7 dias; 5xx por hora à vista`);
      },
    },
    {
      item: "menu-recursos",
      async rodar(ctx) {
        await abrir(ctx, "recursos");
        const chaves = (await idsQueComecamCom(ctx, "recurso-")).map((t) => t.slice("recurso-".length));
        assert.ok(chaves.length > 0, "nenhuma chave em Recursos");
        const perfis = (await idsQueComecamCom(ctx, "perfil-")).filter((t) => t !== "perfil-");
        assert.ok(perfis.length >= 2, `sem as seções por perfil; vieram ${perfis.join(", ")}`);
        await ctx.apertar(perfis[1]);
        const noPerfil = (await idsQueComecamCom(ctx, "recurso-")).length;
        assert.ok(noPerfil <= chaves.length, "o filtro por perfil trouxe mais chaves que Todos");
        await ctx.print(`recursos-${perfis[1]}`);
        await ctx.apertar(perfis[0]);
        const chave = chaves.includes("encaixe") ? "encaixe" : chaves[0];
        await ctx.apertar(`historico-${chave}`);
        await ctx.esperarCarregar(60000);
        const mudancas = (await idsQueComecamCom(ctx, "mudanca-")).length;
        assert.ok(mudancas > 0 || (await existe(ctx, "sem-historico")), "o histórico não abriu");
        await ctx.print(`historico-${chave}`);
        await ctx.apertar(`historico-${chave}`);
        // Liga só no formulário e vai até a confirmação: ela pede o código do 2º fator. Volta sem digitar nem confirmar.
        await ctx.apertar(`editar-${chave}`);
        await ctx.ver("porcentagem");
        await ctx.ver("regioes");
        await ctx.ver("contas");
        const ligada = (await marcada(ctx, "ligada")) === "ligada-sim";
        await ctx.apertar(ligada ? "ligada-nao" : "ligada-sim");
        await ctx.digitar("motivo", "Selenium: só a revisão, sem confirmar");
        await ctx.apertar("revisar");
        await ctx.ver("antes");
        await ctx.ver("depois");
        await ctx.ver("codigo");
        await ctx.ver("confirmar");
        await ctx.print(`revisao-${chave}`);
        await ctx.apertar("voltar");
        await ctx.apertar("cancelar");
        await ctx.ver(`editar-${chave}`);
        ctx.anotar(`${chaves.length} chaves, ${perfis.length} seções; ${chave}: ${mudancas} mudança(s) no histórico; revisão pede o código e não foi confirmada`);
      },
    },
    {
      item: "recurso-encaixe",
      async rodar(ctx) {
        await abrir(ctx, "recursos");
        const cartao = await ctx.ver("recurso-encaixe");
        const texto = await cartao.getText();
        await ctx.print("recurso-encaixe");
        assert.match(texto, /Desligada/, `encaixe não está desligada: ${texto.replace(/\s+/g, " ")}`);
      },
    },
    {
      item: "inicios-sem-codigo",
      async rodar(ctx) {
        await abrir(ctx, "inicios-sem-codigo");
        const contar = async () => ((await textoDaPagina(ctx)).match(/% sem código:/g) || []).length;
        const em30 = await contar();
        assert.ok(em30 > 0 !== (await existe(ctx, "vazio")), "nem lista nem o vazio");
        await ctx.print("inicios-30-dias");
        await ctx.driver.findElement(By.xpath("//*[normalize-space(text())='7 dias']")).click();
        await ctx.esperarCarregar(60000);
        const em7 = await contar();
        assert.ok(em7 > 0 !== (await existe(ctx, "vazio")), "7 dias: nem lista nem o vazio");
        await ctx.print("inicios-7-dias");
        ctx.anotar(`${em30} profissional(is) em 30 dias, ${em7} em 7 dias`);
      },
    },
    {
      item: "configuracoes-tempo-de-sessao",
      async rodar(ctx) {
        await abrir(ctx, "configuracoes");
        const opcoes = (await idsQueComecamCom(ctx, "duracao-")).filter((t) => t !== "duracao-");
        assert.ok(opcoes.length >= 2, `poucas durações: ${opcoes.join(", ")}`);
        const atual = await marcada(ctx, "duracao");
        assert.ok(atual, "nenhuma duração marcada");
        assert.ok(await desativado(ctx, "salvar-duracao"), "Salvar ativo sem mudança");
        const outra = opcoes.find((o) => o !== atual);
        await ctx.apertar(outra);
        assert.strictEqual(await marcada(ctx, "duracao"), outra, "a pílula escolhida não ficou marcada");
        assert.ok(!(await desativado(ctx, "salvar-duracao")), "Salvar não ativou");
        await ctx.print("tempo-de-sessao");
        // Volta à que estava: a duração vale para todas as entradas do staging.
        await ctx.apertar(atual);
        assert.ok(await desativado(ctx, "salvar-duracao"), "Salvar ativo depois de voltar à duração de antes");
        ctx.anotar(`durações: ${opcoes.map((o) => o.slice(8)).join(", ")} min; atual ${atual.slice(8)}; não salvo (vale para o staging todo); renovar sem pedir login não é visível em uma rodada`);
      },
    },
  ],
};
