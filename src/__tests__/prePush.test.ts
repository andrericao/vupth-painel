import { spawnSync } from "child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { delimiter, join, resolve } from "path";

// DEC-284: roda o hook de verdade, com npm e npx de mentira (os testes nao rodam dentro do teste).
const HOOK = resolve(__dirname, "../../.githooks/pre-push");
const SHA = "a".repeat(40);

describe("pre-push", () => {
  let pasta: string;

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), "pre-push-"));
    for (const nome of ["npm", "npx"]) {
      writeFileSync(join(pasta, nome), "#!/usr/bin/env sh\nexit 0\n");
      chmodSync(join(pasta, nome), 0o755);
    }
  });

  afterEach(() => rmSync(pasta, { recursive: true, force: true }));

  const empurrar = (...destinos: string[]) =>
    spawnSync("sh", [HOOK], {
      cwd: pasta,
      encoding: "utf8",
      input: destinos.map((d) => `refs/heads/x ${SHA} ${d} ${SHA}\n`).join(""),
      env: {
        ...process.env,
        PATH: `${pasta}${delimiter}${process.env.PATH}`,
        NVM_DIR: join(pasta, "sem-nvm"),
        VUPTH_TRAVA: "1",
      },
    });

  it.each([[["refs/heads/main"]], [["refs/heads/dev", "refs/heads/main"]]])(
    "recusa %p antes dos testes",
    (destinos) => {
      const r = empurrar(...destinos);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("a main só recebe por PR do André");
      expect(r.stdout).not.toContain("[testes]");
    },
  );

  it.each(["refs/heads/dev", "refs/heads/feat/x", "refs/heads/main-antiga"])("deixa passar %s", (destino) => {
    const r = empurrar(destino);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("push liberado");
  });
});
