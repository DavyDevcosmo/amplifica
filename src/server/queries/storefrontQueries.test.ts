import { beforeEach, describe, expect, test, vi } from 'vitest'

const findMany = vi.fn()
const findFirst = vi.fn()
const groupBy = vi.fn()
const flags = { r2Enabled: true }

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: { product: { findMany, findFirst }, productReview: { groupBy } },
}))
vi.mock('@/lib/env', () => ({
  env: {},
  get r2Enabled() {
    return flags.r2Enabled
  },
  cloudinaryEnabled: true,
}))
vi.mock('@/lib/cloudinary', () => ({
  cloudinaryUrl: (id: string, t: string) => `https://res.test/${t}/${id}`,
}))
vi.mock('@/lib/r2', () => ({
  publicUrlFor: (key: string) => `https://cdn.test/${key}`,
}))

const {
  getPublishedCardsBySlugs,
  getPublishedProducts,
  getRelatedPublishedProducts,
  getPublishedProductDetail,
} = await import('./storefrontQueries')

const LIVE_WHERE = {
  status: 'PUBLISHED',
  liveRevisionId: { not: null },
  seller: { status: 'ACTIVE' },
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'plexi',
    title: 'Plexi 68',
    shortDescription: 'Curta',
    description: 'Longa',
    priceCents: 2990,
    productType: 'PRESET',
    kinds: ['PRESET'],
    compatibility: ['LINE6_HELIX'],
    seller: { isFounder: true, displayName: 'Davi Timbres', slug: 'davi-timbres' },
    liveRevision: { files: [{ r2Key: 'covers/a.webp' }] },
    ...overrides,
  }
}

beforeEach(() => {
  findMany.mockReset()
  findFirst.mockReset()
  groupBy.mockReset()
  groupBy.mockResolvedValue([])
  flags.r2Enabled = true
})

describe('getPublishedCardsBySlugs', () => {
  test('só os slugs pedidos, só produto no ar, e vazio não consulta o banco', async () => {
    findMany.mockResolvedValue([row()])

    const cards = await getPublishedCardsBySlugs(['plexi'])

    expect(findMany.mock.calls[0][0].where).toEqual({
      ...LIVE_WHERE,
      slug: { in: ['plexi'] },
    })
    expect(cards).toHaveLength(1)
    expect(cards[0]).toMatchObject({ slug: 'plexi', sellerName: 'Davi Timbres' })

    findMany.mockClear()
    expect(await getPublishedCardsBySlugs([])).toEqual([])
    expect(findMany).not.toHaveBeenCalled()
  })
})

