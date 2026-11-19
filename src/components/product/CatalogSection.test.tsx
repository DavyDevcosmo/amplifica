import { screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { CatalogSection } from '@/components/product/CatalogSection'
import type { ProductCardData } from '@/components/product/productTypes'
import { renderWithIntl } from '@/test/renderWithIntl'

const PRODUCTS: ProductCardData[] = [
  {
    slug: 'plexi',
    device: 'LINE 6 HELIX',
    brand: 'LINE 6',
    kind: 'PRESET',
    title: 'Plexi 68',
    description: 'Plexi de palco.',
    priceCents: 6792,
  },
  {
    slug: 'clean',
    device: 'KEMPER',
    brand: 'KEMPER',
    kind: 'CAPTURE',
    title: 'Clean americano',
    description: 'Combo limpo.',
    priceCents: 3990,
  },
]

describe('CatalogSection', () => {
  test('mostra o título "Explore os presets"', () => {
    renderWithIntl(<CatalogSection products={PRODUCTS} />)

    expect(
      screen.getByRole('heading', { level: 2, name: 'Explore os presets' }),
    ).toBeInTheDocument()
  })

  test('renderiza um card por produto', () => {
    renderWithIntl(<CatalogSection products={PRODUCTS} />)

    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Plexi 68' })).toHaveAttribute(
      'href',
      '/products/plexi',
    )
    expect(screen.getByRole('link', { name: 'Clean americano' })).toHaveAttribute(
      'href',
      '/products/clean',
    )
  })

  test('oferece o link "Ver mais" para /products', () => {
    renderWithIntl(<CatalogSection products={PRODUCTS} />)

    expect(screen.getByRole('link', { name: 'Ver mais' })).toHaveAttribute(
      'href',
      '/products',
    )
  })

  test('não mostra chips de pedaleira', () => {
    renderWithIntl(<CatalogSection products={PRODUCTS} />)

    expect(screen.queryByRole('button', { name: 'Todas' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'LINE 6' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'KEMPER' })).not.toBeInTheDocument()
    expect(screen.queryByText('Qual é a sua pedaleira?')).not.toBeInTheDocument()
  })

  describe('loja sem nenhum produto', () => {
    function renderEmpty() {
      return renderWithIntl(<CatalogSection products={[]} />)
    }

    test('mostra a mensagem de que ainda não há produtos', () => {
      renderEmpty()

      expect(
        screen.getByRole('heading', { level: 2, name: 'Explore os presets' }),
      ).toBeInTheDocument()
      expect(screen.getByText('Ainda não há produtos publicados')).toBeInTheDocument()
      expect(screen.queryByRole('article')).not.toBeInTheDocument()
    })

    test('oferece o link "Quero vender" para /sell', () => {
      renderEmpty()

      expect(screen.getByRole('link', { name: 'Quero vender' })).toHaveAttribute(
        'href',
        '/sell',
      )
    })

    test('não mostra o "Ver mais"', () => {
      renderEmpty()

      expect(screen.queryByRole('link', { name: 'Ver mais' })).not.toBeInTheDocument()
    })
  })
})
