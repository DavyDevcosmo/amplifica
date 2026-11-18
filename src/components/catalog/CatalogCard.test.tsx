import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'
import { CatalogCard } from '@/components/catalog/CatalogCard'
import type { CatalogCardData } from '@/components/catalog/catalogTypes'
import { useCartStore } from '@/stores/cartStore'
import { renderWithIntl } from '@/test/renderWithIntl'

const PRODUCT: CatalogCardData = {
  id: 'p1',
  slug: 'plexi-68-helix',
  title: 'Plexi 68 — Helix',
  priceCents: 2990,
  device: 'Helix',
  moreDevices: 1,
  seller: 'Davi Timbres',
}

// O Intl põe um espaço especial (não separável) entre "R$" e o valor.
const brl = (value: string) => new RegExp(`^R\\$\\s${value}$`)

beforeEach(() => {
  useCartStore.setState({ items: [] })
})

describe('CatalogCard', () => {
  test('mostra título, vendedor, pedaleira e preço', () => {
    renderWithIntl(<CatalogCard product={PRODUCT} />)

    expect(screen.getByText('Plexi 68 — Helix')).toBeInTheDocument()
    expect(screen.getByText('por Davi Timbres')).toBeInTheDocument()
    expect(screen.getByText('Helix')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(screen.getByText(brl('29,90'))).toBeInTheDocument()
  })

  test('o link leva à página do produto e o nome diz preço e vendedor', () => {
    renderWithIntl(<CatalogCard product={PRODUCT} />)

    const link = screen.getByRole('link', {
      name: /Plexi 68 — Helix, R\$.*29,90, por Davi Timbres/,
    })
    expect(link).toHaveAttribute('href', '/products/plexi-68-helix')
  })

  test('produto grátis mostra "Grátis"', () => {
    renderWithIntl(<CatalogCard product={{ ...PRODUCT, priceCents: 0 }} />)
    expect(screen.getByText('Grátis')).toBeInTheDocument()
  })

  test('sem nome de pedaleira não desenha a etiqueta', () => {
    renderWithIntl(<CatalogCard product={{ ...PRODUCT, device: '', moreDevices: 0 }} />)
    expect(screen.queryByText('Helix')).not.toBeInTheDocument()
  })

  test('com capa renderiza a imagem; sem, não', () => {
    const withCover = renderWithIntl(
      <CatalogCard product={{ ...PRODUCT, coverUrl: 'https://cdn.test/capa.webp' }} />,
    )
    expect(withCover.container.querySelector('img')).toHaveAttribute(
      'src',
      'https://cdn.test/capa.webp',
    )
    withCover.unmount()

    const without = renderWithIntl(<CatalogCard product={PRODUCT} />)
    expect(without.container.querySelector('img')).toBeNull()
  })

  test('o botão de carrinho adiciona e remove, e o estado fica no botão', async () => {
    const user = userEvent.setup()
    renderWithIntl(<CatalogCard product={PRODUCT} />)

    const add = screen.getByRole('button', {
      name: 'Adicionar Plexi 68 — Helix ao carrinho',
    })
    expect(add).toHaveAttribute('aria-pressed', 'false')

    await user.click(add)

    expect(useCartStore.getState().items).toEqual([
      {
        id: 'p1',
        slug: 'plexi-68-helix',
        title: 'Plexi 68 — Helix',
        priceCents: 2990,
        coverUrl: undefined,
      },
    ])
    const remove = screen.getByRole('button', {
      name: 'Remover Plexi 68 — Helix do carrinho',
    })
    expect(remove).toHaveAttribute('aria-pressed', 'true')

    await user.click(remove)
    expect(useCartStore.getState().items).toEqual([])
  })
})
