import { api } from "./api";

export type Perfil = "CLIENT" | "PROFESSIONAL" | "ESTABLISHMENT";
export const NOME_DO_PERFIL: Record<Perfil, string> = { CLIENT: "Cliente", PROFESSIONAL: "Profissional", ESTABLISHMENT: "Estabelecimento" };

/** A regra inteira da chave. Lista de perfis vazia = todos; a lista de contas ignora perfil, região e porcentagem. */
export type Regra = { enabled: boolean; percent: number; profiles: Perfil[]; regions: string[]; accounts: string[] };
export type Recurso = Regra & { key: string; description?: string; depends_on?: string; article_path?: string; updated_at?: string };
export type MudancaDeRecurso = { changed_by: string; changed_at: string; reason: string; second_factor: boolean; previous: Regra; current: Regra };

/** Com ela desligada, o profissional não paga as taxas; Dívidas e Saldo avisam. */
export const CHAVE_DAS_TAXAS = "profissional_paga_taxa";

export const listarRecursos = () => api<Recurso[]>("/admin/app-features");
export const lerHistoricoDoRecurso = (key: string) => api<MudancaDeRecurso[]>(`/admin/app-features/${key}/history`);
/** PUT troca a regra inteira; todo pedido leva o motivo e o código do segundo fator. */
export const salvarRecurso = (key: string, regra: Regra, reason: string, totp: string) =>
  api<Recurso>(`/admin/app-features/${key}`, { method: "PUT", body: { ...regra, reason: reason.trim(), totp: totp.trim() } });

/** "SP, Campinas" vira lista: vírgula ou quebra de linha separam, repetido sai. */
export function listaDeTexto(texto: string): string[] {
  return [...new Set(texto.split(/[,\n]/).map((t) => t.trim()).filter(Boolean))];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FormDeRegra = { percent: string; regions: string; accounts: string; reason: string };

/** Espelha o que o Backend recusa, para o erro sair no campo certo. */
export function validarRegra(f: FormDeRegra): Partial<Record<keyof FormDeRegra, string>> {
  const erros: Partial<Record<keyof FormDeRegra, string>> = {};
  if (!/^\d+$/.test(f.percent.trim()) || Number(f.percent) > 100) erros.percent = "Use um número inteiro de 0 a 100.";
  if (listaDeTexto(f.regions).some((r) => r.length > 60)) erros.regions = "Cada região vai até 60 letras.";
  if (listaDeTexto(f.accounts).some((c) => !UUID.test(c))) erros.accounts = "Use o id da conta, separado por vírgula.";
  if (!f.reason.trim()) erros.reason = "Diga o motivo da mudança.";
  return erros;
}

export function mesmaRegra(a: Regra, b: Regra): boolean {
  const chave = (r: Regra) => JSON.stringify([r.enabled, r.percent, [...r.profiles].sort(), [...r.regions].sort(), [...r.accounts].sort()]);
  return chave(a) === chave(b);
}

/** A regra em uma linha, para a revisão e o histórico. */
export function resumoDaRegra(r: Regra): string {
  const contas = r.accounts.length === 1 ? "1 conta" : `${r.accounts.length} contas`;
  return [
    r.enabled ? "Ligada" : "Desligada",
    `${r.percent}%`,
    r.profiles.length ? r.profiles.map((p) => NOME_DO_PERFIL[p]).join(", ") : "todos os perfis",
    r.regions.length ? r.regions.join(", ") : "todas as regiões",
    contas,
  ].join(" · ");
}
