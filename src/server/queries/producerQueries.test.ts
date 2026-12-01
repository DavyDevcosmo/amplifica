import { beforeEach, describe, expect, test, vi } from 'vitest'

const findMany = vi.fn()
const findFirst = vi.fn()
const flags = { r2Enabled: true, cloudinaryEnabled: true }

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: { sellerProfile: { findMany, findFirst } },
}))
vi.mock('@/lib/env', () => ({
  env: {},
  get r2Enabled() {
    return flags.r2Enabled
  },
  get cloudinaryEnabled() {
    return flags.cloudinaryEnabled
  },
}))
vi.mock('@/lib/cloudinary', () => ({
  cloudinaryUrl: (id: string, t: string) => `https://res.test/${t}/${id}`,
}))
vi.mock('@/lib/r2', () => ({
  publicUrlFor: (key: string) => `https://cdn.test/${key}`,
}))

const { getPublicProducers, getPublicProducerProfile } = await import(
  './producerQueries'
)
const { cardSelect, LIVE_PRODUCT } = await import('./storefrontQueries')

const GOOGLE_PHOTO = 'https://lh3.googleusercontent.com/davi.jpg'

function producerRow(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'davi',
    displayName: 'Davi Timbres',
    avatarKey: 'avatars/davi.webp',
    user: { image: null },
    _count: { products: 2 },
    ...overrides,
  }
}

function productRow(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'plexi',
    title: 'Plexi 68',
    shortDescription: 'Curta',
    description: 'Longa',
    priceCents: 2990,
    productType: 'PRESET',
    kinds: ['PRESET'],
    compatibility: ['LINE6_HELIX'],
    seller: { isFounder: true, displayName: 'Davi Timbres', slug: 'davi' },
    liveRevision: { files: [{ r2Key: 'covers/a.webp' }] },
    ...overrides,
  }
}

function profileRow(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'davi',
    displayName: 'Davi Timbres',
    avatarKey: 'avatars/davi.webp',
    coverKey: 'seller-covers/s1/capa.webp',
    user: { image: null },
    bio: 'Timbres de palco',
    city: 'Recife',
    devices: ['Helix', 'Kemper'],
    instagram: null,
    youtube: null,
    tiktok: null,
    spotifyUrl: null,
    isFounder: true,
    createdAt: new Date('2025-03-10T12:00:00Z'),
    products: [productRow()],
    ...overrides,
  }
}

beforeEach(() => {
  findMany.mockReset()
  findFirst.mockReset()
  flags.r2Enabled = true
})

