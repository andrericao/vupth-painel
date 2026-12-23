import { fireEvent, render, screen } from "@testing-library/react-native";

import PainelLayout from "../../app/(painel)/_layout";
import { salvarSessao, type Sessao } from "../lib/session";

const mockReplace = jest.fn();
const mockSair = jest.fn();
jest.mock("expo-router", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    Redirect: ({ href }: { href: string }) => <Text testID="redireciona">{href}</Text>,
    Slot: () => <Text testID="tela" />,
    router: { push: jest.fn(), replace: (r: string) => mockReplace(r) },
    usePathname: () => "/",
  };
});
jest.mock("../lib/auth", () => ({ sair: () => mockSair() }));
jest.mock("../components/Shell", () => {
  const { Text, View } = jest.requireActual("react-native");
  return {
    Shell: ({ nome, onSair, children }: { nome: string; onSair: () => void; children: React.ReactNode }) => (
      <View>
        <Text>{nome}</Text>
        <Text testID="sair" onPress={onSair} />
        {children}
      </View>
    ),
  };
});

const sessao = { accessToken: "A", refreshToken: "", nome: "Ana", email: "a@b.c" } as Sessao;

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
});
afterAll(() => sessionStorage.clear());

describe("entrada das telas do Painel", () => {
  it("sem sessão vai para Entrar e não monta a tela", () => {
    render(<PainelLayout />);
    expect(screen.getByTestId("redireciona")).toHaveTextContent("/entrar");
    expect(screen.queryByTestId("tela")).toBeNull();
  });

  it("só com a senha, sem o segundo fator, também vai para Entrar", () => {
    salvarSessao({ ...sessao, pendente: true });
    render(<PainelLayout />);
    expect(screen.getByTestId("redireciona")).toHaveTextContent("/entrar");
    expect(screen.queryByTestId("tela")).toBeNull();
  });

  it("com a sessão completa mostra a tela, e Sair encerra e volta para Entrar", () => {
    salvarSessao(sessao);
    render(<PainelLayout />);
    expect(screen.getByTestId("tela")).toBeTruthy();
    expect(screen.queryByTestId("redireciona")).toBeNull();
    fireEvent.press(screen.getByTestId("sair"));
    expect(mockSair).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/entrar");
  });
});
