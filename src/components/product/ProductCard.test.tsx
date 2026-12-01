import { screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { ProductCard } from '@/components/product/ProductCard'
import type { ProductCardData } from '@/components/product/productTypes'
import { renderWithIntl } from '@/test/renderWithIntl'

const PAID: ProductCardData = {
  slug: 'plexi-68-helix',
  device: 'LINE 6 HELIX',
  brand: 'LINE 6',
  kind: 'PRESET',
  title: 'Plexi 68 — Helix',
  description: 'Plexi com a cadeia completa de palco.',
  priceCents: 6792,
  compareAtCents: 7990,
  founder: true,
  sellerName: 'Davi Timbres',
}

const FREE: ProductCardData = {
  ...PAID,
  priceCents: 0,
  compareAtCents: undefined,
  founder: false,
}

// O Intl põe um espaço especial (não separável) entre "R$" e o valor.
const brl = (value: string) => new RegExp(`^R\\$\\s${value}$`)

describe('ProductCard', () => {
  test('o título é o link (sem aria-label) para a página do produto', () => {
    renderWithIntl(<ProductCard product={PAID} />)

    const link = screen.getByRole('link', { name: 'Plexi 68 — Helix' })
    expect(link).toHaveAttribute('href', '/products/plexi-68-helix')
    expect(link).not.toHaveAttribute('aria-label')
    expect(
      screen.getByRole('heading', { level: 3, name: 'Plexi 68 — Helix' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  test('mostra preço, preço riscado, desconto e selo de fundador', () => {
    renderWithIntl(<ProductCard product={PAID} />)

    expect(screen.getByText(brl('67,92'))).toBeInTheDocument()
    const compareAt = screen.getByText(brl('79,90'))
    expect(compareAt.tagName).toBe('S')
    expect(screen.getByText('-15%')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Produtor fundador' })).toBeInTheDocument()
  })

  test('sem desconto não mostra preço riscado nem percentual', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, compareAtCents: undefined }} />)

    expect(screen.getByText(brl('67,92'))).toBeInTheDocument()
    expect(screen.queryByText(brl('79,90'))).not.toBeInTheDocument()
    expect(screen.queryByText(/^-\d+%$/)).not.toBeInTheDocument()
  })

  test('preço "de" menor ou igual ao preço não conta como desconto', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, compareAtCents: 6792 }} />)

    expect(screen.queryByText(/^-\d+%$/)).not.toBeInTheDocument()
    expect(screen.getAllByText(brl('67,92'))).toHaveLength(1)
  })

  test('sem fundador não mostra o selo', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, founder: false }} />)
    expect(
      screen.queryByRole('img', { name: 'Produtor fundador' }),
    ).not.toBeInTheDocument()
  })

  test('pago mostra o botão "Comprar" de verdade, com o nome do produto', () => {
    renderWithIntl(<ProductCard product={PAID} />)

    const button = screen.getByRole('button', { name: 'Comprar Plexi 68 — Helix' })
    expect(button).toHaveTextContent('Comprar')
    expect(button).toHaveClass('relative', 'z-10')
    expect(screen.queryByText('Baixar')).not.toBeInTheDocument()
  })

  test('na vitrine de exemplo (demo) o botão é só desenho', () => {
    renderWithIntl(<ProductCard product={PAID} demo />)

    expect(screen.getByText('Comprar')).toHaveAttribute('aria-hidden')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  test('card demo não tem link: título e produtor viram texto', () => {
    renderWithIntl(
      <ProductCard product={{ ...PAID, sellerSlug: 'davi-timbres' }} demo />,
    )

    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(
      screen.getByRole('heading', { level: 3, name: 'Plexi 68 — Helix' }),
    ).toHaveTextContent('Plexi 68 — Helix')
    expect(screen.getByText('Davi Timbres')).toBeInTheDocument()
  })

  test('card normal mantém o link do título e o do produtor', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, sellerSlug: 'davi-timbres' }} />)

    expect(screen.getByRole('link', { name: 'Plexi 68 — Helix' })).toHaveAttribute(
      'href',
      '/products/plexi-68-helix',
    )
    expect(screen.getByRole('link', { name: 'Davi Timbres' })).toHaveAttribute(
      'href',
      '/stores/davi-timbres',
    )
  })

  test('grátis mostra "Grátis" e o botão "Baixar" (sem passar pelo checkout)', () => {
    renderWithIntl(<ProductCard product={FREE} />)

    expect(screen.getByText('Grátis')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Baixar Plexi 68 — Helix' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.queryByText('Comprar')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('img', { name: 'Produtor fundador' }),
    ).not.toBeInTheDocument()
  })

  test('mostra a pedaleira quando existe', () => {
    renderWithIntl(<ProductCard product={PAID} />)
    expect(screen.getByText('LINE 6 HELIX')).toBeInTheDocument()
  })

  test.each([
    ['PRESET', 'Preset'],
    ['IR', 'IR'],
    ['CAPTURE', 'Capture'],
  ] as const)('sem pedaleira mostra o tipo traduzido (%s -> %s)', (kind, label) => {
    renderWithIntl(<ProductCard product={{ ...PAID, device: '', brand: '', kind }} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  test('mostra o cartão do produtor (nome e cidade) quando há sellerName; sem, não mostra', () => {
    const withSeller = renderWithIntl(<ProductCard product={PAID} />)
    expect(screen.getByText('Davi Timbres')).toBeInTheDocument()
    expect(screen.getByText('Produtor')).toBeInTheDocument()
    withSeller.unmount()

    renderWithIntl(<ProductCard product={{ ...PAID, sellerName: undefined }} />)
    expect(screen.queryByText('Produtor')).not.toBeInTheDocument()
    expect(screen.queryByText('Davi Timbres')).not.toBeInTheDocument()
  })

  test('nome do produtor leva à página dele, acima do link do card', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, sellerSlug: 'davi-timbres' }} />)

    const link = screen.getByRole('link', { name: 'Davi Timbres' })
    expect(link).toHaveAttribute('href', '/stores/davi-timbres')
    expect(link).toHaveClass('relative', 'z-10')
    expect(link).toHaveTextContent('Davi Timbres')
    expect(screen.getByRole('link', { name: 'Plexi 68 — Helix' })).toHaveAttribute(
      'href',
      '/products/plexi-68-helix',
    )
  })

  test('hover e foco do card valem só para o link do produto, não para o do produtor', () => {
    const { container } = renderWithIntl(
      <ProductCard product={{ ...PAID, sellerSlug: 'davi-timbres' }} />,
    )

    const card = container.querySelector('article')
    expect(card).toHaveClass('has-[h3_a:focus-visible]:ring-2')
    expect(card).not.toHaveClass('has-[a:focus-visible]:ring-2')

    const title = screen.getByRole('link', { name: 'Plexi 68 — Helix' })
    expect(title).toHaveClass('hover:underline')
    expect(title).not.toHaveClass('group-hover/card:underline')
  })

  test('sem slug, o produtor aparece só como texto', () => {
    renderWithIntl(<ProductCard product={PAID} />)

    expect(screen.queryByRole('link', { name: 'Davi Timbres' })).not.toBeInTheDocument()
    expect(screen.getByText('Davi Timbres')).toBeInTheDocument()
  })

  test('mostra a cidade do produtor no lugar de "Produtor" e a foto quando existe', () => {
    const { container } = renderWithIntl(
      <ProductCard
        product={{
          ...PAID,
          sellerCity: 'Campinas',
          sellerAvatarUrl: 'https://cdn.test/davi.webp',
        }}
      />,
    )

    expect(screen.getByText('Campinas')).toBeInTheDocument()
    expect(screen.queryByText('Produtor')).not.toBeInTheDocument()
    expect(
      container.querySelector('img[src="https://cdn.test/davi.webp"]'),
    ).not.toBeNull()
  })

  test('mostra a descrição curta e não tem prévia de áudio', () => {
    renderWithIntl(<ProductCard product={PAID} />)

    expect(
      screen.getByText('Plexi com a cadeia completa de palco.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /prévia/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/·/)).not.toBeInTheDocument()
  })

  test('sem descrição, não desenha o parágrafo', () => {
    renderWithIntl(<ProductCard product={{ ...PAID, description: '' }} />)

    expect(
      screen.queryByText('Plexi com a cadeia completa de palco.'),
    ).not.toBeInTheDocument()
  })

  test('com coverUrl usa a capa; sem, desenha a forma de onda', () => {
    const withCover = renderWithIntl(
      <ProductCard product={{ ...PAID, coverUrl: 'https://cdn.test/capa.webp' }} />,
    )
    // A capa tem alt="" (decorativa) e não aparece por role.
    expect(withCover.container.querySelector('img[alt=""]')).toHaveAttribute(
      'src',
      'https://cdn.test/capa.webp',
    )
    withCover.unmount()

    const withoutCover = renderWithIntl(<ProductCard product={PAID} />)
    expect(withoutCover.container.querySelector('img[alt=""]')).toBeNull()
  })
})
