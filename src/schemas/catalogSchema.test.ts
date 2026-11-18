import { describe, expect, test } from 'vitest'
import {
  type CatalogFilters,
  catalogHref,
  hasActiveFilters,
  parseCatalogParams,
} from '@/schemas/catalogSchema'

const BASE: CatalogFilters = { sort: 'recent', page: 1 }

describe('parseCatalogParams', () => {
  test('sem parâmetros: nenhum filtro, ordem "recent", página 1', () => {
    expect(parseCatalogParams({})).toEqual({
      device: undefined,
      type: undefined,
      style: undefined,
      price: undefined,
      sort: 'recent',
      q: undefined,
      page: 1,
    })
  })

  test('lê todos os filtros válidos', () => {
    expect(
      parseCatalogParams({
        pedaleira: 'helix',
        tipo: 'ir',
        estilo: 'Funk / Fusion',
        preco: 'u30',
        ordem: 'low',
        q: '  plexi  ',
        pagina: '3',
      }),
    ).toEqual({
      device: 'helix',
      type: 'ir',
      style: 'Funk / Fusion',
      price: 'u30',
      sort: 'low',
      q: 'plexi',
      page: 3,
    })
  })

  test('valor desconhecido cai no padrão em vez de quebrar', () => {
    expect(
      parseCatalogParams({
        pedaleira: 'pedal-que-nao-existe',
        tipo: 'bundle',
        estilo: 'Polca',
        preco: 'caro',
        ordem: 'aleatorio',
        pagina: 'abc',
      }),
    ).toEqual(BASE)
  })

  test('página zero, negativa ou gigante não passa', () => {
    expect(parseCatalogParams({ pagina: '0' }).page).toBe(1)
    expect(parseCatalogParams({ pagina: '-4' }).page).toBe(1)
    expect(parseCatalogParams({ pagina: '99999' }).page).toBe(1)
  })

  test('parâmetro repetido: vale o primeiro', () => {
    expect(parseCatalogParams({ pedaleira: ['kemper', 'helix'] }).device).toBe('kemper')
  })

  test('busca vazia ou só espaços vira "sem busca"; busca enorme é descartada', () => {
    expect(parseCatalogParams({ q: '   ' }).q).toBeUndefined()
    expect(parseCatalogParams({ q: 'a'.repeat(200) }).q).toBeUndefined()
  })
})

describe('catalogHref', () => {
  test('sem filtros é só /products', () => {
    expect(catalogHref(BASE)).toBe('/products')
  })

  test('valores padrão (ordem "recent", página 1) ficam fora da URL', () => {
    expect(catalogHref({ ...BASE, device: 'helix' })).toBe('/products?pedaleira=helix')
  })

  test('mudar um filtro volta para a página 1', () => {
    const href = catalogHref({ ...BASE, device: 'helix', page: 4 }, { type: 'ir' })
    expect(href).toBe('/products?pedaleira=helix&tipo=ir')
  })

  test('mudar só a página mantém os filtros', () => {
    const href = catalogHref({ ...BASE, device: 'helix', sort: 'low' }, { page: 2 })
    expect(href).toBe('/products?pedaleira=helix&ordem=low&pagina=2')
  })

  test('undefined no patch limpa o filtro', () => {
    const href = catalogHref(
      { ...BASE, device: 'helix', type: 'ir' },
      { device: undefined },
    )
    expect(href).toBe('/products?tipo=ir')
  })

  test('estilo com espaço e barra vai codificado e volta igual', () => {
    const href = catalogHref(BASE, { style: 'Funk / Fusion' })
    const params = Object.fromEntries(new URL(href, 'http://x').searchParams)
    expect(parseCatalogParams(params).style).toBe('Funk / Fusion')
  })
})

describe('hasActiveFilters', () => {
  test('ordem e página não contam como filtro', () => {
    expect(hasActiveFilters({ sort: 'high', page: 3 })).toBe(false)
  })

  test('qualquer filtro ou busca conta', () => {
    expect(hasActiveFilters({ ...BASE, price: 'free' })).toBe(true)
    expect(hasActiveFilters({ ...BASE, q: 'plexi' })).toBe(true)
  })
})
