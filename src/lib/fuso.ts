/** O fuso do aparelho de quem está vendo (DEC-274). Nos testes, o jest.setup.js o fixa em São Paulo. */
export function fusoDeQuemVe(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
