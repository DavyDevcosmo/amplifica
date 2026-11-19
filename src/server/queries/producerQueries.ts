import 'server-only'
import type { ProductCardData, ProductSeller } from '@/components/product/productTypes'
import { r2Enabled } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { publicUrlFor } from '@/lib/r2'
import {
  cardSelect,
  LIVE_PRODUCT,
  socialLinks,
  toCard,
} from '@/server/queries/storefrontQueries'

// Produtores na loja pública: vendedor ativo com ao menos um produto no ar.
// Quem tem mais produtos vem primeiro.

export type ProducerCardData = {
  slug: string
  name: string
  avatarUrl?: string
  productCount: number
}

export type ProducerProfile = ProducerCardData & {
  coverUrl?: string
  bio: string
  city: string
  devices: string
  founder: boolean
  since: number
  social: ProductSeller['social']
  products: ProductCardData[]
}

const LIVE_COUNT = {
  where: { status: 'PUBLISHED', liveRevisionId: { not: null } },
} as const

// A foto do produtor é a da conta (`user.image`, enviada em /seller/profile ou
// vinda do Google). `avatarKey` do perfil fica como reserva para dados antigos.
function avatarUrlOf(row: {
  avatarKey: string | null
  user: { image: string | null }
}): string | undefined {
  if (row.user.image) return row.user.image
  return r2Enabled && row.avatarKey ? publicUrlFor(row.avatarKey) : undefined
}

/** Todos os produtores com produto publicado, do que tem mais produtos ao que tem menos. */
export async function getPublicProducers(): Promise<ProducerCardData[]> {
  const rows = await prisma.sellerProfile.findMany({
    where: { status: 'ACTIVE', products: { some: LIVE_PRODUCT } },
    select: {
      slug: true,
      displayName: true,
      avatarKey: true,
      user: { select: { image: true } },
      _count: { select: { products: LIVE_COUNT } },
    },
  })
  return rows
    .map((row) => ({
      slug: row.slug,
      name: row.displayName,
      avatarUrl: avatarUrlOf(row),
      productCount: row._count.products,
    }))
    .sort(
      (a, b) =>
        b.productCount - a.productCount || a.name.localeCompare(b.name, 'pt-BR'),
    )
}

/** Perfil público de um produtor com os produtos no ar; `null` se não existe ou está suspenso. */
export async function getPublicProducerProfile(
  slug: string,
): Promise<ProducerProfile | null> {
  const row = await prisma.sellerProfile.findFirst({
    where: { slug, status: 'ACTIVE' },
    select: {
      slug: true,
      displayName: true,
      avatarKey: true,
      coverKey: true,
      user: { select: { image: true } },
      bio: true,
      city: true,
      devices: true,
      instagram: true,
      youtube: true,
      tiktok: true,
      spotifyUrl: true,
      isFounder: true,
      createdAt: true,
      products: {
        where: LIVE_PRODUCT,
        orderBy: { publishedAt: 'desc' },
        select: cardSelect,
      },
    },
  })
  if (!row) return null

  return {
    slug: row.slug,
    name: row.displayName,
    avatarUrl: avatarUrlOf(row),
    coverUrl: r2Enabled && row.coverKey ? publicUrlFor(row.coverKey) : undefined,
    productCount: row.products.length,
    bio: row.bio ?? '',
    city: row.city ?? '',
    devices: row.devices.join(', '),
    founder: row.isFounder,
    since: row.createdAt.getFullYear(),
    social: socialLinks(row),
    // A página inteira já é do produtor: os cards não repetem "por {ele}".
    products: row.products.map((product) => ({
      ...toCard(product),
      sellerName: undefined,
      sellerSlug: undefined,
    })),
  }
}
