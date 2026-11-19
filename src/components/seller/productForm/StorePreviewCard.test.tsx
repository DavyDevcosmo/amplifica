import { screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { ProductDraftInput } from '@/schemas/productSchema'
import { renderWithIntl } from '@/test/renderWithIntl'
import { StorePreviewCard } from './StorePreviewCard'

const COVER = 'https://cdn.test/capa.webp'

function renderPreview(draft: ProductDraftInput, coverUrl: string | null = null) {
  return renderWithIntl(<StorePreviewCard draft={draft} coverUrl={coverUrl} />)
}

describe('StorePreviewCard', () => {
  test('rascunho vazio mostra os placeholders de título e tipo, preço zero e "Comprar"', () => {
    renderPreview({})

    expect(screen.getByText('Como aparece na loja')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'Nome do produto' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Tipo')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s0,00/)).toBeInTheDocument()
    expect(screen.getByText('Comprar')).toBeInTheDocument()
  })

  test('título só com espaços cai no placeholder', () => {
    renderPreview({ title: '   ' })

    expect(
      screen.getByRole('heading', { level: 3, name: 'Nome do produto' }),
    ).toBeInTheDocument()
  })

  test('mostra título, tipos unidos por "+" e preço formatado', () => {
    renderPreview({ title: 'Plexi 68', kinds: ['PRESET', 'IR'], priceCents: 4990 })

    expect(
      screen.getByRole('heading', { level: 3, name: 'Plexi 68' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Preset + IR')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s49,90/)).toBeInTheDocument()
    expect(screen.getByText('Comprar')).toBeInTheDocument()
    expect(screen.queryByText('Tipo')).not.toBeInTheDocument()
  })

  test('tipo "Outro" usa o texto digitado pelo vendedor', () => {
    renderPreview({
      title: 'Pack',
      kinds: ['CAPTURE', 'OTHER'],
      kindOther: 'Patch MIDI',
    })

    expect(screen.getByText('Capture + Patch MIDI')).toBeInTheDocument()
  })

  test('tipo "Outro" sem texto digitado mostra o rótulo padrão', () => {
    renderPreview({ title: 'Pack', kinds: ['OTHER'] })

    expect(screen.getByText('Outro')).toBeInTheDocument()
  })

  test('produto grátis mostra "Grátis" e "Baixar" no lugar do preço e de "Comprar"', () => {
    renderPreview({ title: 'Clean', kinds: ['IR'], free: true, priceCents: 4990 })

    expect(screen.getByText('Grátis')).toBeInTheDocument()
    expect(screen.getByText('Baixar')).toBeInTheDocument()
    expect(screen.queryByText('Comprar')).not.toBeInTheDocument()
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument()
  })

  test('não mostra mais a descrição curta nem os estilos (tags) no preview', () => {
    renderPreview({
      title: 'Plexi 68',
      kinds: ['PRESET'],
      shortDescription: 'Crunch de Plexi com a cadeia de palco.',
      styles: ['Blues'],
    })

    expect(
      screen.queryByText('Crunch de Plexi com a cadeia de palco.'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText('A descrição curta aparece aqui.'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Blues')).not.toBeInTheDocument()
  })

  // CardMedia desenha a capa com alt="" (decorativa) e a forma de onda com
  // aria-hidden: nenhuma das duas tem role acessível, então a checagem é pelo DOM.
  test('com capa mostra a imagem; sem capa mostra a forma de onda', () => {
    const withCover = renderPreview({ title: 'Plexi 68' }, COVER)
    expect(withCover.container.querySelector('img')).toHaveAttribute('src', COVER)
    withCover.unmount()

    const noCover = renderPreview({ title: 'Plexi 68' })
    expect(noCover.container.querySelector('img')).toBeNull()
    expect(noCover.container.querySelector('[aria-hidden]')).not.toBeNull()
  })
})