describe('getPublicProducers', () => {
  test('filtra vendedor ACTIVE com produto no ar e conta só produtos publicados', async () => {
    findMany.mockResolvedValue([])
    await getPublicProducers()

    const args = findMany.mock.calls[0][0]
    expect(args.where).toEqual({ status: 'ACTIVE', products: { some: LIVE_PRODUCT } })
    expect(args.select._count.select.products.where).toEqual({
      status: 'PUBLISHED',
      liveRevisionId: { not: null },
    })
    expect(args.select.user).toEqual({ select: { image: true } })
  })

  test('mapeia slug, nome, contagem e avatar (reserva: avatarKey no R2)', async () => {
    findMany.mockResolvedValue([producerRow()])
    expect(await getPublicProducers()).toEqual([
      {
        slug: 'davi',
        name: 'Davi Timbres',
        avatarUrl: 'https://cdn.test/avatars/davi.webp',
        productCount: 2,
      },
    ])
  })

  test('foto da conta (user.image) tem prioridade sobre avatarKey', async () => {
    findMany.mockResolvedValue([producerRow({ user: { image: GOOGLE_PHOTO } })])
    const [p] = await getPublicProducers()
    expect(p.avatarUrl).toBe(GOOGLE_PHOTO)
  })

  test('foto da conta aparece mesmo sem R2 configurado', async () => {
    flags.r2Enabled = false
    findMany.mockResolvedValue([producerRow({ user: { image: GOOGLE_PHOTO } })])
    const [p] = await getPublicProducers()
    expect(p.avatarUrl).toBe(GOOGLE_PHOTO)
  })

  test('ordena por quantidade de produtos desc', async () => {
    findMany.mockResolvedValue([
      producerRow({ slug: 'a', displayName: 'A', _count: { products: 1 } }),
      producerRow({ slug: 'b', displayName: 'B', _count: { products: 5 } }),
      producerRow({ slug: 'c', displayName: 'C', _count: { products: 3 } }),
    ])
    const out = await getPublicProducers()
    expect(out.map((p) => p.slug)).toEqual(['b', 'c', 'a'])
  })

  test('empate desempata por nome em pt-BR (acento não joga pro fim)', async () => {
    findMany.mockResolvedValue([
      producerRow({ slug: 'z', displayName: 'Zeca', _count: { products: 2 } }),
      producerRow({ slug: 'e', displayName: 'Érico', _count: { products: 2 } }),
      producerRow({ slug: 'a', displayName: 'Ana', _count: { products: 2 } }),
    ])
    const out = await getPublicProducers()
    expect(out.map((p) => p.name)).toEqual(['Ana', 'Érico', 'Zeca'])
  })

  test('sem R2 e sem foto da conta o avatar é undefined mesmo com avatarKey', async () => {
    flags.r2Enabled = false
    findMany.mockResolvedValue([producerRow()])
    const [p] = await getPublicProducers()
    expect(p.avatarUrl).toBeUndefined()
  })

  test('sem foto da conta e sem avatarKey o avatar é undefined', async () => {
    findMany.mockResolvedValue([producerRow({ avatarKey: null })])
    const [p] = await getPublicProducers()
    expect(p.avatarUrl).toBeUndefined()
  })

  test('sem produtores devolve lista vazia', async () => {
    findMany.mockResolvedValue([])
    expect(await getPublicProducers()).toEqual([])
  })
})

