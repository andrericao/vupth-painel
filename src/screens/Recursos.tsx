import { useState } from "react";
import { Text, View } from "react-native";

import { Leitura, Titulo } from "../components/leitura";
import { Aviso, Botao, Campo, Cartao, Estado, Pilulas } from "../components/ui";
import { ApiError } from "../lib/api";
import { dataHora } from "../lib/format";
import {
  lerHistoricoDoRecurso,
  listaDeTexto,
  listarRecursos,
  mesmaRegra,
  NOME_DO_PERFIL,
  resumoDaRegra,
  salvarRecurso,
  validarRegra,
  type FormDeRegra,
  type Perfil,
  type Recurso,
  type Regra,
} from "../lib/recursos";
import { useCarga } from "../lib/useCarga";
import { erroDoCodigo } from "./SegundoFator";

const PERFIS = Object.keys(NOME_DO_PERFIL) as Perfil[];
const TODOS = "";

function erroAoSalvar(e: unknown): string {
  if (e instanceof ApiError && e.code === "ADMIN_TOTP_NOT_SET_UP") return "Cadastre o Authenticator antes de mudar uma chave.";
  return erroDoCodigo(e);
}

/** As chaves do app, só do dono: nascem desligadas, e cada mudança pede motivo, revisão e o segundo fator. */
export function Recursos() {
  const lista = useCarga("recursos", listarRecursos);
  const [perfil, setPerfil] = useState<Perfil | typeof TODOS>(TODOS);
  const [aviso, setAviso] = useState("");
  const todos = lista.dado ?? [];
  // Lista de perfis vazia vale para todos, então a chave aparece em toda seção.
  const itens = todos.filter((r) => !perfil || !r.profiles.length || r.profiles.includes(perfil));

  return (
    <View className="gap-5">
      <Titulo titulo="Recursos" resumo="Quem recebe cada recurso do app. Toda chave nasce desligada e só você muda." />
      {aviso ? <Aviso tom="atencao" texto={aviso} /> : null}
      <Pilulas<Perfil | typeof TODOS>
        testID="perfil"
        valor={perfil}
        onChange={setPerfil}
        opcoes={[{ valor: TODOS, rotulo: "Todos" }, ...PERFIS.map((p) => ({ valor: p, rotulo: NOME_DO_PERFIL[p] }))]}
      />
      <Leitura carregando={lista.carregando} erro={lista.erro} onTentar={lista.recarregar}>
        {lista.dado && !itens.length ? (
          <Text testID="vazio" className="text-vupth-textSecondary">
            Nenhuma chave neste perfil.
          </Text>
        ) : null}
        {itens.map((r) => (
          <CartaoDoRecurso
            key={r.key}
            recurso={r}
            pai={todos.find((x) => x.key === r.depends_on)}
            onSalvo={() => {
              setAviso(`Chave ${r.key} salva.`);
              lista.recarregar();
            }}
          />
        ))}
      </Leitura>
    </View>
  );
}

function CartaoDoRecurso({ recurso: r, pai, onSalvo }: { recurso: Recurso; pai?: Recurso; onSalvo: () => void }) {
  const [aberto, setAberto] = useState<"editar" | "historico" | null>(null);
  const alternar = (qual: "editar" | "historico") => setAberto(aberto === qual ? null : qual);
  return (
    <Cartao>
      <View testID={`recurso-${r.key}`} className="gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-mono text-vupth-textPrimary">{r.key}</Text>
          <Estado tom={r.enabled ? "ok" : "neutro"} texto={r.enabled ? "Ligada" : "Desligada"} />
        </View>
        {r.description ? <Text className="text-vupth-textSecondary">{r.description}</Text> : null}
        <Text className="text-vupth-textSecondary">{resumoDaRegra(r)}</Text>
        {r.depends_on ? <Text className="text-vupth-textSecondary">Depende de {r.depends_on}</Text> : null}
        {r.article_path ? <Text className="text-vupth-textSecondary">Artigo: {r.article_path}</Text> : null}
        {r.updated_at ? <Text className="text-xs text-vupth-textSecondary">Mudou em {dataHora(r.updated_at)}</Text> : null}
        <View className="flex-row flex-wrap gap-2">
          <Botao testID={`editar-${r.key}`} titulo="Editar" tipo="secundario" onPress={() => alternar("editar")} />
          <Botao testID={`historico-${r.key}`} titulo="Histórico" tipo="secundario" onPress={() => alternar("historico")} />
        </View>
        {aberto === "editar" ? (
          <Editar
            recurso={r}
            pai={pai}
            onCancelar={() => setAberto(null)}
            onSalvo={() => {
              setAberto(null);
              onSalvo();
            }}
          />
        ) : null}
        {aberto === "historico" ? <Historico chave={r.key} /> : null}
      </View>
    </Cartao>
  );
}