describe('getPublishedProducts', () => {
  test('filtra só publicado com versão no ar e vendedor ativo, mais recentes primeiro', async () => {
    findMany.mockResolvedValue([])
    await getPublishedProducts(5)

    const args = findMany.mock.calls[0][0]
    expect(args.where).toEqual(LIVE_WHERE)
    expect(args.orderBy).toEqual({ publishedAt: 'desc' })
    expect(args.take).toBe(5)
  })

  test('limite padrão é 8', async () => {
    findMany.mockResolvedValue([])
    await getPublishedProducts()
    expect(findMany.mock.calls[0][0].take).toBe(8)
  })

  test('mapeia pedaleira, marca, tipo, descrição curta, fundador, produtor e capa', async () => {
    findMany.mockResolvedValue([row()])
    const [card] = await getPublishedProducts()

    expect(card).toStrictEqual({
      slug: 'plexi',
      device: 'LINE 6 HELIX',
      brand: 'LINE 6',
      deviceSlug: 'helix',
      kind: 'PRESET',
      title: 'Plexi 68',
      description: 'Curta',
      priceCents: 2990,
      founder: true,
      sellerName: 'Davi Timbres',
      sellerSlug: 'davi-timbres',
      sellerCity: undefined,
      sellerAvatarUrl: undefined,
      coverUrl: 'https://cdn.test/covers/a.webp',
    })
  })

  test('seleciona o nome de exibição do vendedor para o card', async () => {
    findMany.mockResolvedValue([])
    await getPublishedProducts()
    expect(findMany.mock.calls[0][0].select.seller).toEqual({
      select: {
        displayName: true,
        isFounder: true,
        slug: true,
        city: true,
        avatarKey: true,
        user: { select: { image: true } },
      },
    })
  })

  test('deviceSlug vem da primeira pedaleira do catálogo; sem pedaleira fica undefined', async () => {
    findMany.mockResolvedValue([
      row({ compatibility: ['LINE6_HELIX'] }),
      row({ compatibility: [] }),
      row({ compatibility: ['OTHER'] }),
    ])
    const cards = await getPublishedProducts()
    expect(cards.map((card) => card.deviceSlug)).toEqual([
      'helix',
      undefined,
      undefined,
    ])
  })

  test('compatibilidade vazia vira device e brand vazios', async () => {
    findMany.mockResolvedValue([row({ compatibility: [] })])
    const [card] = await getPublishedProducts()
    expect(card.device).toBe('')
    expect(card.brand).toBe('')
  })

  test('descrição curta vazia cai na descrição completa', async () => {
    findMany.mockResolvedValue([row({ shortDescription: '' })])
    const [card] = await getPublishedProducts()
    expect(card.description).toBe('Longa')
  })

  test.each([
    [['IR'], 'PRESET', 'IR'],
    [['CAPTURE'], 'PRESET', 'CAPTURE'],
    [['BUNDLE'], 'PRESET', 'PRESET'],
    [[], 'IR', 'IR'],
    [[], 'BUNDLE', 'PRESET'],
  ])('kinds %j + productType %s -> %s', async (kinds, productType, expected) => {
    findMany.mockResolvedValue([row({ kinds, productType })])
    const [card] = await getPublishedProducts()
    expect(card.kind).toBe(expected)
  })

  test('founder falso quando o vendedor não é fundador', async () => {
    findMany.mockResolvedValue([
      row({ seller: { isFounder: false, displayName: 'Davi Timbres' } }),
    ])
    const [card] = await getPublishedProducts()
    expect(card.founder).toBe(false)
  })

  test('sem R2 a capa é undefined mesmo com arquivo', async () => {
    flags.r2Enabled = false
    findMany.mockResolvedValue([row()])
    const [card] = await getPublishedProducts()
    expect(card.coverUrl).toBeUndefined()
  })

  test('capa no Cloudinary sai com a variante productCover', async () => {
    findMany.mockResolvedValue([
      row({
        liveRevision: {
          styles: [],
          files: [
            {
              r2Key: 'amplifica/products/p1/cover/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b',
            },
          ],
        },
      }),
    ])
    const [card] = await getPublishedProducts()
    expect(card.coverUrl).toBe(
      'https://res.test/c_limit,w_1200/f_auto,q_auto/amplifica/products/p1/cover/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b',
    )
  })

  test('sem arquivo de capa a capa é undefined', async () => {
    findMany.mockResolvedValue([row({ liveRevision: { files: [] } })])
    const [card] = await getPublishedProducts()
    expect(card.coverUrl).toBeUndefined()
  })
})

describe('getRelatedPublishedProducts', () => {
  test('exclui o próprio slug, aplica o filtro de vitrine e busca 12', async () => {
    findMany.mockResolvedValue([])
    await getRelatedPublishedProducts({ slug: 'plexi', brand: 'LINE 6' })

    const args = findMany.mock.calls[0][0]
    expect(args.where).toEqual({ ...LIVE_WHERE, slug: { not: 'plexi' } })
    expect(args.orderBy).toEqual({ publishedAt: 'desc' })
    expect(args.take).toBe(12)
  })

  test('mesma marca primeiro, mantendo a ordem, e respeita o limite', async () => {
    findMany.mockResolvedValue([
      row({ slug: 'a', compatibility: ['KEMPER'] }),
      row({ slug: 'b', compatibility: ['LINE6_HELIX'] }),
      row({ slug: 'c', compatibility: ['FRACTAL'] }),
      row({ slug: 'd', compatibility: ['LINE6_HELIX'] }),
    ])
    const out = await getRelatedPublishedProducts({ slug: 'x', brand: 'LINE 6' }, 3)
    expect(out.map((p) => p.slug)).toEqual(['b', 'd', 'a'])
  })

  test('marca vazia não agrupa com outros de marca vazia', async () => {
    findMany.mockResolvedValue([
      row({ slug: 'a', compatibility: ['KEMPER'] }),
      row({ slug: 'b', compatibility: [] }),
      row({ slug: 'c', compatibility: ['TONEX'] }),
    ])
    const out = await getRelatedPublishedProducts({ slug: 'x', brand: '' })
    expect(out.map((p) => p.slug)).toEqual(['a', 'b', 'c'])
  })

  test('limite padrão é 4', async () => {
    findMany.mockResolvedValue(
      Array.from({ length: 6 }, (_, i) => row({ slug: `p${i}` })),
    )
    const out = await getRelatedPublishedProducts({ slug: 'x', brand: '' })
    expect(out).toHaveLength(4)
  })
})

