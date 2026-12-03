import 'server-only'
import type {
  ProductCardData,
  ProductDetail,
  ProductKind,
  ProductSeller,
} from '@/components/product/productTypes'
import type { Prisma } from '@/generated/prisma/client'
import type { Device } from '@/generated/prisma/enums'
import { imageUrlFor } from '@/lib/images'
import { prisma } from '@/lib/prisma'
import { CATALOG_DEVICES } from '@/schemas/catalogSchema'
import { youtubeVideoId } from '@/schemas/productSchema'

// Leitura da loja pública: só produto PUBLICADO (aprovado pelo admin), de
// vendedor ativo. O que aparece é a versão no ar (`liveRevision`).

export const LIVE_PRODUCT = {
  status: 'PUBLISHED',
  liveRevisionId: { not: null },
  seller: { status: 'ACTIVE' },
} satisfies Prisma.ProductWhereInput

// Nome da pedaleira no card e a marca usada no filtro da home. Marca vazia =
// só aparece em "Todas".
const DEVICES: Record<Device, { device: string; brand: string }> = {
  KEMPER: { device: 'KEMPER', brand: 'KEMPER' },
  LINE6_HELIX: { device: 'LINE 6 HELIX', brand: 'LINE 6' },
  QUAD_CORTEX: { device: 'QUAD CORTEX', brand: '' },
  TONEX: { device: 'TONEX', brand: '' },
  NEURAL_DSP_PLUGIN: { device: 'NEURAL DSP', brand: '' },
  FRACTAL: { device: 'FRACTAL', brand: 'FRACTAL' },
  BOSS: { device: 'BOSS', brand: 'BOSS' },
  HEADRUSH: { device: 'HEADRUSH', brand: '' },
  ZOOM: { device: 'ZOOM', brand: '' },
  NUX: { device: 'NUX', brand: '' },
  MOOER: { device: 'MOOER', brand: '' },
  VALETON: { device: 'VALETON', brand: '' },
  UNIVERSAL_IR: { device: 'UNIVERSAL IR', brand: '' },
  OTHER: { device: '', brand: '' },
}

export const coverFile = {
  where: { kind: 'COVER_IMAGE' },
  select: { r2Key: true },
  take: 1,
} as const satisfies Prisma.ProductRevision$filesArgs

export const cardSelect = {
  slug: true,
  title: true,
  shortDescription: true,
  description: true,
  priceCents: true,
  productType: true,
  kinds: true,
  compatibility: true,
  seller: {
    select: {
      isFounder: true,
      displayName: true,
      slug: true,
      city: true,
      avatarKey: true,
      user: { select: { image: true } },
    },
  },
  liveRevision: { select: { files: coverFile } },
} satisfies Prisma.ProductSelect

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>

function kindOf(row: Pick<CardRow, 'kinds' | 'productType'>): ProductKind {
  const kind = row.kinds[0] ?? row.productType
  if (kind === 'IR' || kind === 'CAPTURE') return kind
  return 'PRESET'
}

function coverUrlOf(row: Pick<CardRow, 'liveRevision'>): string | undefined {
  const key = row.liveRevision?.files[0]?.r2Key
  return imageUrlFor(key, 'productCover')
}

// A foto do produtor é a da conta (`user.image`, enviada em /seller/profile ou
// vinda do Google). `avatarKey` do perfil fica como reserva para dados antigos.
export function avatarUrlOf(row: {
  avatarKey?: string | null
  user?: { image: string | null } | null
}): string | undefined {
  if (row.user?.image) return row.user.image
  return imageUrlFor(row.avatarKey, 'avatar')
}

export function toCard(row: CardRow): ProductCardData {
  const first = row.compatibility[0] ?? 'OTHER'
  const { device, brand } = DEVICES[first]
  return {
    slug: row.slug,
    device,
    brand,
    deviceSlug: CATALOG_DEVICES.find((entry) => entry.device === first)?.slug,
    kind: kindOf(row),
    title: row.title,
    description: row.shortDescription || row.description,
    priceCents: row.priceCents,
    founder: row.seller.isFounder,
    sellerName: row.seller.displayName,
    sellerSlug: row.seller.slug,
    sellerCity: row.seller.city ?? undefined,
    sellerAvatarUrl: avatarUrlOf(row.seller),
    coverUrl: coverUrlOf(row),
  }
}

/** Produtos publicados mais recentes, para a vitrine da home. */
export async function getPublishedProducts(limit = 8): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: LIVE_PRODUCT,
    orderBy: { publishedAt: 'desc' },
    take: limit,
    select: cardSelect,
  })
  return rows.map(toCard)
}

/** Cards dos produtos publicados com estes slugs (carrinho local). Slug fora do ar some. */
export async function getPublishedCardsBySlugs(
  slugs: string[],
): Promise<ProductCardData[]> {
  if (slugs.length === 0) return []
  const rows = await prisma.product.findMany({
    where: { ...LIVE_PRODUCT, slug: { in: slugs } },
    select: cardSelect,
  })
  return rows.map(toCard)
}

