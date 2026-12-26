import { useRef, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import {
  Bell,
  Calculator,
  ChartColumn,
  CircleDollarSign,
  FlaskConical,
  Gavel,
  Gift,
  HandCoins,
  BadgeCheck,
  Banknote,
  Landmark,
  Wallet,
  House,
  KeyRound,
  LogOut,
  Megaphone,
  MessageSquare,
  Monitor,
  Moon,
  PanelLeftClose,
  ReceiptText,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  Search,
  Settings,
  Store,
  Sun,
  ToggleRight,
  Users,
  type LucideIcon,
} from "lucide-react-native";

import { podeVer } from "../lib/admin";
import { ehProducao } from "../lib/config";
import { escolherTema, proximaEscolha, useEscolha, type Escolha } from "../escolhaDeTema";
import { useCor } from "../useCor";
import { LinksLegais } from "./LinksLegais";

export type ItemMenu = { rota: string; nome: string; Icone: LucideIcon; soForaDaProducao?: boolean };

// A ordem do menu é a da proposta do ADM-1 (painel.html → Solicitadas).
export const MENU: ItemMenu[] = [
  { rota: "/", nome: "Hoje", Icone: House },
  { rota: "/indicadores", nome: "Indicadores", Icone: ChartColumn },
  { rota: "/usuarios", nome: "Usuários", Icone: Users },
  { rota: "/estabelecimentos", nome: "Estabelecimentos", Icone: Store },
  { rota: "/testes", nome: "Testes", Icone: FlaskConical },
  { rota: "/conta-de-teste", nome: "Conta de teste", Icone: FlaskConical, soForaDaProducao: true },
  { rota: "/campanhas", nome: "Campanhas", Icone: Megaphone },
  { rota: "/calculadora", nome: "Calculadora", Icone: Calculator },
  { rota: "/dinheiro", nome: "Dinheiro", Icone: CircleDollarSign },
  { rota: "/investigar", nome: "Investigar", Icone: Search },
  { rota: "/dividas", nome: "Dívidas", Icone: HandCoins },
  { rota: "/contas", nome: "Contas", Icone: Banknote },
  { rota: "/saldo", nome: "Saldo do app", Icone: Wallet },
  { rota: "/asaas", nome: "Asaas", Icone: Landmark },
  { rota: "/premios", nome: "Prêmios", Icone: Gift },
  { rota: "/a-pagar", nome: "A pagar", Icone: ReceiptText },
  { rota: "/multas", nome: "Multas", Icone: Gavel },
  { rota: "/multas-a-confirmar", nome: "Multas a confirmar", Icone: BadgeCheck },
  { rota: "/multas-contestadas", nome: "Multas contestadas", Icone: Gavel },
  { rota: "/pagamentos-contestados", nome: "Pagamentos contestados", Icone: BadgeCheck },
  { rota: "/inicios-sem-codigo", nome: "Inícios sem código", Icone: KeyRound },
  { rota: "/suporte", nome: "Suporte", Icone: MessageSquare },
  { rota: "/alertas", nome: "Alertas", Icone: Bell },
  { rota: "/auditoria", nome: "Auditoria", Icone: ScrollText },
  { rota: "/acessos", nome: "Acessos", Icone: ShieldCheck },
  { rota: "/recursos", nome: "Recursos", Icone: ToggleRight },
  { rota: "/configuracoes", nome: "Configurações", Icone: Settings },
];

// O V da marca, riscos à esquerda (DEC-546; de vupth-docs/assets/marca/v.svg, 626×512), branco sobre transparente.
const LOGO = require("../../assets/marca/v-branco.png");

export const LARGURA_CELULAR = 768;

// O menu recolhido (só ícones) fica guardado no navegador; sem storage, começa aberto.
const CHAVE_MENU = "vupth-painel:menu-recolhido";

export function lerRecolhido(): boolean {
  try {
    return globalThis.localStorage?.getItem(CHAVE_MENU) === "1";
  } catch {
    return false;
  }
}

function guardarRecolhido(v: boolean): void {
  try {
    globalThis.localStorage?.setItem(CHAVE_MENU, v ? "1" : "0");
  } catch {
    // sem storage (janela privada): vale só até recarregar
  }
}

const ROTULO_TEMA: Record<Escolha, string> = { sistema: "sistema", claro: "claro", escuro: "escuro" };
const ICONE_TEMA: Record<Escolha, LucideIcon> = { sistema: Monitor, claro: Sun, escuro: Moon };

function IconeTema({ escolha, color, size }: { escolha: Escolha; color: string; size: number }) {
  const Icone = ICONE_TEMA[escolha];
  return <Icone color={color} size={size} />;
}

export function ativo(rota: string, atual: string): boolean {
  return rota === "/" ? atual === "/" : atual === rota || atual.startsWith(`${rota}/`);
}

type Props = { atual: string; nome: string; permissoes?: string[]; onIr: (rota: string) => void; onSair: () => void; children: ReactNode };

/** Menu lateral floresta (o mockup-painel); no celular, o menu vira barra de baixo. */
export function Shell({ atual, nome, permissoes, onIr, onSair, children }: Props) {
  const menu = MENU.filter((m) => podeVer(m.rota, permissoes) && !(m.soForaDaProducao && ehProducao()));
  const { width } = useWindowDimensions();
  const cor = useCor();
  const escolha = useEscolha();
  const celular = width < LARGURA_CELULAR;
  const [recolhido, setRecolhido] = useState(lerRecolhido);
  const [dica, setDica] = useState<DicaDoMenu | null>(null);
  const alternar = () => {
    guardarRecolhido(!recolhido);
    setRecolhido(!recolhido);
  };

  if (celular) {
    return (
      <View className="flex-1 bg-vupth-background">
        <View className="flex-row items-center justify-between bg-vupth-surface px-4 py-3">
          <Text className="text-lg font-heading text-vupth-textPrimary">vupth · painel</Text>
          <Pressable
            testID="tema"
            accessibilityRole="button"
            accessibilityLabel={`Tema: ${ROTULO_TEMA[escolha]}. Trocar`}
            onPress={() => escolherTema(proximaEscolha(escolha))}
          >
            <IconeTema escolha={escolha} color={cor.textPrimary} size={20} />
          </Pressable>
          <Pressable testID="sair" accessibilityRole="button" accessibilityLabel="Sair" onPress={onSair}>
            <LogOut color={cor.textPrimary} size={20} />
          </Pressable>
        </View>
        <ScrollView className="min-h-0 flex-1" contentContainerClassName="grow gap-4 p-4">
          {children}
          {/* mt-auto: com pouco conteúdo, os Termos descem até o fim da janela, não ficam no meio. */}
          <View testID="rodape-celular" className="mt-auto">
            <LinksLegais />
          </View>
        </ScrollView>
        <ScrollView testID="barra-de-baixo" horizontal className="h-16 shrink-0 grow-0 bg-vupth-surface" contentContainerClassName="px-2">
          {menu.map((m) => (
            <ItemBarra key={m.rota} item={m} marcado={ativo(m.rota, atual)} onPress={() => onIr(m.rota)} />
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View className="flex-1 flex-row bg-vupth-background">
      <View className={`bg-vupth-surface py-4 ${recolhido ? "w-14 items-center px-2" : "w-60 px-4"}`}>
        <View testID="logo" className={`mb-6 flex-row items-center gap-3 py-2 ${recolhido ? "justify-center px-2" : "px-3"}`}>
          <View className="items-center justify-center rounded-lg bg-vupth-forest p-1.5">
            <Image source={LOGO} accessibilityLabel="VUPTH" style={{ width: 27, height: 22 }} />
          </View>
          {recolhido ? null : <Text className="text-xl font-heading text-vupth-textPrimary">vupth · painel</Text>}
        </View>
        {/* Só a lista rola: com muitas telas, o rodapé (tema, sair, recolher) continua sempre à vista. */}
        <ScrollView
          testID="menu-lateral"
          className="min-h-0 w-full flex-1"
          contentContainerClassName={`gap-1 ${recolhido ? "items-center" : ""}`}
          showsVerticalScrollIndicator={!recolhido}
        >
          {menu.map((m) => (
            <ItemLateral
              key={m.rota}
              testID={`menu-${m.rota}`}
              nome={m.nome}
              Icone={m.Icone}
              marcado={ativo(m.rota, atual)}
              recolhido={recolhido}
              onDica={setDica}
              onPress={() => onIr(m.rota)}
            />
          ))}
        </ScrollView>
        <View testID="rodape-lateral" className={`shrink-0 gap-1 pt-2 ${recolhido ? "items-center" : ""}`}>
          {recolhido ? null : (
            <Text className="px-3 pb-1 text-xs text-vupth-textSecondary" numberOfLines={1}>
              {nome}
            </Text>
          )}
          <ItemLateral
            testID="tema"
            nome={`Tema: ${ROTULO_TEMA[escolha]}`}
            Icone={ICONE_TEMA[escolha]}
            recolhido={recolhido}
            onDica={setDica}
            onPress={() => escolherTema(proximaEscolha(escolha))}
          />
          <ItemLateral testID="sair" nome="Sair" Icone={LogOut} recolhido={recolhido} onDica={setDica} onPress={onSair} />
          <ItemLateral
            testID="recolher-menu"
            nome={recolhido ? "Expandir o menu" : "Recolher o menu"}
            rotulo="Collapse"
            Icone={recolhido ? PanelLeftOpen : PanelLeftClose}
            recolhido={recolhido}
            expandido={!recolhido}
            onDica={setDica}
            onPress={() => {
              setDica(null);
              alternar();
            }}
          />
          <LinksLegais empilhado={recolhido} />
        </View>
      </View>
      {recolhido && dica ? (
        // Fora da lista: o ScrollView da web tem transform, e um "fixed" dentro dele fica preso e cortado na faixa de 56 px.
        <View
          pointerEvents="none"
          className="fixed left-16 z-10 rounded-md bg-vupth-surfaceAlt px-2 py-1"
          style={{ top: dica.topo ?? 0, opacity: dica.topo === null ? 0 : 1 }}
        >
          <Text testID={`dica-${dica.testID}`} className="text-xs text-vupth-textPrimary">
            {dica.nome}
          </Text>
        </View>
      ) : null}
      <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-6xl gap-5 p-8">
        {children}
      </ScrollView>
    </View>
  );
}

type ItemLateralProps = {
  testID: string;
  nome: string;
  rotulo?: string;
  Icone: LucideIcon;
  recolhido: boolean;
  marcado?: boolean;
  expandido?: boolean;
  onDica: (dica: DicaDoMenu | null) => void;
  onPress: () => void;
};

/** A dica do item recolhido: o nome e a altura do item na janela (nula até medir). */
type DicaDoMenu = { testID: string; nome: string; topo: number | null };

/** Item da lateral: ícone e rótulo; recolhida, só o ícone, com o nome numa dica ao passar o mouse ou focar. */
function ItemLateral({ testID, nome, rotulo, Icone, recolhido, marcado = false, expandido, onDica, onPress }: ItemLateralProps) {
  const cor = useCor();
  const ref = useRef<View>(null);
  const mostrar = () => {
    if (!recolhido) return;
    onDica({ testID, nome, topo: null });
    ref.current?.measureInWindow((_x, y, _l, altura) => onDica({ testID, nome, topo: y + altura / 2 - 12 }));
  };
  const esconder = () => onDica(null);
  return (
    <View ref={ref}>
      <Pressable
        testID={testID}
        accessibilityRole={expandido === undefined ? "link" : "button"}
        accessibilityLabel={nome}
        accessibilityState={expandido === undefined ? { selected: marcado } : { expanded: expandido }}
        onPress={onPress}
        onHoverIn={mostrar}
        onHoverOut={esconder}
        onFocus={mostrar}
        onBlur={esconder}
        className={`flex-row items-center gap-3 rounded-full py-2 ${recolhido ? "justify-center px-2" : "px-3"} ${marcado ? "bg-vupth-greenTint" : ""}`}
      >
        <Icone color={marcado ? cor.onGreenTint : cor.textPrimary} size={18} />
        {recolhido ? null : (
          <Text className={marcado ? "font-heading text-vupth-onGreenTint" : "text-vupth-textPrimary"}>{rotulo ?? nome}</Text>
        )}
      </Pressable>
    </View>
  );
}

function ItemBarra({ item, marcado, onPress }: { item: ItemMenu; marcado: boolean; onPress: () => void }) {
  const cor = useCor();
  return (
    <Pressable
      testID={`menu-${item.rota}`}
      accessibilityRole="link"
      accessibilityState={{ selected: marcado }}
      onPress={onPress}
      className="w-20 shrink-0 items-center justify-center gap-1 py-2"
    >
      <item.Icone color={marcado ? cor.onGreenTint : cor.textPrimary} size={20} />
      <Text className={`text-[10px] ${marcado ? "font-heading text-vupth-textPrimary" : "text-vupth-textSecondary"}`}>
        {item.nome}
      </Text>
    </Pressable>
  );
}