describe('getPublishedProductDetail', () => {
  function detailRow(overrides: Record<string, unknown> = {}) {
    return row({
      id: 'p1',
      reviews: [],
      description: 'Primeiro parágrafo.\n\nSegundo parágrafo.\n\n\n\nTerceiro.',
      liveRevision: {
        includes: ['Preset .hlx', 'IR'],
        files: [
          { kind: 'COVER_IMAGE', fileName: 'capa.webp', r2Key: 'covers/a.webp' },
          { kind: 'DELIVERABLE', fileName: 'plexi.hlx', r2Key: 'k1' },
          { kind: 'DELIVERABLE', fileName: 'ir.WAV', r2Key: 'k2' },
          { kind: 'DELIVERABLE', fileName: 'outro.hlx', r2Key: 'k3' },
          { kind: 'PREVIEW_AUDIO', fileName: 'demo.mp3', r2Key: 'k4' },
        ],
      },
      seller: {
        isFounder: true,
        slug: 'davi',
        displayName: 'Davi Timbres',
        bio: null,
        devices: ['Helix', 'Kemper'],
        createdAt: new Date('2025-03-10T12:00:00Z'),
        instagram: 'davi',
        youtube: 'davitv',
        tiktok: null,
        spotifyUrl: 'https://open.spotify.com/artist/1',
        _count: { products: 7 },
      },
      ...overrides,
    })
  }

  test('consulta por slug com o filtro de vitrine; inexistente devolve null', async () => {
    findFirst.mockResolvedValue(null)
    expect(await getPublishedProductDetail('nada')).toBeNull()
    expect(findFirst.mock.calls[0][0].where).toEqual({ ...LIVE_WHERE, slug: 'nada' })
  })

  test('conta só produtos PUBLICADOS do vendedor no packCount', async () => {
    findFirst.mockResolvedValue(detailRow())
    await getPublishedProductDetail('plexi')
    expect(
      findFirst.mock.calls[0][0].select.seller.select._count.select.products.where,
    ).toEqual({ status: 'PUBLISHED' })
  })

  test('a foto do produtor vem da imagem da conta; sem foto fica indefinida', async () => {
    const base = detailRow().seller
    findFirst.mockResolvedValue(
      detailRow({
        seller: { ...base, user: { image: 'https://res.cloudinary.com/x.jpg' } },
      }),
    )
    expect((await getPublishedProductDetail('plexi'))?.seller.avatarUrl).toBe(
      'https://res.cloudinary.com/x.jpg',
    )

    findFirst.mockResolvedValue(
      detailRow({ seller: { ...base, avatarKey: null, user: { image: null } } }),
    )
    expect((await getPublishedProductDetail('plexi'))?.seller.avatarUrl).toBeUndefined()
  })

  test('quebra a descrição em parágrafos e lê includes da versão no ar', async () => {
    findFirst.mockResolvedValue(detailRow())
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.about).toEqual([
      'Primeiro parágrafo.',
      'Segundo parágrafo.',
      'Terceiro.',
    ])
    expect(detail?.includes).toEqual(['Preset .hlx', 'IR'])
  })

  test('sem avaliações: média 0, contagem 0 e lista vazia', async () => {
    findFirst.mockResolvedValue(detailRow())
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.rating).toEqual({
      average: 0,
      count: 0,
      distribution: [0, 0, 0, 0, 0],
    })
    expect(detail?.reviews).toEqual([])
  })

  test('pede as 50 avaliações mais novas com o nome do autor e agrupa as notas do produto', async () => {
    findFirst.mockResolvedValue(detailRow())
    await getPublishedProductDetail('plexi')
    const reviews = findFirst.mock.calls[0][0].select.reviews
    expect(reviews.orderBy).toEqual({ createdAt: 'desc' })
    expect(reviews.take).toBe(50)
    expect(reviews.select.user).toEqual({ select: { name: true } })
    expect(groupBy.mock.calls[0][0]).toMatchObject({
      by: ['rating'],
      where: { productId: 'p1' },
    })
  })

  test('média e distribuição 5★..1★ vêm do groupBy (todas as notas)', async () => {
    findFirst.mockResolvedValue(detailRow())
    groupBy.mockResolvedValue([
      { rating: 5, _count: { _all: 2 } },
      { rating: 4, _count: { _all: 1 } },
      { rating: 1, _count: { _all: 1 } },
    ])
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.rating.distribution).toEqual([2, 1, 0, 0, 1])
    expect(detail?.rating.count).toBe(4)
    expect(detail?.rating.average).toBe((10 + 4 + 1) / 4)
  })

  test('mapeia avaliações: nome "Primeiro U.", data ISO, nota e texto', async () => {
    findFirst.mockResolvedValue(
      detailRow({
        reviews: [
          {
            id: 'r1',
            rating: 5,
            text: 'Timbre excelente no Helix.',
            createdAt: new Date('2026-11-01T10:00:00Z'),
            user: { name: 'Maria da Silva Souza' },
          },
          {
            id: 'r2',
            rating: 3,
            text: 'Bom, mas esperava mais.',
            createdAt: new Date('2026-10-01T10:00:00Z'),
            user: { name: 'Zeca' },
          },
        ],
      }),
    )
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.reviews).toEqual([
      {
        id: 'r1',
        name: 'Maria S.',
        rating: 5,
        date: '2026-11-01T10:00:00.000Z',
        text: 'Timbre excelente no Helix.',
      },
      {
        id: 'r2',
        name: 'Zeca',
        rating: 3,
        date: '2026-10-01T10:00:00.000Z',
        text: 'Bom, mas esperava mais.',
      },
    ])
  })

  test('monta o vendedor: ano, packCount, devices, bio vazia e redes', async () => {
    findFirst.mockResolvedValue(detailRow())
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.seller).toEqual({
      name: 'Davi Timbres',
      slug: 'davi',
      since: 2025,
      packCount: 7,
      devices: 'Helix, Kemper',
      bio: '',
      social: [
        { network: 'instagram', href: 'https://www.instagram.com/davi' },
        { network: 'youtube', href: 'https://www.youtube.com/@davitv' },
        { network: 'spotify', href: 'https://open.spotify.com/artist/1' },
      ],
    })
  })

  test('specs: quantidade e extensões únicas só dos entregáveis; capa usa a imagem COVER', async () => {
    findFirst.mockResolvedValue(detailRow())
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.specs).toEqual({
      device: 'LINE 6 HELIX',
      files: '3',
      format: '.hlx · .wav',
    })
    expect(detail?.coverUrl).toBe('https://cdn.test/covers/a.webp')
    expect(detail?.founder).toBe(true)
  })

  test('firmware informado vai para as specs; em branco fica undefined', async () => {
    findFirst.mockResolvedValue(detailRow({ firmware: '3.80' }))
    expect((await getPublishedProductDetail('plexi'))?.specs.firmware).toBe('3.80')
    findFirst.mockResolvedValue(detailRow({ firmware: null }))
    expect((await getPublishedProductDetail('plexi'))?.specs.firmware).toBeUndefined()
    findFirst.mockResolvedValue(detailRow({ firmware: '   ' }))
    expect((await getPublishedProductDetail('plexi'))?.specs.firmware).toBeUndefined()
  })

  test('sem entregável: files e format ficam undefined', async () => {
    findFirst.mockResolvedValue(
      detailRow({
        liveRevision: {
          includes: [],
          files: [{ kind: 'COVER_IMAGE', fileName: 'c.webp', r2Key: 'c' }],
        },
      }),
    )
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.specs.files).toBeUndefined()
    expect(detail?.specs.format).toBeUndefined()
  })

  test('sem R2 não há capa no detalhe', async () => {
    flags.r2Enabled = false
    findFirst.mockResolvedValue(detailRow())
    const detail = await getPublishedProductDetail('plexi')
    expect(detail?.coverUrl).toBeUndefined()
  })
})