/** Outros produtos publicados; os da mesma pedaleira primeiro. */
export async function getRelatedPublishedProducts(
  product: Pick<ProductCardData, 'slug' | 'brand'>,
  limit = 4,
): Promise<ProductCardData[]> {
  const rows = await prisma.product.findMany({
    where: { ...LIVE_PRODUCT, slug: { not: product.slug } },
    orderBy: { publishedAt: 'desc' },
    take: 12,
    select: cardSelect,
  })
  const cards = rows.map(toCard)
  const sameBrand = cards.filter(
    (card) => card.brand !== '' && card.brand === product.brand,
  )
  const rest = cards.filter((card) => !sameBrand.includes(card))
  return [...sameBrand, ...rest].slice(0, limit)
}

type SocialLink = ProductSeller['social'][number]

export function socialLinks(seller: {
  instagram: string | null
  youtube: string | null
  tiktok: string | null
  spotifyUrl: string | null
}): SocialLink[] {
  const links: SocialLink[] = []
  if (seller.instagram) {
    links.push({
      network: 'instagram',
      href: `https://www.instagram.com/${seller.instagram}`,
    })
  }
  if (seller.youtube) {
    links.push({
      network: 'youtube',
      href: `https://www.youtube.com/@${seller.youtube}`,
    })
  }
  if (seller.tiktok) {
    links.push({ network: 'tiktok', href: `https://www.tiktok.com/@${seller.tiktok}` })
  }
  if (seller.spotifyUrl) links.push({ network: 'spotify', href: seller.spotifyUrl })
  return links
}

// "plexi.hlx" -> ".hlx"; sem extensão não entra na lista.
function extensionsOf(fileNames: string[]): string {
  const extensions = new Set<string>()
  for (const name of fileNames) {
    const dot = name.lastIndexOf('.')
    if (dot > 0) extensions.add(name.slice(dot).toLowerCase())
  }
  return [...extensions].join(' · ')
}

// "Davy Cosmo Silva" -> "Davy S.": o sobrenome inteiro não vai para a loja.
function publicName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0] ?? ''
  const last = words.length > 1 ? words.at(-1) : undefined
  return last ? `${first} ${last[0]?.toUpperCase()}.` : first
}

function videoOf(youtubeUrl: string | null | undefined) {
  const id = youtubeUrl ? youtubeVideoId(youtubeUrl) : null
  return id ? { id } : undefined
}

/**
 * Produto publicado pelo slug, no formato da página de produto. Avaliações
 * ainda não existem (zero, sem nota); nada aqui é inventado.
 */
export async function getPublishedProductDetail(
  slug: string,
): Promise<ProductDetail | null> {
  const row = await prisma.product.findFirst({
    where: { ...LIVE_PRODUCT, slug },
    select: {
      ...cardSelect,
      id: true,
      firmware: true,
      reviews: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          rating: true,
          text: true,
          createdAt: true,
          user: { select: { name: true } },
        },
      },
      liveRevision: {
        select: {
          includes: true,
          youtubeUrl: true,
          files: { select: { kind: true, fileName: true, r2Key: true } },
        },
      },
      seller: {
        select: {
          isFounder: true,
          slug: true,
          displayName: true,
          city: true,
          avatarKey: true,
          user: { select: { image: true } },
          bio: true,
          devices: true,
          createdAt: true,
          instagram: true,
          youtube: true,
          tiktok: true,
          spotifyUrl: true,
          _count: { select: { products: { where: { status: 'PUBLISHED' } } } },
        },
      },
    },
  })
  if (!row) return null

  const files = row.liveRevision?.files ?? []
  const cover = files.find((file) => file.kind === 'COVER_IMAGE')
  const deliverables = files.filter((file) => file.kind === 'DELIVERABLE')
  const card = toCard({
    ...row,
    liveRevision: { files: cover ? [{ r2Key: cover.r2Key }] : [] },
  })
  const { seller } = row

  // Média e distribuição vêm de todas as notas; a lista mostra as 50 mais novas.
  const grouped = await prisma.productReview.groupBy({
    by: ['rating'],
    where: { productId: row.id },
    _count: { _all: true },
  })
  const distribution = [5, 4, 3, 2, 1].map(
    (stars) => grouped.find((group) => group.rating === stars)?._count._all ?? 0,
  )
  const count = distribution.reduce((sum, amount) => sum + amount, 0)
  const total = distribution.reduce(
    (sum, amount, index) => sum + amount * (5 - index),
    0,
  )

  return {
    ...card,
    id: row.id,
    about: row.description
      .split(/\n{2,}/)
      .filter((paragraph) => paragraph.trim() !== ''),
    includes: row.liveRevision?.includes ?? [],
    rating: { average: count ? total / count : 0, count, distribution },
    reviews: row.reviews.map((review) => ({
      id: review.id,
      name: publicName(review.user.name),
      rating: review.rating,
      date: review.createdAt.toISOString(),
      text: review.text,
    })),
    video: videoOf(row.liveRevision?.youtubeUrl),
    seller: {
      name: seller.displayName,
      slug: seller.slug,
      avatarUrl: avatarUrlOf(seller),
      since: seller.createdAt.getFullYear(),
      packCount: seller._count.products,
      devices: seller.devices.join(', '),
      bio: seller.bio ?? '',
      social: socialLinks(seller),
    },
    specs: {
      device: card.device,
      firmware: row.firmware?.trim() || undefined,
      files: deliverables.length > 0 ? String(deliverables.length) : undefined,
      format: extensionsOf(deliverables.map((file) => file.fileName)) || undefined,
    },
  }
}
