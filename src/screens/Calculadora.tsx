import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Numero, Titulo } from "../components/leitura";
import { Aviso, Botao, Campo, Cartao, Pilulas } from "../components/ui";
import {
  custoPorMes,
  custoTotalPorMes,
  descontoEmReais,
  ganhoPorServico,
  guardarCustos,
  lerCustos,
  numeroDoCampo,
  pontoDeEquilibrio,
  simularDesconto,
  simularFidelidade,
  type CustoNoCampo,
  type Moeda,
  type Periodicidade,
  type TipoDesconto,
} from "../lib/calculadora";
import { formatarReais, umaCasa } from "../lib/format";
import { mascaraPercentual, mascaraValor, somenteNumeros } from "../lib/mascaras";

const OPCOES_PERIODO: { valor: Periodicidade; rotulo: string }[] = [
  { valor: "mensal", rotulo: "Mensal" },
  { valor: "anual", rotulo: "Anual" },
  { valor: "unica", rotulo: "Única" },
];
const OPCOES_MOEDA: { valor: Moeda; rotulo: string }[] = [
  { valor: "BRL", rotulo: "R$" },
  { valor: "USD", rotulo: "US$" },
];
const OPCOES_DESCONTO: { valor: TipoDesconto; rotulo: string }[] = [
  { valor: "porcento", rotulo: "%" },
  { valor: "reais", rotulo: "R$" },
];

/** R$ 50,00 não é 50%: trocar a medida limpa o desconto digitado. */
const trocar = (atual: TipoDesconto, guardar: (t: TipoDesconto) => void, valor: (t: string) => void) => (novo: TipoDesconto) => {
  if (novo === atual) return;
  guardar(novo);
  valor("");
};

const servicos = (n: number | null) => (n === null ? "Não fecha" : `${n} ${n === 1 ? "serviço" : "serviços"}`);

