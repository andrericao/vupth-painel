import { Info } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { useCor } from "../useCor";
import { NA_WEB, NoTopo } from "./portal";
import { Aviso, Botao, Carregando } from "./ui";

/** Estado de uma leitura: carregando, erro com "Tentar de novo" ou o conteúdo. */
export function Leitura({
  carregando,
  erro,
  onTentar,
  children,
}: {
  carregando: boolean;
  erro?: string;
  onTentar: () => void;
  children: ReactNode;
}) {
  if (erro)
    return (
      <View className="items-start gap-3">
        <Aviso texto={erro} />
        <Botao testID="tentar" titulo="Tentar de novo" tipo="secundario" onPress={onTentar} />
      </View>
    );
  if (carregando) return <Carregando />;
  return <>{children}</>;
}

export function Titulo({ titulo, resumo }: { titulo: string; resumo: string }) {
  return (
    <View className="gap-1">
      <Text className="text-2xl font-display text-vupth-textPrimary">{titulo}</Text>
      <Text className="text-vupth-textSecondary">{resumo}</Text>
    </View>
  );
}

const LARGURA_DICA = 256;
const MARGEM_DICA = 8;

/**
 * Onde o balão começa, em relação ao ⓘ: abre para a direita e, se passar da borda direita da janela,
 * recua só o que falta. Nunca sai pela esquerda (o menu lateral cobria o balão que abria para lá).
 */
export function posicaoDaDica(xDoIcone: number, larguraDaJanela: number): { left: number; width: number } {
  const width = Math.max(0, Math.min(LARGURA_DICA, larguraDaJanela - 2 * MARGEM_DICA));
  const inicio = Math.max(MARGEM_DICA, Math.min(xDoIcone, larguraDaJanela - MARGEM_DICA - width));
  return { left: inicio - xDoIcone, width };
}

/** O "i" de informação: toque ou foco abre uma dica curta com o cálculo; Esc, outro toque, sair do foco ou rolar fecham. */
export function Dica({ rotulo, texto }: { rotulo: string; texto: string }) {
  const cor = useCor();
  const { width: janela } = useWindowDimensions();
  const ancora = useRef<View>(null);
  // Onde o ⓘ está na janela: x para não sair pela borda; na web, também a altura em que o balão começa.
  const [ponto, setPonto] = useState<{ x: number; y: number } | null>(null);
  const [aberta, setAberta] = useState(false);
  const fecharDica = () => {
    setAberta(false);
    setPonto(null);
  };
  useEffect(() => {
    if (!aberta) return;
    ancora.current?.measureInWindow?.((px, py, _largura, altura) => setPonto({ x: px, y: py + altura + 6 }));
  }, [aberta]);
  useEffect(() => {
    if (!aberta) return;
    const fechar = (e: { key?: string }) => {
      if (e.key === "Escape") fecharSempre();
    };
    // Na web o balão fica parado na janela: rolar ou mudar o tamanho o deixaria longe do ⓘ.
    const fecharSempre = () => {
      setAberta(false);
      setPonto(null);
    };
    const doc = (globalThis as { document?: Document }).document;
    doc?.addEventListener("keydown", fechar);
    if (NA_WEB) {
      doc?.addEventListener("scroll", fecharSempre, true);
      globalThis.addEventListener?.("resize", fecharSempre);
    }
    return () => {
      doc?.removeEventListener("keydown", fechar);
      if (NA_WEB) {
        doc?.removeEventListener("scroll", fecharSempre, true);
        globalThis.removeEventListener?.("resize", fecharSempre);
      }
    };
  }, [aberta]);

  const posicao = posicaoDaDica(ponto?.x ?? 0, janela);
  const estilo = NA_WEB
    ? ponto
      ? { top: ponto.y, left: ponto.x + posicao.left, width: posicao.width }
      : { top: 0, left: 0, width: posicao.width, opacity: 0 }
    : ponto
      ? posicao
      : { left: 0, width: posicao.width };
  const balao = (
    <View
      testID={`dica-${rotulo}`}
      accessibilityRole="alert"
      pointerEvents="none"
      className={`${NA_WEB ? "fixed" : "absolute top-6"} z-50 rounded-lg border border-vupth-border bg-vupth-background p-3`}
      style={estilo}
    >
      <Text className="text-xs text-vupth-textPrimary">{texto}</Text>
    </View>
  );
  return (
    <View ref={ancora} className="relative">
      <Pressable
        testID={`info-${rotulo}`}
        accessibilityRole="button"
        accessibilityLabel={`Como é calculado: ${rotulo}`}
        accessibilityState={{ expanded: aberta }}
        onPress={() => (aberta ? fecharDica() : setAberta(true))}
        onBlur={fecharDica}
        hitSlop={8}
      >
        <Info color={cor.textSecondary} size={16} />
      </Pressable>
      {aberta ? NA_WEB ? <NoTopo>{balao}</NoTopo> : balao : null}
    </View>
  );
}

/** Um número do painel, com a diferença para o período de comparação e a dica do cálculo, se houver. */
export function Numero({
  rotulo,
  valor,
  variacao,
  contra = "semana passada",
  dica,
}: {
  rotulo: string;
  valor: string;
  variacao?: string;
  /** Com o que a variação compara. */
  contra?: string;
  dica?: string;
}) {
  return (
    <View
      testID={`numero-${rotulo}`}
      className="min-w-[150px] grow basis-[30%] gap-1 rounded-card bg-vupth-surface p-4"
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs uppercase text-vupth-textSecondary">{rotulo}</Text>
        {dica ? <Dica rotulo={rotulo} texto={dica} /> : null}
      </View>
      <Text className="text-3xl font-mono text-vupth-textPrimary">{valor}</Text>
      {variacao ? <Text className="text-xs text-vupth-textSecondary">{variacao} vs. {contra}</Text> : null}
    </View>
  );
}

/** Anterior / Próxima de uma lista paginada (a página começa em 0). */
/**
 * A página a mostrar quando a atual ficou vazia porque o último item dela saiu (decidido, resolvido): a última que existe.
 * Nulo quando não há o que mudar.
 */
export function paginaQueExiste(pagina: number, dado: { items: unknown[]; total: number } | undefined, tamanho: number): number | null {
  if (!dado || pagina === 0 || dado.items.length) return null;
  return Math.min(pagina - 1, Math.max(0, Math.ceil(dado.total / tamanho) - 1));
}

export function Paginacao({
  pagina,
  tamanho,
  total,
  onIr,
}: {
  pagina: number;
  tamanho: number;
  total: number;
  onIr: (p: number) => void;
}) {
  const ultima = Math.max(0, Math.ceil(total / tamanho) - 1);
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Botao testID="anterior" titulo="Anterior" tipo="secundario" desabilitado={pagina <= 0} onPress={() => onIr(pagina - 1)} />
      <Text className="text-vupth-textSecondary">
        Página {pagina + 1} de {ultima + 1} · {total} no total
      </Text>
      <Botao testID="proxima" titulo="Próxima" tipo="secundario" desabilitado={pagina >= ultima} onPress={() => onIr(pagina + 1)} />
    </View>
  );
}

/** O filtro da tela olha só os itens carregados: com mais de uma página, diz isso em vez de deixar o “vazio” enganar. */
export function AvisoDoFiltro({ ativo, total, tamanho }: { ativo: boolean; total: number; tamanho: number }) {
  if (!ativo || total <= tamanho) return null;
  return (
    <Text testID="filtro-so-desta-pagina" className="text-vupth-textSecondary">
      Filtro só desta página: passe as páginas para ver o resto.
    </Text>
  );
}
