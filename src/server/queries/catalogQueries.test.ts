import { beforeEach, describe, expect, test, vi } from 'vitest'

const findMany = vi.fn()
const flags = { r2Enabled: true }

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({ prisma: { product: { findMany } } }))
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

const { getCatalogPage } = await import('./catalogQueries')

const LIVE_WHERE = {
  status: 'PUBLISHED',
  liveRevisionId: { not: null },
  seller: { status: 'ACTIVE' },
}

const BASE = { sort: 'recent', page: 1 } as const

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    slug: 'plexi',
    title: 'Plexi 68',
    shortDescription: 'Crunch de Plexi',
    priceCents: 2990,
    productType: 'PRESET',
    kinds: ['PRESET'],
    compatibility: ['LINE6_HELIX'],
    seller: { displayName: 'Davi Timbres', isFounder: false, slug: 'davi-timbres' },
    liveRevision: { styles: ['Blues'], files: [{ r2Key: 'covers/a.webp' }] },
    ...overrides,
  }
}

beforeEach(() => {
  findMany.mockReset()
  flags.r2Enabled = true
})

describe('getCatalogPage', () => {
  test('lê só publicado com versão no ar e vendedor ativo, mais recentes primeiro', async () => {
    findMany.mockResolvedValue([])
    await getCatalogPage(BASE)

    const args = findMany.mock.calls[0][0]
    expect(args.where).toEqual(LIVE_WHERE)
    expect(args.orderBy).toEqual({ publishedAt: 'desc' })
  })

  test('mapeia o card: pedaleira com nome de exibição, vendedor, preço e capa', async () => {
    findMany.mockResolvedValue([row()])
    const { items, total, storeEmpty } = await getCatalogPage(BASE)

    expect(storeEmpty).toBe(false)
    expect(total).toBe(1)
    expect(items).toEqual([
      {
        id: 'p1',
        slug: 'plexi',
        title: 'Plexi 68',
        description: 'Crunch de Plexi',
        priceCents: 2990,
        device: 'Helix',
        moreDevices: 0,
        seller: 'Davi Timbres',
        sellerSlug: 'davi-timbres',
        kind: 'PRESET',
        founder: false,
        coverUrl: 'https://cdn.test/covers/a.webp',
      },
    ])
  })

  test('lê o selo de fundador junto com o nome do vendedor', async () => {
    findMany.mockResolvedValue([])
    await getCatalogPage(BASE)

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

  test('founder vem de seller.isFounder', async () => {
    findMany.mockResolvedValue([
      row({ id: 'a', seller: { displayName: 'Davi Timbres', isFounder: true } }),
      row({ id: 'b', seller: { displayName: 'Ana Drive', isFounder: false } }),
    ])
    const { items } = await getCatalogPage(BASE)

    expect(items.map(({ id, founder }) => ({ id, founder }))).toEqual([
      { id: 'a', founder: true },
      { id: 'b', founder: false },
    ])
  })

  test.each([
    { kinds: ['PRESET'], expected: 'PRESET' },
    { kinds: ['IR'], expected: 'IR' },
    { kinds: ['CAPTURE'], expected: 'CAPTURE' },
  ])('kind do card: $kinds vira $expected', async ({ kinds, expected }) => {
    findMany.mockResolvedValue([row({ kinds })])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]?.kind).toBe(expected)
  })

  test('kind usa o primeiro tipo do produto', async () => {
    findMany.mockResolvedValue([row({ kinds: ['IR', 'PRESET', 'CAPTURE'] })])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]?.kind).toBe('IR')
  })

  test('kind ignora tipo sem filtro e pega o próximo reconhecido', async () => {
    findMany.mockResolvedValue([row({ kinds: ['MIDI_PATCH', 'CAPTURE'] })])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]?.kind).toBe('CAPTURE')
  })

  test('sem kinds, kind vem de productType', async () => {
    findMany.mockResolvedValue([row({ kinds: [], productType: 'IR' })])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]?.kind).toBe('IR')
  })

  test('tipo sem filtro (MIDI, bundle) cai em PRESET por padrão', async () => {
    findMany.mockResolvedValue([
      row({ id: 'a', kinds: ['MIDI_PATCH'] }),
      row({ id: 'b', kinds: [], productType: 'MIDI_PATCH' }),
    ])
    const { items } = await getCatalogPage(BASE)

    expect(items.map((item) => item.kind)).toEqual(['PRESET', 'PRESET'])
  })

  test('várias pedaleiras: mostra a primeira e conta as outras', async () => {
    findMany.mockResolvedValue([
      row({ compatibility: ['QUAD_CORTEX', 'LINE6_HELIX', 'OTHER'] }),
    ])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]).toMatchObject({ device: 'Quad Cortex', moreDevices: 1 })
  })

  test('pedaleira sem nome de exibição (OTHER) fica sem etiqueta', async () => {
    findMany.mockResolvedValue([row({ compatibility: ['OTHER'] })])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]).toMatchObject({ device: '', moreDevices: 0 })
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
    const { items } = await getCatalogPage(BASE)
    expect(items[0]?.coverUrl).toBe(
      'https://res.test/c_limit,w_1200/f_auto,q_auto/amplifica/products/p1/cover/0b6f1c2e-3a4d-4e5f-8a9b-1c2d3e4f5a6b',
    )
  })

  test('sem R2 configurado não há URL de capa', async () => {
    flags.r2Enabled = false
    findMany.mockResolvedValue([row()])
    const { items } = await getCatalogPage(BASE)

    expect(items[0]?.coverUrl).toBeUndefined()
  })

  test('nenhum publicado na loja inteira: storeEmpty', async () => {
    findMany.mockResolvedValue([])
    const result = await getCatalogPage(BASE)

    expect(result.storeEmpty).toBe(true)
    expect(result.items).toEqual([])
  })

  test('filtro sem resultado NÃO é loja vazia', async () => {
    findMany.mockResolvedValue([row()])
    const result = await getCatalogPage({ ...BASE, device: 'kemper' })

    expect(result.storeEmpty).toBe(false)
    expect(result.total).toBe(0)
  })

  test('filtra por tipo usando todos os tipos do produto (kinds)', async () => {
    findMany.mockResolvedValue([
      row({ id: 'a', kinds: ['PRESET', 'IR'] }),
      row({ id: 'b', kinds: ['PRESET'] }),
    ])
    const { items } = await getCatalogPage({ ...BASE, type: 'ir' })

    expect(items.map((item) => item.id)).toEqual(['a'])
  })

  test('sem kinds, o tipo vem de productType; tipo sem filtro cai em preset', async () => {
    findMany.mockResolvedValue([
      row({ id: 'a', kinds: [], productType: 'CAPTURE' }),
      row({ id: 'b', kinds: [], productType: 'MIDI_PATCH' }),
    ])

    const capture = await getCatalogPage({ ...BASE, type: 'capture' })
    expect(capture.items.map((item) => item.id)).toEqual(['a'])

    const preset = await getCatalogPage({ ...BASE, type: 'preset' })
    expect(preset.items.map((item) => item.id)).toEqual(['b'])
  })

  test('estilo vem da versão no ar; sem versão, sem estilo', async () => {
    findMany.mockResolvedValue([
      row({ id: 'a', liveRevision: { styles: ['Blues'], files: [] } }),
      row({ id: 'b', liveRevision: null }),
    ])
    const { items } = await getCatalogPage({ ...BASE, style: 'Blues' })

    expect(items.map((item) => item.id)).toEqual(['a'])
  })

  test('a busca acha pelo nome do vendedor, sem acento', async () => {
    findMany.mockResolvedValue([row({ seller: { displayName: 'Óscar Drive' } })])
    const { total } = await getCatalogPage({ ...BASE, q: 'oscar' })

    expect(total).toBe(1)
  })
})
