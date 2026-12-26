/**
 * DEC-462: o motor do Selenium do Painel. Chromium do PC (snap) com o chromedriver dele, sem janela,
 * contra a prévia da dev (staging). A conta de teste do Painel vem do .env (fora do git); senha e segredo
 * nunca vão a log nem a print (o print é tirado depois do login).
 */
/* global __dirname */
const fs = require("fs");
const path = require("path");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");
const { lerEnv, totp } = require("../conta-de-teste");

const PREVIA = process.env.SELENIUM_PAINEL_URL || "https://dev.vupth-painel.pages.dev";
// O chromedriver do snap acha o Chromium dele; apontar para /snap/bin/chromium (o lançador do snap) derruba a sessão.
const CHROMIUM = process.env.SELENIUM_CHROMIUM;
const DRIVER = process.env.SELENIUM_CHROMEDRIVER || "/snap/bin/chromium.chromedriver";
const ESPERA = 20000;
// O Render Free hiberna: o primeiro pedido acorda o Backend (~50 s).
const ESPERA_DO_LOGIN = 90000;

const porId = (testID) => By.css(`[data-testid="${testID}"]`);

function pastaDaRodada(raiz = path.join(__dirname, "..", "..", ".selenium")) {
  const nome = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const pasta = path.join(raiz, nome);
  fs.mkdirSync(pasta, { recursive: true });
  return pasta;
}

async function abrirNavegador({ largura = 1366, altura = 900 } = {}) {
  const opcoes = new chrome.Options().addArguments("--headless=new", "--no-sandbox", "--disable-dev-shm-usage", `--window-size=${largura},${altura}`, "--lang=pt-BR");
  if (CHROMIUM) opcoes.setChromeBinaryPath(CHROMIUM);
  return new Builder().forBrowser("chrome").setChromeOptions(opcoes).setChromeService(new chrome.ServiceBuilder(DRIVER)).build();
}

/** O "teste" de um grupo: guarda o driver, a pasta, os prints e o que passou ou falhou. */
function criarContexto(driver, pasta) {
  const linhas = [];
  let n = 0;
  const ctx = {
    driver,
    pasta,
    linhas,
    async achar(testID, ms = ESPERA) {
      return driver.wait(until.elementLocated(porId(testID)), ms, `não achei ${testID}`);
    },
    async ver(testID, ms = ESPERA) {
      const el = await ctx.achar(testID, ms);
      await driver.wait(until.elementIsVisible(el), ms, `${testID} não ficou visível`);
      return el;
    },
    async apertar(testID) {
      const el = await ctx.ver(testID);
      await driver.executeScript("arguments[0].scrollIntoView({block:'center'})", el);
      await el.click();
    },
    async digitar(testID, texto) {
      const el = await ctx.ver(testID);
      await el.clear();
      await el.sendKeys(texto);
    },
    async textoDe(testID) {
      return (await ctx.ver(testID)).getText();
    },
    async esperarTexto(trecho, ms = ESPERA) {
      await driver.wait(async () => (await driver.findElement(By.css("body")).getText()).includes(trecho), ms, `não apareceu: ${trecho}`);
    },
    /** Espera sumirem os indicadores de carregamento (ActivityIndicator vira role=progressbar na web). */
    async esperarCarregar(ms = ESPERA) {
      await driver.wait(async () => (await driver.findElements(By.css('[role="progressbar"]'))).length === 0, ms, "a tela não terminou de carregar");
    },
    /** O elemento está à vista de verdade: dentro da janela e não coberto nem cortado no seu centro. */
    async aVista(el) {
      return driver.executeScript(
        "const e = arguments[0], r = e.getBoundingClientRect();" +
          "if (r.width === 0 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return false;" +
          // O elementFromPoint pula quem tem pointer-events: none (a dica do menu): liga só durante a pergunta.
          "const antes = e.style.pointerEvents; e.style.pointerEvents = 'auto';" +
          "const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); e.style.pointerEvents = antes;" +
          "return !!p && (p === e || e.contains(p) || p.contains(e));",
        el,
      );
    },
    async irPara(rota) {
      await driver.get(`${PREVIA}/${rota.replace(/^\//, "")}`);
    },
    async print(nome) {
      n += 1;
      const arquivo = `${String(n).padStart(2, "0")}-${nome}.png`;
      fs.writeFileSync(path.join(pasta, arquivo), await driver.takeScreenshot(), "base64");
      return arquivo;
    },
    anotar(linha) {
      linhas.push(linha);
    },
  };
  return ctx;
}

/** Entra na prévia com a conta de teste do Painel: e-mail, senha e o código do 2º fator gerado do segredo. */
async function entrar(ctx, env) {
  const email = env["e-mail"] ?? env["email"] ?? env["test_admin_email"];
  const senha = env["test_admin_password"];
  const segredo = env["test_admin_totp_secret"];
  if (!email || !senha || !segredo) throw new Error("faltam e-mail, TEST_ADMIN_PASSWORD ou TEST_ADMIN_TOTP_SECRET no .env");
  await ctx.irPara("entrar");
  await ctx.digitar("email", email);
  await ctx.digitar("senha", senha);
  await ctx.apertar("entrar");
  await ctx.ver("codigo", ESPERA_DO_LOGIN);
  await ctx.digitar("codigo", totp(segredo, Date.now()));
  await ctx.apertar("verificar");
  await ctx.ver("menu-lateral", ESPERA_DO_LOGIN);
}

function lerEnvDoPainel() {
  return lerEnv(fs.readFileSync(path.join(__dirname, "..", "..", ".env"), "utf8"));
}

module.exports = { PREVIA, porId, pastaDaRodada, abrirNavegador, criarContexto, entrar, lerEnvDoPainel };
