import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { CamposDePeriodo, usePeriodo, type PadraoDoPeriodo } from "../periodo";

function Tela({ padrao }: { padrao?: PadraoDoPeriodo }) {
  const p = usePeriodo({ padrao, hoje: "2026-11-13" });
  return (
    <>
      <CamposDePeriodo p={p} />
      <Text testID="enviado">{`${p.periodo.from ?? "-"}|${p.periodo.to ?? "-"}`}</Text>
    </>
  );
}

const enviado = () => screen.getByTestId("enviado").props.children;

describe("seletor de período (ADM-3)", () => {
  it("abre nos últimos 30 dias, já preenchido e com o atalho marcado", () => {
    render(<Tela />);
    expect(screen.getByTestId("de").props.value).toBe("15/10/2026");
    expect(screen.getByTestId("ate").props.value).toBe("13/11/2026");
    expect(screen.getByTestId("atalho-30dias").props.accessibilityState).toEqual({ selected: true });
    expect(enviado()).toBe("2026-10-15T00:00:00-03:00|2026-11-14T00:00:00-03:00");
  });

  it("os atalhos trocam o período", () => {
    render(<Tela />);
    fireEvent.press(screen.getByTestId("atalho-hoje"));
    expect(enviado()).toBe("2026-11-13T00:00:00-03:00|2026-11-14T00:00:00-03:00");
    fireEvent.press(screen.getByTestId("atalho-7dias"));
    expect(screen.getByTestId("de").props.value).toBe("07/11/2026");
    expect(screen.getByTestId("atalho-7dias").props.accessibilityState).toEqual({ selected: true });
    fireEvent.changeText(screen.getByTestId("de"), "01112026");
    expect(screen.getByTestId("atalho-7dias").props.accessibilityState).toEqual({ selected: false });
  });

  it("acima de 12 meses corta o começo e manda pedir ao Suporte, sem erro", () => {
    render(<Tela />);
    fireEvent.changeText(screen.getByTestId("de"), "01012020");
    expect(enviado()).toBe("2025-11-14T00:00:00-03:00|2026-11-14T00:00:00-03:00");
    expect(screen.getByText("Até 12 meses por busca: mostrando de 14/11/2025 a 13/11/2026. Para períodos maiores, peça ao Suporte.")).toBeTruthy();
    expect(screen.queryByText("Data inválida.")).toBeNull();
  });

  it("data incompleta ou errada vale o padrão", () => {
    render(<Tela />);
    fireEvent.changeText(screen.getByTestId("de"), "0111");
    expect(enviado()).toBe("2026-10-15T00:00:00-03:00|2026-11-14T00:00:00-03:00");
    fireEvent.changeText(screen.getByTestId("ate"), "31022026");
    expect(screen.getByText("Data inválida.")).toBeTruthy();
    expect(enviado()).toBe("2026-10-15T00:00:00-03:00|2026-11-14T00:00:00-03:00");
  });

  it("sem padrão (balanço) abre vazio e só filtra o que foi digitado, ainda no teto", () => {
    render(<Tela padrao="nenhum" />);
    expect(screen.getByTestId("de").props.value).toBe("");
    expect(enviado()).toBe("-|-");
    fireEvent.changeText(screen.getByTestId("ate"), "30112026");
    expect(enviado()).toBe("-|2026-12-01T00:00:00-03:00");
    fireEvent.changeText(screen.getByTestId("ate"), "");
    fireEvent.changeText(screen.getByTestId("de"), "01012020");
    expect(enviado()).toBe("2025-11-14T00:00:00-03:00|-");
    expect(screen.getByText(/Para períodos maiores, peça ao Suporte/)).toBeTruthy();
  });
});