describe('getPublicProducerProfile', () => {
  test('consulta por slug só de vendedor ACTIVE, com produtos no ar do mais novo ao mais antigo', async () => {
    findFirst.mockResolvedValue(null)
    await getPublicProducerProfile('davi')

    const args = findFirst.mock.calls[0][0]
    expect(args.where).toEqual({ slug: 'davi', status: 'ACTIVE' })
    expect(args.select.products).toEqual({
      where: LIVE_PRODUCT,
      orderBy: { publishedAt: 'desc' },
      select: cardSelect,
    })
    expect(args.select).toMatchObject({
      coverKey: true,
      user: { select: { image: true } },
      instagram: true,
      youtube: true,
      tiktok: true,
      spotifyUrl: true,
    })
  })

  test('inexistente ou suspenso (nada encontrado) devolve null', async () => {
    findFirst.mockResolvedValue(null)
    expect(await getPublicProducerProfile('nada')).toBeNull()
  })

  test('monta o perfil completo', async () => {
    findFirst.mockResolvedValue(profileRow())
    const profile = await getPublicProducerProfile('davi')

    expect(profile).toMatchObject({
      slug: 'davi',
      name: 'Davi Timbres',
      avatarUrl: 'https://cdn.test/avatars/davi.webp',
      coverUrl: 'https://cdn.test/seller-covers/s1/capa.webp',
      productCount: 1,
      bio: 'Timbres de palco',
      city: 'Recife',
      devices: 'Helix, Kemper',
      founder: true,
      since: 2025,
      social: [],
    })
    expect(profile?.products).toEqual([
      {
        slug: 'plexi',
        device: 'LINE 6 HELIX',
        brand: 'LINE 6',
        deviceSlug: 'helix',
        kind: 'PRESET',
        title: 'Plexi 68',
        description: 'Curta',
        priceCents: 2990,
        founder: true,
        coverUrl: 'https://cdn.test/covers/a.webp',
      },
    ])
  })

  test('cards do perfil não repetem o nome nem o link do produtor', async () => {
    findFirst.mockResolvedValue(profileRow())
    const [card] = (await getPublicProducerProfile('davi'))?.products ?? []
    expect(card.sellerName).toBeUndefined()
    expect(card.sellerSlug).toBeUndefined()
  })

  test('redes preenchidas viram links, na ordem instagram/youtube/tiktok/spotify', async () => {
    findFirst.mockResolvedValue(
      profileRow({
        instagram: 'davi.tone',
        youtube: 'davitimbres',
        tiktok: 'davi_tone',
        spotifyUrl: 'https://open.spotify.com/artist/123',
      }),
    )
    const profile = await getPublicProducerProfile('davi')
    expect(profile?.social).toEqual([
      { network: 'instagram', href: 'https://www.instagram.com/davi.tone' },
      { network: 'youtube', href: 'https://www.youtube.com/@davitimbres' },
      { network: 'tiktok', href: 'https://www.tiktok.com/@davi_tone' },
      { network: 'spotify', href: 'https://open.spotify.com/artist/123' },
    ])
  })

  test('só as redes preenchidas entram', async () => {
    findFirst.mockResolvedValue(profileRow({ tiktok: 'davi_tone' }))
    const profile = await getPublicProducerProfile('davi')
    expect(profile?.social).toEqual([
      { network: 'tiktok', href: 'https://www.tiktok.com/@davi_tone' },
    ])
  })

  test('productCount acompanha os produtos no ar', async () => {
    findFirst.mockResolvedValue(
      profileRow({
        products: [productRow({ slug: 'a' }), productRow({ slug: 'b' })],
      }),
    )
    const profile = await getPublicProducerProfile('davi')
    expect(profile?.productCount).toBe(2)
    expect(profile?.products.map((p) => p.slug)).toEqual(['a', 'b'])
  })

  test('bio, cidade e pedaleiras nulas/vazias viram string vazia', async () => {
    findFirst.mockResolvedValue(profileRow({ bio: null, city: null, devices: [] }))
    const profile = await getPublicProducerProfile('davi')
    expect(profile).toMatchObject({ bio: '', city: '', devices: '' })
  })

  test('foto da conta (user.image) tem prioridade sobre avatarKey', async () => {
    findFirst.mockResolvedValue(profileRow({ user: { image: GOOGLE_PHOTO } }))
    expect((await getPublicProducerProfile('davi'))?.avatarUrl).toBe(GOOGLE_PHOTO)
  })

  test('sem R2: avatar por avatarKey e capa ficam undefined', async () => {
    flags.r2Enabled = false
    findFirst.mockResolvedValue(profileRow())
    const profile = await getPublicProducerProfile('davi')
    expect(profile?.avatarUrl).toBeUndefined()
    expect(profile?.coverUrl).toBeUndefined()
  })

  test('sem foto da conta e sem avatarKey o avatar é undefined', async () => {
    findFirst.mockResolvedValue(profileRow({ avatarKey: null }))
    expect((await getPublicProducerProfile('davi'))?.avatarUrl).toBeUndefined()
  })

  test('capa no Cloudinary sai com a variante sellerCover', async () => {
    const id = 'amplifica/seller-covers/s1/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b'
    findFirst.mockResolvedValue(profileRow({ coverKey: id }))
    expect((await getPublicProducerProfile('davi'))?.coverUrl).toBe(
      `https://res.test/c_fill,g_auto,w_2400,h_750/f_auto,q_auto/${id}`,
    )
  })

  test('sem coverKey a capa é undefined', async () => {
    findFirst.mockResolvedValue(profileRow({ coverKey: null }))
    expect((await getPublicProducerProfile('davi'))?.coverUrl).toBeUndefined()
  })
})
