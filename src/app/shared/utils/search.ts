/** Texto sem acentos e em minúsculas, para comparar buscas. */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Indica se algum dos textos contém o termo buscado, sem diferenciar
 * maiúsculas nem acentos. Termo vazio aceita tudo.
 *
 *   matchesSearch('florianopolis', [route.code, route.originCity])
 */
export function matchesSearch(term: string | null | undefined, values: readonly string[]): boolean {
  const query = normalizeText(term ?? '');
  return query === '' || values.some(value => normalizeText(value).includes(query));
}
