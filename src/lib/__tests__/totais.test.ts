import * as api from "../api";
import { somar, totalPronto } from "../totais";

jest.mock("../api", () => ({ ...jest.requireActual("../api"), api: jest.fn() }));
const chamar = api.api as jest.Mock;

it.each([400, 404, 405])("rota que o Backend ainda não tem (%p) devolve null", async (status) => {
  chamar.mockRejectedValue(new api.ApiError(status, null, "x"));
  await expect(totalPronto("/admin/debts/totals")).resolves.toBeNull();
});

it("outra falha sobe, para a tela mostrar o erro", async () => {
  chamar.mockRejectedValue(new api.ApiError(500, null, "Falhou."));
  await expect(totalPronto("/admin/debts/totals")).rejects.toThrow("Falhou.");
});

it("soma em centavos", () => {
  expect(somar([7.1, 23.9, 0.01])).toBe(31.01);
});
