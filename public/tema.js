// Tema escolhido (claro, escuro ou sistema), aplicado antes da primeira pintura, sem piscar.
// Arquivo próprio, e não script inline: a CSP do _headers (script-src 'self') bloqueia inline.
// Carregado sem async/defer no <head> do index.html. Ver src/escolhaDeTema.ts.
try {
  const t = localStorage.getItem("vupth-painel:tema");
  if (t === "claro" || t === "escuro") document.documentElement.setAttribute("data-tema", t);
} catch {
  // sem storage (janela privada): fica o tema do sistema
}
