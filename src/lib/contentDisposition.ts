/**
 * Cabeçalho `Content-Disposition` de download com o nome original do arquivo.
 * `filename` leva uma versão só ASCII (aspas, barra invertida e qualquer
 * caractere fora do ASCII imprimível viram `_`) para navegadores antigos;
 * `filename*` (RFC 5987) leva o nome exato, codificado em UTF-8.
 */
export function contentDisposition(fileName: string): string {
  const name = fileName.trim() || 'arquivo'
  const ascii = name.replace(/["\\]|[^\x20-\x7e]/g, '_')
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}
