/* global jest */
// O preset nativo do jest-expo não tem sessionStorage nem localStorage; o painel roda no navegador, onde ele existe.
class MemoriaStorage {
  constructor() {
    this.m = new Map();
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}
Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: new MemoriaStorage() });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: new MemoriaStorage() });

// O PC e o GitHub rodam os testes em UTC: o "fuso de quem vê" fica fixo em São Paulo; o teste que precisa de outro troca aqui.
jest.mock("./src/lib/fuso", () => ({ fusoDeQuemVe: () => globalThis.__FUSO_DO_TESTE__ ?? "America/Sao_Paulo" }));
