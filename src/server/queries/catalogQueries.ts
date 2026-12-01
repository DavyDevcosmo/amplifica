import 'server-only'
import type { CatalogCardData } from '@/components/catalog/catalogTypes'
import type { ProductType } from '@/generated/prisma/enums'
import { imageUrlFor } from '@/lib/images'
import { prisma } from '@/lib/prisma'
import {
  CATALOG_DEVICES,
  type CatalogFilters,
  type CatalogType,
} from '@/schemas/catalogSchema'
import {
  applyCatalogFilters,
  type CatalogResult,
  type CatalogRow,
  normalizeSearch,
} from '@/server/queries/catalogFilters'
import {
  avatarUrlOf,
  coverFile,
  LIVE_PRODUCT,
} from '@/server/queries/storefrontQueries'

// Catálogo público (/products): só produto PUBLICADO de vendedor ativo, na
// versão no ar. Os filtros, as contagens e a paginação são calculados em
// `catalogFilters.ts` a partir desta leitura enxuta.

const TYPE_OF: Partial<Record<ProductType, CatalogType>> = {
  PRESET: 'preset',
  IR: 'ir',
  CAPTURE: 'capture',
}

// Pedaleira de exibição no card: a primeira compatível que tem tag no filtro.
const LABEL_OF = new Map<string, string>(
  CATALOG_DEVICES.map((entry) => [entry.device, entry.label]),
)

const KIND_OF: Record<CatalogType, CatalogCardData['kind']> = {
  preset: 'PRESET',
  ir: 'IR',
  capture: 'CAPTURE',
}

export type CatalogPageData = {
  items: CatalogCardData[]
  total: number
  page: number
  pageCount: number
  facets: CatalogResult['facets']
  // Nenhum produto publicado na loja inteira (estado "primeiros timbres").
  storeEmpty: boolean
}

function typesOf(row: {
  kinds: ProductType[]
  productType: ProductType
}): CatalogType[] {
  const source = row.kinds.length > 0 ? row.kinds : [row.productType]
  const types = source.flatMap((kind) => TYPE_OF[kind] ?? [])
  // Tipo sem filtro (MIDI, bundle, outro) aparece como preset, igual ao card.
  return types.length > 0 ? types : ['preset']
}

function toCard(row: CatalogRow): CatalogCardData {
  const labelled = row.devices.flatMap((device) => LABEL_OF.get(device) ?? [])
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    priceCents: row.priceCents,
    device: labelled[0] ?? '',
    moreDevices: Math.max(0, labelled.length - 1),
    seller: row.seller,
    sellerSlug: row.sellerSlug,
    sellerCity: row.sellerCity,
    sellerAvatarUrl: row.sellerAvatarUrl,
    kind: KIND_OF[row.types[0] ?? 'preset'],
    founder: row.founder,
    coverUrl: row.coverUrl,
  }
}

export async function getCatalogPage(
  filters: CatalogFilters,
): Promise<CatalogPageData> {
  const products = await prisma.product.findMany({
    where: LIVE_PRODUCT,
    orderBy: { publishedAt: 'desc' },
    select: {
      id: true,
      slug: true,
      title: true,
      shortDescription: true,
      priceCents: true,
      productType: true,
      kinds: true,
      compatibility: true,
      seller: {
        select: {
          displayName: true,
          isFounder: true,
          slug: true,
          city: true,
          avatarKey: true,
          user: { select: { image: true } },
        },
      },
      liveRevision: { select: { styles: true, files: coverFile } },
    },
  })

  const rows: CatalogRow[] = products.map((product) => {
    const key = product.liveRevision?.files[0]?.r2Key
    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      description: product.shortDescription,
      priceCents: product.priceCents,
      types: typesOf(product),
      devices: product.compatibility,
      styles: product.liveRevision?.styles ?? [],
      seller: product.seller.displayName,
      sellerSlug: product.seller.slug,
      sellerCity: product.seller.city ?? undefined,
      sellerAvatarUrl: avatarUrlOf(product.seller),
      founder: product.seller.isFounder,
      search: normalizeSearch(
        `${product.title} ${product.shortDescription} ${product.seller.displayName}`,
      ),
      coverUrl: imageUrlFor(key, 'productCover'),
    }
  })

  const result = applyCatalogFilters(rows, filters)
  return {
    items: result.items.map(toCard),
    total: result.total,
    page: result.page,
    pageCount: result.pageCount,
    facets: result.facets,
    storeEmpty: rows.length === 0,
  }
}
