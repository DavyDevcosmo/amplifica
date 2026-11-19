import { describe, expect, test } from 'vitest'
import type { CatalogFilters } from '@/schemas/catalogSchema'
import {
  applyCatalogFilters,
  type CatalogRow,
  normalizeSearch,
} from '@/server/queries/catalogFilters'

const BASE: CatalogFilters = { sort: 'recent', page: 1 }

function row(id: string, overrides: Partial<CatalogRow> = {}): CatalogRow {
  const title = overrides.title ?? `Produto ${id}`
  return {
    id,
    slug: `produto-${id}`,
    title,
    priceCents: 2990,
    types: ['preset'],
    devices: ['LINE6_HELIX'],
    styles: ['Blues'],
    seller: 'Davi Timbres',
    sellerSlug: 'davi-timbres',
    search: normalizeSearch(`${title} Davi Timbres`),
    ...overrides,
  }
}

// Em ordem de publicação: a primeira é a mais recente.
const CATALOG: CatalogRow[] = [
  row('1', {
    devices: ['LINE6_HELIX'],
    types: ['preset'],
    styles: ['Blues'],
    priceCents: 2990,
  }),
  row('2', {
    devices: ['QUAD_CORTEX', 'LINE6_HELIX'],
    types: ['preset'],
    styles: ['Metal moderno'],
    priceCents: 4990,
  }),
  row('3', {
    devices: ['TONEX'],
    types: ['capture'],
    styles: ['Hard rock'],
    priceCents: 3490,
  }),
  row('4', {
    devices: ['UNIVERSAL_IR'],
    types: ['ir'],
    styles: ['Blues'],
    priceCents: 1990,
  }),
  row('5', {
    devices: ['LINE6_HELIX'],
    types: ['preset'],
    styles: ['Worship'],
    priceCents: 0,
  }),
]

const ids = (rows: CatalogRow[]) => rows.map((r) => r.id)

describe('applyCatalogFilters: filtros', () => {
  test('sem filtro devolve tudo, na ordem de publicação', () => {
    const result = applyCatalogFilters(CATALOG, BASE)
    expect(ids(result.items)).toEqual(['1', '2', '3', '4', '5'])
    expect(result.total).toBe(5)
  })

  test('pedaleira: produto compatível com várias aparece em cada uma', () => {
    expect(
      ids(applyCatalogFilters(CATALOG, { ...BASE, device: 'helix' }).items),
    ).toEqual(['1', '2', '5'])
    expect(
      ids(applyCatalogFilters(CATALOG, { ...BASE, device: 'quad-cortex' }).items),
    ).toEqual(['2'])
  })

  test('tipo, estilo e preço', () => {
    expect(ids(applyCatalogFilters(CATALOG, { ...BASE, type: 'ir' }).items)).toEqual([
      '4',
    ])
    expect(
      ids(applyCatalogFilters(CATALOG, { ...BASE, style: 'Blues' }).items),
    ).toEqual(['1', '4'])
    // "Até R$ 30" inclui o grátis.
    expect(ids(applyCatalogFilters(CATALOG, { ...BASE, price: 'u30' }).items)).toEqual([
      '1',
      '4',
      '5',
    ])
    expect(ids(applyCatalogFilters(CATALOG, { ...BASE, price: 'free' }).items)).toEqual(
      ['5'],
    )
  })

  test('filtros se combinam (E)', () => {
    const result = applyCatalogFilters(CATALOG, {
      ...BASE,
      device: 'helix',
      style: 'Blues',
    })
    expect(ids(result.items)).toEqual(['1'])
  })

  test('busca ignora acento e maiúscula e olha título e vendedor', () => {
    const rows = [
      row('a', {
        title: 'Amplificação Clássica',
        search: normalizeSearch('Amplificação Clássica Ana Captures'),
        seller: 'Ana Captures',
      }),
      row('b', { title: 'Outro' }),
    ]
    expect(
      ids(applyCatalogFilters(rows, { ...BASE, q: 'AMPLIFICACAO' }).items),
    ).toEqual(['a'])
    expect(ids(applyCatalogFilters(rows, { ...BASE, q: 'ana' }).items)).toEqual(['a'])
    expect(applyCatalogFilters(rows, { ...BASE, q: 'zzz' }).total).toBe(0)
  })
})

