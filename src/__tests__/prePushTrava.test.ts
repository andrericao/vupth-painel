import { readFileSync } from "fs";
import { join } from "path";

// DEC-480: os testes do PC usam a trava do PC; a do Maestro fica só para o celular.
test("o pre-push espera a trava do PC, e não a do Maestro", () => {
  const hook = readFileSync(join(__dirname, "../../.githooks/pre-push"), "utf8");
  expect(hook).toContain("flock /tmp/vupth-pc.lock");
  expect(hook).not.toContain("/tmp/vupth-maestro.lock");
});
