import * as z from 'zod'
import type { Device } from '@/generated/prisma/enums'
import { STYLE_OPTIONS } from '@/schemas/productSchema'

// Filtros do catálogo (/products). A URL é o estado: tudo vem de searchParams,
// então qualquer valor desconhecido (link velho, edição na mão) cai no padrão
// em vez de quebrar a página.

export const CATALOG_PAGE_SIZE = 20

// Pedaleira do filtro: o slug vai na URL, `device` é o valor do banco. `OTHER`
// não tem tag (só aparece em "Todas as pedaleiras").
export const CATALOG_DEVICES = [
  { slug: 'helix', device: 'LINE6_HELIX', label: 'Helix' },
  { slug: 'kemper', device: 'KEMPER', label: 'Kemper' },
  { slug: 'quad-cortex', device: 'QUAD_CORTEX', label: 'Quad Cortex' },
  { slug: 'tonex', device: 'TONEX', label: 'ToneX' },
  { slug: 'fractal', device: 'FRACTAL', label: 'Fractal' },
  { slug: 'boss', device: 'BOSS', label: 'Boss' },
  { slug: 'headrush', device: 'HEADRUSH', label: 'HeadRush' },
  { slug: 'zoom', device: 'ZOOM', label: 'Zoom' },
  { slug: 'nux', device: 'NUX', label: 'NUX' },
  { slug: 'mooer', device: 'MOOER', label: 'Mooer' },
  { slug: 'valeton', device: 'VALETON', label: 'Valeton' },
  { slug: 'neural-dsp', device: 'NEURAL_DSP_PLUGIN', label: 'Neural DSP' },
  { slug: 'ir-universal', device: 'UNIVERSAL_IR', label: 'IR universal' },
] as const satisfies ReadonlyArray<{ slug: string; device: Device; label: string }>

export type CatalogDeviceSlug = (typeof CATALOG_DEVICES)[number]['slug']

export const CATALOG_TYPES = ['preset', 'ir', 'capture'] as const
export type CatalogType = (typeof CATALOG_TYPES)[number]

// Faixas de preço (em centavos, "até"): grátis é 0.
export const CATALOG_PRICES = {
  free: 0,
  u30: 3000,
  u60: 6000,
} as const
export type CatalogPrice = keyof typeof CATALOG_PRICES

export const CATALOG_SORTS = ['recent', 'low', 'high'] as const
export type CatalogSort = (typeof CATALOG_SORTS)[number]

const MAX_QUERY_LENGTH = 80
const MAX_PAGE = 500

export type CatalogFilters = {
  device?: CatalogDeviceSlug
  type?: CatalogType
  style?: (typeof STYLE_OPTIONS)[number]
  price?: CatalogPrice
  sort: CatalogSort
  q?: string
  page: number
}

const deviceSlugs = CATALOG_DEVICES.map((entry) => entry.slug) as [
  CatalogDeviceSlug,
  ...CatalogDeviceSlug[],
]

const paramsSchema = z.object({
  pedaleira: z.enum(deviceSlugs).optional().catch(undefined),
  tipo: z.enum(CATALOG_TYPES).optional().catch(undefined),
  estilo: z.enum(STYLE_OPTIONS).optional().catch(undefined),
  preco: z.enum(['free', 'u30', 'u60']).optional().catch(undefined),
  ordem: z.enum(CATALOG_SORTS).catch('recent'),
  q: z
    .string()
    .trim()
    .max(MAX_QUERY_LENGTH)
    .transform((value) => value || undefined)
    .optional()
    .catch(undefined),
  pagina: z.coerce.number().int().min(1).max(MAX_PAGE).catch(1),
})

type RawParams = Record<string, string | string[] | undefined>

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

/** searchParams da página -> filtros válidos (nunca lança). */
export function parseCatalogParams(raw: RawParams): CatalogFilters {
  const parsed = paramsSchema.parse({
    pedaleira: first(raw.pedaleira),
    tipo: first(raw.tipo),
    estilo: first(raw.estilo),
    preco: first(raw.preco),
    ordem: first(raw.ordem),
    q: first(raw.q),
    pagina: first(raw.pagina),
  })
  return {
    device: parsed.pedaleira,
    type: parsed.tipo,
    style: parsed.estilo,
    price: parsed.preco,
    sort: parsed.ordem,
    q: parsed.q,
    page: parsed.pagina,
  }
}

/**
 * Link do catálogo com os filtros atuais + uma mudança. Mudar um filtro
 * volta para a página 1; só `page` no patch mantém os filtros. Valores padrão
 * (ordem "recent", página 1) ficam de fora da URL.
 */
export function catalogHref(
  filters: CatalogFilters,
  patch: Partial<CatalogFilters> = {},
): string {
  const next: CatalogFilters = {
    ...filters,
    ...(Object.keys(patch).some((key) => key !== 'page') ? { page: 1 } : {}),
    ...patch,
  }
  const params = new URLSearchParams()
  if (next.device) params.set('pedaleira', next.device)
  if (next.type) params.set('tipo', next.type)
  if (next.style) params.set('estilo', next.style)
  if (next.price) params.set('preco', next.price)
  if (next.sort !== 'recent') params.set('ordem', next.sort)
  if (next.q) params.set('q', next.q)
  if (next.page > 1) params.set('pagina', String(next.page))
  const query = params.toString()
  return query ? `/products?${query}` : '/products'
}

/** Há algum filtro ligado (a ordem e a página não contam). */
export function hasActiveFilters(filters: CatalogFilters): boolean {
  return Boolean(
    filters.device || filters.type || filters.style || filters.price || filters.q,
  )
}