describe('getPublishedProductDetail: vídeo', () => {
  const base = (youtubeUrl: string | null | undefined) =>
    row({
      id: 'p1',
      reviews: [],
      description: 'x',
      liveRevision: { includes: [], youtubeUrl, files: [] },
      seller: {
        isFounder: false,
        slug: 's',
        displayName: 'S',
        bio: null,
        devices: [],
        createdAt: new Date('2025-01-01T12:00:00Z'),
        instagram: null,
        youtube: null,
        tiktok: null,
        spotifyUrl: null,
        _count: { products: 1 },
      },
    })

  test('pede youtubeUrl da versão no ar', async () => {
    findFirst.mockResolvedValue(null)
    await getPublishedProductDetail('x')
    expect(findFirst.mock.calls[0][0].select.liveRevision.select.youtubeUrl).toBe(true)
  })

  test('link válido vira video.id', async () => {
    findFirst.mockResolvedValue(base('https://youtu.be/dQw4w9WgXcQ?si=1'))
    expect((await getPublishedProductDetail('x'))?.video).toEqual({ id: 'dQw4w9WgXcQ' })
  })

  test.each([
    ['ausente', null],
    ['indefinido', undefined],
    ['inválido', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ'],
    ['canal', 'https://www.youtube.com/@canal'],
  ])('%s: video undefined', async (_n, url) => {
    findFirst.mockResolvedValue(base(url))
    expect((await getPublishedProductDetail('x'))?.video).toBeUndefined()
  })
})
