import { act, renderHook } from "@testing-library/react-native";

import { useCarga } from "../useCarga";

type Pedido = { ok: (v: string) => void; falha: (e: Error) => void };

function montar() {
  const pedidos: Record<string, Pedido> = {};
  const r = renderHook(
    ({ chave }: { chave: string }) => useCarga(chave, () => new Promise<string>((ok, falha) => (pedidos[chave] = { ok, falha }))),
    { initialProps: { chave: "hoje" } },
  );
  return { ...r, pedidos };
}

// Trocar o filtro depressa: a resposta do filtro antigo chega depois e não pode trocar o número da tela.
describe("useCarga: respostas fora de ordem", () => {
  it("a resposta atrasada do filtro antigo não entra no lugar da nova", async () => {
    const { result, rerender, pedidos } = montar();
    rerender({ chave: "mes" });
    expect(result.current).toMatchObject({ carregando: true, dado: undefined });
    await act(async () => pedidos.mes.ok("do mês"));
    await act(async () => pedidos.hoje.ok("de hoje"));
    expect(result.current).toMatchObject({ carregando: false, dado: "do mês" });
  });

  it("a antiga que chega antes também não aparece: a tela segue carregando", async () => {
    const { result, rerender, pedidos } = montar();
    rerender({ chave: "mes" });
    await act(async () => pedidos.hoje.ok("de hoje"));
    expect(result.current).toMatchObject({ carregando: true, dado: undefined });
  });

  it("a falha atrasada do filtro antigo não vira erro da nova", async () => {
    const { result, rerender, pedidos } = montar();
    rerender({ chave: "mes" });
    await act(async () => pedidos.mes.ok("do mês"));
    await act(async () => pedidos.hoje.falha(new Error("Sem conexão")));
    expect(result.current).toMatchObject({ dado: "do mês", erro: undefined });
  });
});
