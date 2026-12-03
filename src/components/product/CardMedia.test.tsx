import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { CardMedia } from '@/components/product/CardMedia'

const COVER = 'https://cdn.test/capa.webp'

// A forma de onda é decorativa (aria-hidden) e a capa tem alt="" (role
// presentation), então nenhuma das duas aparece por role acessível: a consulta
// pelo DOM aqui é a única forma de verificar o que foi desenhado.
function cover(container: HTMLElement) {
  return container.querySelector('img')
}

function bars(container: HTMLElement) {
  const wave = container.querySelector('[aria-hidden]')
  return wave ? Array.from(wave.querySelectorAll('span')) : []
}

function heights(container: HTMLElement) {
  return bars(container).map((bar) => bar.style.height)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CardMedia', () => {
  test('bleed desenha a capa baixa no celular e 16:10 em telas maiores, sem raio próprio', () => {
    const { container } = render(<CardMedia seed="plexi" coverUrl={COVER} bleed />)

    const frame = container.firstElementChild
    expect(frame).toHaveClass('aspect-2/1', 'sm:aspect-16/10')
    expect(frame).not.toHaveClass('rounded-xl')
    expect(frame).not.toHaveClass('rounded-[14px]')
  })

  test('com coverUrl mostra a capa decorativa e não a forma de onda', () => {
    const { container } = render(<CardMedia seed="plexi" coverUrl={COVER} />)

    const img = cover(container)
    expect(img).toHaveAttribute('src', COVER)
    expect(img).toHaveAttribute('alt', '')
    expect(bars(container)).toHaveLength(0)
  })

  test('sem coverUrl mostra a forma de onda aria-hidden com 36 barras', () => {
    const { container } = render(<CardMedia seed="plexi" />)

    expect(cover(container)).toBeNull()
    expect(container.querySelector('[aria-hidden]')).toHaveAttribute('aria-hidden')
    expect(bars(container)).toHaveLength(36)
    for (const height of heights(container)) {
      expect(height).toMatch(/^\d+(\.\d+)?%$/)
    }
  })

  test('a forma de onda é determinística pelo seed', () => {
    const first = render(<CardMedia seed="plexi-68-helix" />)
    const a = heights(first.container)
    first.unmount()

    const second = render(<CardMedia seed="plexi-68-helix" />)
    expect(heights(second.container)).toEqual(a)
    second.unmount()

    const other = render(<CardMedia seed="clean-americano" />)
    expect(heights(other.container)).not.toEqual(a)
  })

  test('se a capa dispara error, cai na forma de onda', () => {
    const { container } = render(<CardMedia seed="plexi" coverUrl={COVER} />)

    const img = cover(container)
    expect(img).not.toBeNull()
    // user-event não simula falha de carregamento de recurso; o evento de
    // erro da imagem só se dispara via fireEvent.
    fireEvent.error(img as HTMLImageElement)

    expect(cover(container)).toBeNull()
    expect(bars(container)).toHaveLength(36)
  })

  test('capa que já falhou antes de montar (complete com naturalWidth 0) cai na forma de onda', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0)

    const { container } = render(<CardMedia seed="plexi" coverUrl={COVER} />)

    expect(cover(container)).toBeNull()
    expect(bars(container)).toHaveLength(36)
  })

  test('capa já carregada (naturalWidth > 0) continua visível', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true)
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(640)

    const { container } = render(<CardMedia seed="plexi" coverUrl={COVER} />)

    expect(cover(container)).toHaveAttribute('src', COVER)
    expect(bars(container)).toHaveLength(0)
  })

  test('renderiza os children (selos) sobre a capa e sobre a forma de onda', () => {
    const withCover = render(
      <CardMedia seed="plexi" coverUrl={COVER}>
        <span>-15%</span>
      </CardMedia>,
    )
    expect(screen.getByText('-15%')).toBeInTheDocument()
    withCover.unmount()

    render(
      <CardMedia seed="plexi">
        <span>-15%</span>
      </CardMedia>,
    )
    expect(screen.getByText('-15%')).toBeInTheDocument()
  })
})
