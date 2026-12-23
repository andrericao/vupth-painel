import { spawnSync } from "child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { delimiter, join, resolve } from "path";

// DEC-286: o PC (pre-push) e o GitHub (ci.yml) rodam o mesmo script, com os mesmos passos e em UTC.
const raiz = (caminho: string) => resolve(__dirname, "../..", caminho);
const ler = (caminho: string) => readFileSync(raiz(caminho), "utf8");

describe("tools/testes-ci.sh", () => {
  let pasta: string;

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), "testes-ci-"));
    for (const nome of ["npm", "npx"]) {
      writeFileSync(join(pasta, nome), `#!/usr/bin/env sh\necho "TZ=$TZ ${nome} $*" >> "${pasta}/chamadas"\n`);
      chmodSync(join(pasta, nome), 0o755);
    }
  });

  afterEach(() => rmSync(pasta, { recursive: true, force: true }));

  const rodar = (...args: string[]) =>
    spawnSync("sh", [raiz("tools/testes-ci.sh"), ...args], {
      encoding: "utf8",
      env: { ...process.env, TZ: "America/Sao_Paulo", PATH: `${pasta}${delimiter}${process.env.PATH}` },
    });
  const chamadas = () => readFileSync(join(pasta, "chamadas"), "utf8").trim().split("\n");

  it("roda todos os passos, na ordem, em UTC", () => {
    expect(rodar().status).toBe(0);
    expect(chamadas()).toEqual([
      "TZ=UTC npm run --silent lint",
      "TZ=UTC npm run --silent typecheck",
      "TZ=UTC npm test -- --ci --coverage --silent",
      "TZ=UTC npx expo-doctor",
      "TZ=UTC npm run build:web",
    ]);
  });

  it("com --so-build, só o build", () => {
    expect(rodar("--so-build").status).toBe(0);
    expect(chamadas()).toEqual(["TZ=UTC npm run build:web"]);
  });

  it("recusa opção desconhecida", () => {
    expect(rodar("--pular").status).toBe(2);
  });

  it("falha no primeiro passo que falhar", () => {
    writeFileSync(join(pasta, "npm"), "#!/usr/bin/env sh\nexit 7\n");
    expect(rodar().status).toBe(7);
  });

  it("o pre-push e o ci.yml chamam o script e não repetem passo", () => {
    const hook = ler(".githooks/pre-push");
    const ci = ler(".github/workflows/ci.yml");
    expect(hook).toContain("tools/testes-ci.sh");
    expect(ci).toContain("sh tools/testes-ci.sh");
    for (const passo of [/npm run/, /npm test/, /npx /]) {
      expect(hook).not.toMatch(passo);
      expect(ci).not.toMatch(passo);
    }
  });

  it("o token do GitHub no CI só lê", () => {
    const ci = ler(".github/workflows/ci.yml");
    expect(ci).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    expect(ci).not.toMatch(/: write/);
  });
});
