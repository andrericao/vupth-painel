import { Linking, Pressable, Text, View } from "react-native";

// ADM-3 termos-sempre-no-rodape (André, 14/11): "Termos de uso · Política de privacidade" é o último elemento da
// tela, abaixo do Sair, centralizado, fonte pequena e textSecondary — igual ao Client e ao Partner (LinksLegais).
// ADM-4 termos-vem-do-suporte (André, 14/11): os termos moram só no site do Suporte (fonte única), em
// qualquer ambiente — é a mesma página para todos os apps.

type Pagina = "termos" | "privacidade";

export const SITE_DO_SUPORTE = "https://suporte.vupth.com";

export function linkLegal(pagina: Pagina): string {
  return `${SITE_DO_SUPORTE}/${pagina}`;
}

async function abrir(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    // sem navegador: nada a fazer na tela
  }
}

/** `empilhado`: um embaixo do outro, para a lateral recolhida (56 px) caber os dois. */
export function LinksLegais({ empilhado = false }: { empilhado?: boolean }) {
  const link = (pagina: Pagina, texto: string) => (
    <Pressable onPress={() => abrir(linkLegal(pagina))} hitSlop={8} accessibilityRole="link" testID={`link-${pagina}`}>
      <Text className="text-center text-xs text-vupth-textSecondary underline">{texto}</Text>
    </Pressable>
  );
  if (empilhado) {
    return (
      <View testID="links-legais" className="items-center gap-1 pt-2">
        {link("termos", "Termos")}
        {link("privacidade", "Privacidade")}
      </View>
    );
  }
  return (
    <View testID="links-legais" className="flex-row flex-wrap items-center justify-center gap-2 pt-2">
      {link("termos", "Termos de uso")}
      <Text className="text-xs text-vupth-textSecondary">·</Text>
      {link("privacidade", "Política de privacidade")}
    </View>
  );
}
