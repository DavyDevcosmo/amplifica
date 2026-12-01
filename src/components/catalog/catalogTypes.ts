// O que o card do catálogo precisa (serializável, seguro pro client). É o
// contrato que `server/queries/catalogQueries.ts` entrega aos componentes.
export type CatalogCardData = {
  id: string
  slug: string
  title: string
  description?: string // resumo curto
  priceCents: number // 0 = grátis
  device: string // '' quando a pedaleira não tem nome de exibição
  moreDevices: number // quantas outras pedaleiras além de `device`
  seller: string
  sellerSlug: string
  sellerCity?: string
  sellerAvatarUrl?: string // página do produtor: /stores/<slug>
  kind: 'PRESET' | 'IR' | 'CAPTURE' // primeiro tipo do produto
  founder?: boolean // produtor do Programa Fundador
  coverUrl?: string
}