/** Conta de bolso antes de criar uma campanha: nada vem do Backend; os custos ficam só no navegador. */
export function Calculadora() {
  const [guardados] = useState(lerCustos);
  const [linhas, setLinhas] = useState(guardados.linhas);
  const [proximo, setProximo] = useState(() => Math.max(0, ...guardados.linhas.map((l) => l.id)) + 1);
  const [cotacao, setCotacao] = useState(guardados.cotacao);
  const [meses, setMeses] = useState(guardados.meses);
  const [preco, setPreco] = useState("");
  const [percentual, setPercentual] = useState("2");
  const [arredondamento, setArredondamento] = useState("");
  const [multas, setMultas] = useState("");
  const [tipoDesconto, setTipoDesconto] = useState<TipoDesconto>("porcento");
  const [desconto, setDesconto] = useState("");
  const [cortes, setCortes] = useState("10");
  const [tipoY, setTipoY] = useState<TipoDesconto>("reais");
  const [y, setY] = useState("");
  const [v, setV] = useState("");
  const [porMes, setPorMes] = useState("");

  useEffect(() => guardarCustos({ linhas, cotacao, meses }), [linhas, cotacao, meses]);

  const mudar = (id: number, parte: Partial<CustoNoCampo>) => setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...parte } : x)));
  function adicionar() {
    setLinhas((l) => [...l, { id: proximo, nome: "", valor: "", periodicidade: "mensal", moeda: "BRL" }]);
    setProximo(proximo + 1);
  }

  const nCotacao = numeroDoCampo(cotacao);
  const nMeses = numeroDoCampo(meses);
  const custos = linhas.map((l) => ({ ...l, valor: numeroDoCampo(l.valor) }));
  const custoMes = custoTotalPorMes(custos, nCotacao, nMeses);
  const nPreco = numeroDoCampo(preco);
  const nPercentual = numeroDoCampo(percentual);
  const ganho = ganhoPorServico(nPreco, nPercentual, numeroDoCampo(arredondamento), numeroDoCampo(multas));
  const equilibrio = pontoDeEquilibrio(custoMes, ganho);
  const valorDesconto = descontoEmReais(tipoDesconto, numeroDoCampo(desconto), nPreco);
  const simulado = simularDesconto(custoMes, ganho, valorDesconto);
  const semCotacao = linhas.some((l) => l.moeda === "USD") && nCotacao <= 0;

  const nV = numeroDoCampo(v);
  const nCortes = numeroDoCampo(cortes);
  const fidelidade = simularFidelidade({
    cortes: nCortes,
    desconto: descontoEmReais(tipoY, numeroDoCampo(y), nV),
    preco: nV,
    percentual: nPercentual,
    cortesPorMes: numeroDoCampo(porMes),
  });
  const extrasDoCiclo = nCortes * (numeroDoCampo(arredondamento) + numeroDoCampo(multas));

  return (
    <View className="gap-5">
      <Titulo titulo="Calculadora" resumo="Conta de bolso antes de criar uma campanha. Os custos ficam guardados só neste navegador; o resto some ao sair da tela." />

      <Cartao titulo="Custos fixos">
        <View className="gap-4">
          {linhas.map((l) => (
            <View key={l.id} testID={`custo-${l.id}`} className="gap-2">
              <View className="flex-row flex-wrap gap-4">
                <Campo testID={`custo-nome-${l.id}`} rotulo="Nome" placeholder="Railway, domínio, Play Store…" valor={l.nome} onChange={(nome) => mudar(l.id, { nome })} />
                <Campo testID={`custo-valor-${l.id}`} rotulo="Valor" placeholder="0,00" valor={l.valor} onChange={(t) => mudar(l.id, { valor: mascaraValor(t) })} />
              </View>
              <View className="flex-row flex-wrap items-center gap-3">
                <Pilulas testID={`custo-periodo-${l.id}`} valor={l.periodicidade} onChange={(periodicidade) => mudar(l.id, { periodicidade })} opcoes={OPCOES_PERIODO} />
                <Pilulas testID={`custo-moeda-${l.id}`} valor={l.moeda} onChange={(moeda) => mudar(l.id, { moeda })} opcoes={OPCOES_MOEDA} />
                <Text testID={`custo-mes-${l.id}`} className="font-mono text-vupth-textSecondary">
                  {formatarReais(custoPorMes(custos.find((c) => c.id === l.id) ?? { ...l, valor: 0 }, nCotacao, nMeses))}/mês
                </Text>
                <Botao testID={`custo-tirar-${l.id}`} titulo="Tirar" tipo="secundario" onPress={() => setLinhas((x) => x.filter((c) => c.id !== l.id))} />
              </View>
            </View>
          ))}
          <View className="flex-row">
            <Botao testID="custo-adicionar" titulo="Adicionar custo" tipo="secundario" onPress={adicionar} />
          </View>
          <View className="flex-row flex-wrap gap-4">
            <Campo testID="cotacao" rotulo="Cotação do dólar (R$)" placeholder="0,00" valor={cotacao} onChange={(t) => setCotacao(mascaraValor(t))} />
            <Campo testID="meses" rotulo="Diluir custo único em (meses)" valor={meses} onChange={(t) => setMeses(somenteNumeros(t, 3))} />
          </View>
          {semCotacao ? <Aviso tom="atencao" texto="Digite a cotação: sem ela, os custos em dólar contam como zero." /> : null}
          <Numero rotulo="Custo por mês" valor={formatarReais(custoMes)} />
        </View>
      </Cartao>

      <Cartao titulo="Ganho por serviço e ponto de equilíbrio">
        <View className="gap-4">
          <View className="flex-row flex-wrap gap-4">
            <Campo testID="preco" rotulo="Preço médio do serviço" placeholder="0,00" valor={preco} onChange={(t) => setPreco(mascaraValor(t))} />
            <Campo testID="percentual" rotulo="Parte da VUPTH" sufixo="%" valor={percentual} onChange={(t) => setPercentual(mascaraPercentual(t))} />
            <Campo testID="arredondamento" rotulo="Arredondamento médio" placeholder="0,00" valor={arredondamento} onChange={(t) => setArredondamento(mascaraValor(t))} />
            <Campo testID="multas" rotulo="Multas por serviço" placeholder="0,00" valor={multas} onChange={(t) => setMultas(mascaraValor(t))} />
          </View>
          <View className="flex-row flex-wrap gap-4">
            <Numero rotulo="Ganho por serviço" valor={formatarReais(ganho)} />
            <Numero rotulo="Equilíbrio por mês" valor={servicos(equilibrio)} />
          </View>
        </View>
      </Cartao>

      <Cartao titulo="Simular desconto">
        <View className="gap-4">
          <Text className="text-vupth-textSecondary">O desconto sai do ganho de cada serviço. Em %, conta sobre o preço médio.</Text>
          <View className="flex-row flex-wrap items-end gap-4">
            <Pilulas testID="desconto-tipo" valor={tipoDesconto} onChange={trocar(tipoDesconto, setTipoDesconto, setDesconto)} opcoes={OPCOES_DESCONTO} />
            <Campo
              testID="desconto"
              rotulo="Desconto"
              placeholder={tipoDesconto === "porcento" ? "0" : "0,00"}
              valor={desconto}
              onChange={(t) => setDesconto(tipoDesconto === "porcento" ? mascaraPercentual(t) : mascaraValor(t))}
            />
          </View>
          {simulado ? (
            <View className="flex-row flex-wrap gap-4">
              <Numero rotulo="Ganho com desconto" valor={formatarReais(simulado.ganho)} />
              <Numero rotulo="Novo equilíbrio" valor={servicos(simulado.servicos)} />
              <Numero rotulo="A mais por mês" valor={servicos(simulado.aMais)} />
            </View>
          ) : valorDesconto > 0 ? (
            <Aviso tom="atencao" texto="Com este desconto o ganho por serviço não é positivo: o equilíbrio não fecha." />
          ) : null}
        </View>
      </Cartao>

      <Cartao titulo="Simular fidelidade">
        <View className="gap-4">
          <Text className="text-vupth-textSecondary">A cada X cortes do mesmo valor, Y de desconto. Hoje só o app paga o desconto.</Text>
          <View className="flex-row flex-wrap items-end gap-4">
            <Campo testID="fid-cortes" rotulo="X: a cada quantos cortes" valor={cortes} onChange={(t) => setCortes(somenteNumeros(t, 3))} />
            <Pilulas testID="fid-tipo" valor={tipoY} onChange={trocar(tipoY, setTipoY, setY)} opcoes={OPCOES_DESCONTO} />
            <Campo testID="fid-y" rotulo="Y: desconto" placeholder="0,00" valor={y} onChange={(t) => setY(tipoY === "porcento" ? mascaraPercentual(t) : mascaraValor(t))} />
            <Campo testID="fid-v" rotulo="Valor do corte" placeholder="0,00" valor={v} onChange={(t) => setV(mascaraValor(t))} />
            <Campo testID="fid-por-mes" rotulo="Cortes por mês do cliente" valor={porMes} onChange={(t) => setPorMes(somenteNumeros(t, 3))} />
          </View>
          <View className="flex-row flex-wrap gap-4">
            <Numero rotulo="Receita do ciclo" valor={formatarReais(fidelidade.receita)} />
            <Numero rotulo="Arredondamento e multas" valor={formatarReais(extrasDoCiclo)} />
            <Numero rotulo="Desconto" valor={`${formatarReais(fidelidade.receita - fidelidade.saldo)} (${umaCasa(fidelidade.descontoPercentual)}% de um corte)`} />
            <Numero rotulo="Saldo por ciclo" valor={formatarReais(fidelidade.saldo)} />
            <Numero rotulo="X mínimo" valor={fidelidade.cortesMinimos === null ? "Não fecha" : `${fidelidade.cortesMinimos} cortes`} />
            <Numero
              rotulo="Até o próximo desconto"
              valor={fidelidade.mesesAteODesconto === null ? "—" : `${umaCasa(fidelidade.mesesAteODesconto)} meses`}
            />
          </View>
        </View>
      </Cartao>
    </View>
  );
}
