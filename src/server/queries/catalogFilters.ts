import type { Device } from '@/generated/prisma/enums'
import {
  CATALOG_DEVICES,
  CATALOG_PAGE_SIZE,
  CATALOG_PRICES,
  CATALOG_TYPES,
  type CatalogDeviceSlug,
  type CatalogFilters,
  type CatalogPrice,
  type CatalogType,
} from '@/schemas/catalogSchema'
import { STYLE_OPTIONS } from '@/schemas/productSchema'

// Filtro, contagem e paginação do catálogo em memória. Funciona enquanto a
// loja tem algumas centenas de produtos publicados: uma leitura enxuta traz
// todos, e a página só renderiza 20. Passou disso, esta função vira SQL
// (where/orderBy/skip + groupBy) sem mudar quem a chama.

export type CatalogRow = {
  id: string
  slug: string
  title: string
  description?: string // resumo curto do card
  priceCents: number
  types: CatalogType[]
  devices: Device[]
  styles: string[]
  seller: string
  sellerSlug: string
  sellerCity?: string
  sellerAvatarUrl?: string
  founder?: boolean // produtor do Programa Fundador
  // título + resumo + vendedor, já sem acento e em minúsculas (busca).
  search: string
  coverUrl?: string
}

type Facet = 'device' | 'type' | 'style' | 'price'

export type CatalogFacets = {
  // '' = todas as opções (produtos que passam nos outros filtros).
  device: Record<CatalogDeviceSlug | '', number>
  type: Record<CatalogType | '', number>
  style: Record<string, number>
  price: Record<CatalogPrice | '', number>
}

export type CatalogResult = {
  items: CatalogRow[]
  total: number
  page: number
  pageCount: number
  facets: CatalogFacets
}

/** Minúsculas e sem acento: "Amplificação" casa com "amplificacao". */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

const DEVICE_OF_SLUG = new Map(
  CATALOG_DEVICES.map((entry) => [entry.slug, entry.device]),
)

function matches(row: CatalogRow, filters: CatalogFilters, skip?: Facet): boolean {
  if (filters.q && !row.search.includes(normalizeSearch(filters.q))) return false
  if (skip !== 'device' && filters.device) {
    const device = DEVICE_OF_SLUG.get(filters.device)
    if (!device || !row.devices.includes(device)) return false
  }
  if (skip !== 'type' && filters.type && !row.types.includes(filters.type)) return false
  if (skip !== 'style' && filters.style && !row.styles.includes(filters.style)) {
    return false
  }
  if (
    skip !== 'price' &&
    filters.price &&
    row.priceCents > CATALOG_PRICES[filters.price]
  ) {
    return false
  }
  return true
}

function sortRows(rows: CatalogRow[], sort: CatalogFilters['sort']): CatalogRow[] {
  // Array.sort é estável: em empate de preço, fica a ordem de entrada
  // (mais recentes primeiro).
  if (sort === 'low') return [...rows].sort((a, b) => a.priceCents - b.priceCents)
  if (sort === 'high') return [...rows].sort((a, b) => b.priceCents - a.priceCents)
  return rows
}

function facetsOf(rows: CatalogRow[], filters: CatalogFilters): CatalogFacets {
  const forDevice = rows.filter((row) => matches(row, filters, 'device'))
  const forType = rows.filter((row) => matches(row, filters, 'type'))
  const forStyle = rows.filter((row) => matches(row, filters, 'style'))
  const forPrice = rows.filter((row) => matches(row, filters, 'price'))

  return {
    device: {
      '': forDevice.length,
      ...Object.fromEntries(
        CATALOG_DEVICES.map((entry) => [
          entry.slug,
          forDevice.filter((row) => row.devices.includes(entry.device)).length,
        ]),
      ),
    } as CatalogFacets['device'],
    type: {
      '': forType.length,
      ...Object.fromEntries(
        CATALOG_TYPES.map((type) => [
          type,
          forType.filter((row) => row.types.includes(type)).length,
        ]),
      ),
    } as CatalogFacets['type'],
    style: {
      '': forStyle.length,
      ...Object.fromEntries(
        STYLE_OPTIONS.map((style) => [
          style,
          forStyle.filter((row) => row.styles.includes(style)).length,
        ]),
      ),
    },
    price: {
      '': forPrice.length,
      ...Object.fromEntries(
        (Object.keys(CATALOG_PRICES) as CatalogPrice[]).map((price) => [
          price,
          forPrice.filter((row) => row.priceCents <= CATALOG_PRICES[price]).length,
        ]),
      ),
    } as CatalogFacets['price'],
  }
}

/**
 * Aplica os filtros à lista de publicados (já em ordem de publicação, do mais
 * novo ao mais antigo) e devolve a página pedida mais as contagens de cada
 * opção dos menus. Página além do fim vira a última.
 */
export function applyCatalogFilters(
  rows: CatalogRow[],
  filters: CatalogFilters,
  pageSize = CATALOG_PAGE_SIZE,
): CatalogResult {
  const filtered = sortRows(
    rows.filter((row) => matches(row, filters)),
    filters.sort,
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const page = Math.min(filters.page, pageCount)
  const start = (page - 1) * pageSize

  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageCount,
    facets: facetsOf(rows, filters),
  }
}