function Editar({ recurso: r, pai, onCancelar, onSalvo }: { recurso: Recurso; pai?: Recurso; onCancelar: () => void; onSalvo: () => void }) {
  const [ligada, setLigada] = useState(r.enabled);
  const [perfis, setPerfis] = useState<Perfil[]>(r.profiles);
  const [form, setForm] = useState<FormDeRegra>({
    percent: String(r.percent),
    regions: r.regions.join(", "),
    accounts: r.accounts.join(", "),
    reason: "",
  });
  const [erros, setErros] = useState<ReturnType<typeof validarRegra>>({});
  const [revisando, setRevisando] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  const mudar = (campo: keyof FormDeRegra) => (valor: string) => setForm({ ...form, [campo]: valor });
  const regra: Regra = {
    enabled: ligada,
    percent: Number(form.percent),
    profiles: perfis,
    regions: listaDeTexto(form.regions),
    accounts: listaDeTexto(form.accounts),
  };
  const semPublico = ligada && regra.percent === 0 && !regra.accounts.length;

  function revisar() {
    const achados = validarRegra(form);
    setErros(achados);
    setErro("");
    if (Object.keys(achados).length) return;
    if (mesmaRegra(regra, r)) {
      setErro("Nada mudou nesta chave.");
      return;
    }
    setRevisando(true);
  }

  async function confirmar() {
    if (ocupado) return;
    if (!codigo.trim()) {
      setErro("Digite o código.");
      return;
    }
    setOcupado(true);
    setErro("");
    try {
      await salvarRecurso(r.key, regra, form.reason, codigo);
      onSalvo();
    } catch (e) {
      setErro(erroAoSalvar(e));
      setCodigo("");
      setOcupado(false);
    }
  }

  if (revisando) {
    return (
      <View className="gap-3">
        <Text className="font-heading text-vupth-textPrimary">Confira antes de salvar</Text>
        <Text testID="antes" className="text-vupth-textSecondary">
          Antes: {resumoDaRegra(r)}
        </Text>
        <Text testID="depois" className="text-vupth-textPrimary">
          Depois: {resumoDaRegra(regra)}
        </Text>
        <Text className="text-vupth-textSecondary">Motivo: {form.reason.trim()}</Text>
        {pai && !pai.enabled && ligada ? <Aviso tom="atencao" texto={`${pai.key} está desligada: esta chave não vale para ninguém até ela ligar.`} /> : null}
        {semPublico ? <Aviso tom="atencao" texto="Ligada com 0% e sem contas na lista: não vale para ninguém." /> : null}
        {erro ? <Aviso texto={erro} /> : null}
        <Campo testID="codigo" rotulo="Código do Authenticator" valor={codigo} onChange={setCodigo} maxLength={40} onEnviar={confirmar} />
        <View className="flex-row flex-wrap gap-2">
          <Botao testID="confirmar" titulo="Confirmar mudança" tipo="perigo" carregando={ocupado} onPress={confirmar} />
          <Botao testID="voltar" titulo="Voltar" tipo="secundario" onPress={() => setRevisando(false)} />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-3">
      <Pilulas
        testID="ligada"
        valor={ligada ? "sim" : "nao"}
        onChange={(v) => setLigada(v === "sim")}
        opcoes={[
          { valor: "nao", rotulo: "Desligada" },
          { valor: "sim", rotulo: "Ligada" },
        ]}
      />
      <Campo
        testID="porcentagem"
        rotulo="Porcentagem das contas"
        valor={form.percent}
        onChange={mudar("percent")}
        erro={erros.percent}
        sufixo="%"
        dica="Para valer para todos, use 100%. Com 0%, vale só para a lista de contas."
      />
      <Text className="text-vupth-textSecondary">Perfis (nenhum marcado = todos)</Text>
      <Pilulas
        testID="perfis"
        valor={perfis}
        onChange={(p) => setPerfis(perfis.includes(p) ? perfis.filter((x) => x !== p) : [...perfis, p])}
        opcoes={PERFIS.map((p) => ({ valor: p, rotulo: NOME_DO_PERFIL[p] }))}
      />
      <Campo
        testID="regioes"
        rotulo="Regiões"
        valor={form.regions}
        onChange={mudar("regions")}
        erro={erros.regions}
        placeholder="SP, Campinas"
        dica="UF ou cidade do endereço principal. Conta sem endereço fica de fora."
      />
      <Campo
        testID="contas"
        rotulo="Lista de contas"
        valor={form.accounts}
        onChange={mudar("accounts")}
        erro={erros.accounts}
        dica="Ids separados por vírgula. Quem está aqui recebe, qualquer que seja o perfil, a região ou a porcentagem."
      />
      <Campo testID="motivo" rotulo="Motivo" valor={form.reason} onChange={mudar("reason")} erro={erros.reason} maxLength={300} />
      {erro ? <Aviso texto={erro} /> : null}
      <View className="flex-row flex-wrap gap-2">
        <Botao testID="revisar" titulo="Revisar" onPress={revisar} />
        <Botao testID="cancelar" titulo="Cancelar" tipo="secundario" onPress={onCancelar} />
      </View>
    </View>
  );
}

function Historico({ chave }: { chave: string }) {
  const h = useCarga(`recurso-historico:${chave}`, () => lerHistoricoDoRecurso(chave));
  return (
    <Leitura carregando={h.carregando} erro={h.erro} onTentar={h.recarregar}>
      {h.dado && !h.dado.length ? (
        <Text testID="sem-historico" className="text-vupth-textSecondary">
          Esta chave ainda não mudou.
        </Text>
      ) : null}
      {(h.dado ?? []).map((m) => (
        <View key={`${m.changed_at}-${m.changed_by}`} testID={`mudanca-${m.changed_at}`} className="gap-1">
          <Text className="text-vupth-textPrimary">
            {dataHora(m.changed_at)} · #{m.changed_by.slice(0, 8)}
            {m.second_factor ? " · com segundo fator" : ""}
          </Text>
          <Text className="text-vupth-textSecondary">Motivo: {m.reason}</Text>
          <Text className="text-vupth-textSecondary">Antes: {resumoDaRegra(m.previous)}</Text>
          <Text className="text-vupth-textSecondary">Depois: {resumoDaRegra(m.current)}</Text>
        </View>
      ))}
    </Leitura>
  );
}
