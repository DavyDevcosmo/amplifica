/**
 * Números de página a mostrar: a primeira e a última, a atual e uma de cada
 * lado; o resto vira reticências ('gap'). Ex.: 1 … 4 5 6 … 12.
 */
export function pageWindow(page: number, pageCount: number): Array<number | 'gap'> {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1])
  const pages = [...wanted]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b)

  const items: Array<number | 'gap'> = []
  for (const [index, n] of pages.entries()) {
    if (index > 0 && n - (pages[index - 1] ?? 0) > 1) items.push('gap')
    items.push(n)
  }
  return items
}
