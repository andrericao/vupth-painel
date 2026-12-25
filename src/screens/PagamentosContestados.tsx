import { useState } from "react";
import { Text, View } from "react-native";

import { AvisoDoFiltro, Leitura, Paginacao, Titulo } from "../components/leitura";
import { Campo, Cartao, Estado } from "../components/ui";
import { listarPagamentosContestados, TAMANHO_PAGINA } from "../lib/admin";
import { dataHora, formatarReais, maisNovoPrimeiro } from "../lib/format";
import { useCarga } from "../lib/useCarga";

/** Pagamentos que o profissional declarou e o cliente contestou, ainda sem confirmação. Filtro por loja na página. */
export function PagamentosContestados() {
  const [pagina, setPagina] = useState(0);
  const [loja, setLoja] = useState("");
  const r = useCarga(`contestados:${pagina}`, () => listarPagamentosContestados(pagina));
  const termo = loja.trim().toLowerCase();
  const itens = maisNovoPrimeiro(r.dado?.items ?? [], (p) => p.marked_at).filter(
    (p) => !termo || p.establishment_name.toLowerCase().includes(termo),
  );

  return (
    <View className="gap-5">
      <Titulo
        titulo="Pagamentos contestados"
        resumo="O profissional declarou que recebeu e o cliente contestou. Só os que ninguém confirmou ainda."
      />
      <Campo testID="loja" rotulo="Filtrar por loja" placeholder="Nome da loja" valor={loja} onChange={setLoja} />
      <Leitura carregando={r.carregando} erro={r.erro} onTentar={r.recarregar}>
        <AvisoDoFiltro ativo={!!termo} total={r.dado?.total ?? 0} tamanho={TAMANHO_PAGINA} />
        {r.dado && !itens.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            {r.dado.items.length ? "Nenhum pagamento desta loja nesta página." : "Nenhum pagamento contestado."}
          </Text>
        ) : null}
        {itens.map((p) => (
          <Cartao key={p.attendance_id}>
            <View testID={`contestado-${p.attendance_id}`} className="gap-1">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="font-mono text-base text-vupth-textPrimary">{formatarReais(p.amount)}</Text>
                {p.test ? <Estado tom="atencao" texto="Teste" /> : null}
              </View>
              <Text className="text-vupth-textPrimary">
                {p.client_name} · {p.establishment_name}
              </Text>
              <Text className="text-vupth-textSecondary">
                Marcado por {p.marked_by}
                {p.marked_device ? ` (${p.marked_device})` : ""} · {dataHora(p.marked_at)}
              </Text>
              {p.reason ? <Text className="text-vupth-textSecondary">Motivo: {p.reason}</Text> : null}
            </View>
          </Cartao>
        ))}
        {r.dado ? <Paginacao pagina={pagina} tamanho={TAMANHO_PAGINA} total={r.dado.total} onIr={setPagina} /> : null}
      </Leitura>
    </View>
  );
}