describe('applyCatalogFilters: ordem', () => {
  test('menor e maior preço; empate fica na ordem de publicação', () => {
    const rows = [
      row('1', { priceCents: 3000 }),
      row('2', { priceCents: 1000 }),
      row('3', { priceCents: 3000 }),
    ]
    expect(ids(applyCatalogFilters(rows, { ...BASE, sort: 'low' }).items)).toEqual([
      '2',
      '1',
      '3',
    ])
    expect(ids(applyCatalogFilters(rows, { ...BASE, sort: 'high' }).items)).toEqual([
      '1',
      '3',
      '2',
    ])
  })
})

describe('applyCatalogFilters: contagens', () => {
  test('cada menu ignora o próprio filtro e respeita os outros', () => {
    const { facets } = applyCatalogFilters(CATALOG, {
      ...BASE,
      device: 'helix',
      type: 'preset',
    })

    // Pedaleira: considera só o tipo "preset" (1, 2, 3 e 5 não, 3 é capture).
    expect(facets.device.helix).toBe(3)
    expect(facets.device['quad-cortex']).toBe(1)
    expect(facets.device.tonex).toBe(0)
    // Tipo: considera só a pedaleira Helix (1, 2, 5), então nenhum IR/capture.
    expect(facets.type.preset).toBe(3)
    expect(facets.type.ir).toBe(0)
    expect(facets.type.capture).toBe(0)
    // Estilo e preço: os dois filtros ligados valem (1, 2 e 5).
    expect(facets.style.Blues).toBe(1)
    expect(facets.style['Metal moderno']).toBe(1)
    expect(facets.style['']).toBe(3)
    expect(facets.price.free).toBe(1)
    expect(facets.price.u30).toBe(2)
  })

  test('a busca vale em todas as contagens', () => {
    const rows = [
      row('1', {
        title: 'Plexi',
        search: normalizeSearch('Plexi Davi'),
        types: ['preset'],
      }),
      row('2', {
        title: 'Greenback',
        search: normalizeSearch('Greenback Davi'),
        types: ['ir'],
      }),
    ]
    const { facets } = applyCatalogFilters(rows, { ...BASE, q: 'plexi' })
    expect(facets.type.preset).toBe(1)
    expect(facets.type.ir).toBe(0)
  })
})

describe('applyCatalogFilters: paginação', () => {
  const MANY = Array.from({ length: 47 }, (_, i) => row(String(i + 1)))

  test('20 por página: 47 produtos são 3 páginas (20, 20 e 7)', () => {
    const first = applyCatalogFilters(MANY, BASE)
    expect(first.items).toHaveLength(20)
    expect(first.pageCount).toBe(3)
    expect(first.total).toBe(47)

    const third = applyCatalogFilters(MANY, { ...BASE, page: 3 })
    expect(third.items).toHaveLength(7)
    expect(third.items[0]?.id).toBe('41')
  })

  test('página além do fim vira a última', () => {
    const result = applyCatalogFilters(MANY, { ...BASE, page: 99 })
    expect(result.page).toBe(3)
    expect(result.items).toHaveLength(7)
  })

  test('sem resultado: uma página, vazia', () => {
    const result = applyCatalogFilters(MANY, { ...BASE, q: 'nada-assim' })
    expect(result.total).toBe(0)
    expect(result.pageCount).toBe(1)
    expect(result.items).toEqual([])
  })
})

describe('normalizeSearch', () => {
  test('tira acento e põe em minúsculas', () => {
    expect(normalizeSearch('Amplificação Clássica')).toBe('amplificacao classica')
  })
})
