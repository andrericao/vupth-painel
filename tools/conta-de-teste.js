#!/usr/bin/env node
/**
 * DEC-421: cria a conta de teste do Saldo sem navegador e sem o André (opção "c": chamada direta à API do Painel).
 *   bash tools/conta-de-teste.sh
 * Lê do .env do vupth-painel (fora do git): e-mail, TEST_ADMIN_PASSWORD e TEST_ADMIN_TOTP_SECRET.
 * Faz o login do Painel, o 2º fator (código gerado do segredo) e POST /admin/test-accounts com uma senha nova.
 * A senha da conta nunca é impressa: vai para ~/.vupth-conta-de-teste.env (modo 600), fora de qualquer repositório.
 * Só roda fora da produção.
 */
/* global Buffer, __dirname */
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const STAGING = "https://vupth-backend-ia.onrender.com";
const SAIDA = path.join(os.homedir(), ".vupth-conta-de-teste.env");

/** "chave=valor" ou "chave: valor", uma por linha; aspas e espaços nas pontas saem. */
function lerEnv(texto) {
  const r = {};
  for (const linha of texto.split(/\r?\n/)) {
    const m = /^\s*([^#=:\s][^=:]*?)\s*[=:]\s*(.*?)\s*$/.exec(linha);
    if (m) r[m[1].toLowerCase()] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return r;
}

function base32(texto) {
  const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of texto.toUpperCase().replace(/[\s=-]/g, "")) {
    const i = alfabeto.indexOf(c);
    if (i < 0) throw new Error("segredo do 2º fator inválido");
    bits += i.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** TOTP (RFC 6238): SHA-1, 30 s, 6 dígitos. */
function totp(segredo, agora = Date.now()) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(agora / 30000)));
  const h = crypto.createHmac("sha1", base32(segredo)).update(contador).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, "0");
}

function senhaNova() {
  const letras = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.randomBytes(16), (b) => letras[b % letras.length]).join("");
}

async function chamar(base, rota, { corpo, token } = {}) {
  const r = await fetch(base + rota, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  let json = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    json = null;
  }
  if (!r.ok) throw new Error(`${rota} respondeu ${r.status}${json?.code ? ` ${json.code}` : ""}`);
  return json;
}

async function criar({ env, base, agora = Date.now, esperar = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  if (/api\.vupth\.com/.test(base)) throw new Error("a conta de teste só existe fora da produção");
  const email = env["e-mail"] ?? env["email"] ?? env["test_admin_email"];
  const senha = env["test_admin_password"];
  const segredo = env["test_admin_totp_secret"];
  if (!email || !senha || !segredo) throw new Error("faltam e-mail, TEST_ADMIN_PASSWORD ou TEST_ADMIN_TOTP_SECRET no .env");

  const login = await chamar(base, "/auth/login", { corpo: { email, password: senha } });
  let token = login?.tokens?.access_token;
  if (!token) throw new Error("o login não devolveu token");

  try {
    const v = await chamar(base, "/admin/auth/totp/verify", { corpo: { code: totp(segredo, agora()) }, token });
    token = v?.access_token ?? token;
  } catch (e) {
    if (!/ 401| 400/.test(String(e.message))) throw e;
    await esperar(31000); // o código da janela anterior pode ter vencido na viagem: tenta o da próxima
    const v = await chamar(base, "/admin/auth/totp/verify", { corpo: { code: totp(segredo, agora()) }, token });
    token = v?.access_token ?? token;
  }

  const nova = senhaNova();
  const conta = await chamar(base, "/admin/test-accounts", { corpo: { password: nova }, token });
  return { conta, senha: nova };
}

async function main() {
  const base = process.env.CONTA_TESTE_API || STAGING;
  const env = lerEnv(fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8"));
  const { conta, senha } = await criar({ env, base, agora: Date.now });
  fs.writeFileSync(SAIDA, `CONTA_TESTE_EMAIL=${conta.email}\nCONTA_TESTE_SENHA=${senha}\n`, { mode: 0o600 });
  fs.chmodSync(SAIDA, 0o600);
  console.log(`Conta criada: ${conta.email}`);
  const e = conta.expected || {};
  console.log(`Esperado: saldo ${e.balance}, a receber ${e.to_receive}, a pagar ${e.to_pay} (o extrato completo vem em expected.statement).`);
  console.log(`Variáveis prontas em ${SAIDA} (a senha não é impressa). Para o Partner e o Client:`);
  console.log(`  set -a; . ${SAIDA}; set +a`);
}

module.exports = { lerEnv, base32, totp, senhaNova, criar, SAIDA };

if (require.main === module) {
  main().catch((e) => {
    console.error(`Falhou: ${e.message}`);
    process.exit(1);
  });
}
