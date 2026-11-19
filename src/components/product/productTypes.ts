// Tipos do card e da página de produto + a lista de pedaleiras do filtro.
// São o contrato que `server/queries/storefrontQueries.ts` entrega para os
// componentes de produto (nada aqui vem de dados de exemplo).

export type ProductKind = 'PRESET' | 'IR' | 'CAPTURE'

// O que o card de produto precisa (serializável, seguro pro client).
export type ProductCardData = {
  slug: string
  // Nome de exibição da pedaleira ("LINE 6 HELIX") e a marca usada no filtro.
  device: string
  brand: string
  kind: ProductKind
  title: string
  description: string
  priceCents: number // 0 = grátis
  compareAtCents?: number // preço "de" riscado, quando há desconto
  founder?: boolean // vendedor do Programa Fundador
  sellerName?: string // nome de exibição do produtor
  sellerSlug?: string // leva o nome do produtor à página dele (/stores/<slug>)
  coverUrl?: string // capa enviada pelo vendedor (bucket público)
}

export type ProductReview = {
  id: string
  name: string
  rating: number
  date: string // ISO
  text: string
}

export type ProductSeller = {
  name: string
  slug: string
  since: number
  packCount: number
  devices: string
  bio: string
  social: { network: 'instagram' | 'youtube' | 'tiktok' | 'spotify'; href: string }[]
}

export type ProductDetail = ProductCardData & {
  about: string[]
  includes: string[]
  rating: { average: number; count: number; distribution: number[] } // 5★..1★
  reviews: ProductReview[]
  seller: ProductSeller
  video?: { id: string }
  // Ficha técnica. Firmware vazio = "informado pelo vendedor".
  specs: { device: string; firmware?: string; files?: string; format?: string }
}

export const PEDALBOARD_BRANDS = [
  'LINE 6',
  'KEMPER',
  'BOSS',
  'FRACTAL',
  'MOOER',
  'VALETON',
  'M-VAVE',
  'ZOOM',
] as const

export function discountPercent(product: ProductCardData) {
  if (!product.compareAtCents || product.compareAtCents <= product.priceCents) return 0
  return Math.round((1 - product.priceCents / product.compareAtCents) * 100)
}
