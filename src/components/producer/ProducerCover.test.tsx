import { render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { describe, expect, test } from 'vitest'
import { waveformHeights } from '@/lib/waveform'
import { ProducerCover } from './ProducerCover'

type Props = ComponentProps<typeof ProducerCover>

function renderCover(overrides: Partial<Props> = {}) {
  return render(
    <ProducerCover
      slug="davi"
      name="Davi Timbres"
      founder={false}
      founderLabel="Vendedor fundador"
      social={[]}
      socialLabel="Redes de Davi Timbres"
      {...overrides}
    />,
  )
}

// Imagens decorativas (alt="") não têm papel acessível; o único jeito de
// conferir a capa/foto é pelo src.
function imageSources(container: HTMLElement) {
  return [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'))
}

describe('ProducerCover', () => {
  test('nome do produtor é o h1 da página', () => {
    renderCover()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Davi Timbres' }),
    ).toBeInTheDocument()
  })

  test('com capa mostra a imagem e não desenha a forma de onda', () => {
    const { container } = renderCover({ coverUrl: 'https://cdn.test/capa.webp' })
    expect(imageSources(container)).toContain('https://cdn.test/capa.webp')
    expect(container.querySelectorAll('span[style*="height"]')).toHaveLength(0)
  })

  test('sem capa desenha a forma de onda da semente do slug (96 barras)', () => {
    const { container } = renderCover()
    expect(container.querySelectorAll('img')).toHaveLength(0)
    const bars = container.querySelectorAll<HTMLElement>('span[style*="height"]')
    expect(bars).toHaveLength(96)
    const expected = waveformHeights('davi', 96).map((h) => `${h * 0.7}%`)
    expect([...bars].map((bar) => bar.style.height)).toEqual(expected)
  })

  test('capa e forma de onda são decorativas (aria-hidden)', () => {
    const { container } = renderCover({ coverUrl: 'https://cdn.test/capa.webp' })
    const cover = container.querySelector('img[src="https://cdn.test/capa.webp"]')
    expect(cover?.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  test('mostra a foto do produtor quando existe, senão as iniciais', () => {
    const { container, unmount } = renderCover({
      avatarUrl: 'https://cdn.test/foto.webp',
    })
    expect(imageSources(container)).toContain('https://cdn.test/foto.webp')
    expect(screen.queryByText('DT')).not.toBeInTheDocument()
    unmount()

    renderCover()
    expect(screen.getByText('DT')).toBeInTheDocument()
  })

  test('fundador ganha o selo com nome acessível dentro do h1', () => {
    renderCover({ founder: true })
    const heading = screen.getByRole('heading', { level: 1 })
    expect(
      within(heading).getByRole('img', { name: 'Vendedor fundador' }),
    ).toBeInTheDocument()
  })

  test('não fundador não tem selo', () => {
    renderCover({ founder: false })
    expect(
      screen.queryByRole('img', { name: 'Vendedor fundador' }),
    ).not.toBeInTheDocument()
  })

  test('lista as redes com aria-label, abrindo em nova aba', () => {
    renderCover({
      social: [
        { network: 'instagram', href: 'https://www.instagram.com/davi.tone' },
        { network: 'spotify', href: 'https://open.spotify.com/artist/1' },
      ],
    })
    const list = screen.getByRole('list', { name: 'Redes de Davi Timbres' })
    const links = within(list).getAllByRole('link')
    expect(links).toHaveLength(2)

    const instagram = within(list).getByRole('link', { name: 'Instagram' })
    expect(instagram).toHaveAttribute('href', 'https://www.instagram.com/davi.tone')
    expect(instagram).toHaveAttribute('target', '_blank')
    expect(instagram).toHaveAttribute('rel', expect.stringContaining('noreferrer'))
    expect(within(list).getByRole('link', { name: 'Spotify' })).toHaveAttribute(
      'href',
      'https://open.spotify.com/artist/1',
    )
  })

  test('sem redes não renderiza a lista', () => {
    renderCover({ social: [] })
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
