import { render, screen, within } from '@testing-library/react'
import { createTranslator } from 'next-intl'
import { describe, expect, test, vi } from 'vitest'
import type { ProductSeller } from '@/components/product/productTypes'
import { SellerSpotlight } from '@/components/product/SellerSpotlight'
import errors from '@/messages/pt-BR/errors.json'
import ui from '@/messages/pt-BR/ui.json'

// SellerSpotlight é Server Component async (getTranslations do servidor): o
// teste troca o getTranslations por um tradutor com as mensagens reais em
// pt-BR, resolve o componente com await e renderiza o JSX resultante.
vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace?: string) =>
    createTranslator({
      locale: 'pt-BR',
      messages: { ...ui, errors },
      // biome-ignore lint/suspicious/noExplicitAny: namespace dinâmico do mock
      namespace: namespace as any,
    }),
}))

const SELLER: ProductSeller = {
  name: 'Davi Timbres',
  slug: 'davi-timbres',
  since: 2025,
  packCount: 12,
  devices: 'Helix, Quad Cortex',
  bio: 'Timbres de palco para pedaleira.',
  social: [{ network: 'instagram', href: 'https://instagram.com/davi' }],
}

async function renderSpotlight(seller = SELLER, founder = false) {
  return render(await SellerSpotlight({ seller, founder }))
}

describe('SellerSpotlight', () => {
  test('o nome do produtor no título é link para a loja dele', async () => {
    await renderSpotlight()

    const heading = screen.getByRole('heading', { level: 2, name: 'Davi Timbres' })
    const link = within(heading).getByRole('link', { name: 'Davi Timbres' })
    expect(link).toHaveAttribute('href', '/stores/davi-timbres')
  })

  test('"Ver os N packs" também leva à loja do produtor', async () => {
    await renderSpotlight()

    expect(screen.getByRole('link', { name: 'Ver os 12 packs' })).toHaveAttribute(
      'href',
      '/stores/davi-timbres',
    )
  })

  test('mostra meta, bio e redes; selo só para fundador', async () => {
    const view = await renderSpotlight()

    expect(
      screen.getByText('Na Amplifica desde 2025 · 12 packs · Helix, Quad Cortex'),
    ).toBeInTheDocument()
    expect(screen.getByText('Timbres de palco para pedaleira.')).toBeInTheDocument()
    const social = screen.getByRole('list', { name: 'Redes sociais de Davi Timbres' })
    expect(within(social).getByRole('link')).toHaveAttribute(
      'href',
      'https://instagram.com/davi',
    )
    expect(
      screen.queryByRole('img', { name: 'Vendedor fundador' }),
    ).not.toBeInTheDocument()
    view.unmount()

    await renderSpotlight(SELLER, true)
    expect(screen.getByRole('img', { name: 'Vendedor fundador' })).toBeInTheDocument()
  })

  test('sem redes sociais não mostra a lista', async () => {
    await renderSpotlight({ ...SELLER, social: [] })

    expect(
      screen.queryByRole('list', { name: 'Redes sociais de Davi Timbres' }),
    ).not.toBeInTheDocument()
  })
})
