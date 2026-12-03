import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, type Mock, test, vi } from 'vitest'
import { HeroVideo } from '@/components/home/HeroVideo'
import { renderWithIntl } from '@/test/renderWithIntl'

// jsdom não toca mídia nem implementa matchMedia: os dois são simulados aqui.
function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce && query.includes('prefers-reduced-motion: reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

let play: Mock<() => Promise<void>>
let pause: Mock<() => void>

beforeEach(() => {
  play = vi.fn<() => Promise<void>>(() => Promise.resolve())
  pause = vi.fn<() => void>()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('HeroVideo', () => {
  test('toca sozinho quando o movimento não está reduzido e oferece pausar', async () => {
    mockReducedMotion(false)
    renderWithIntl(<HeroVideo />)

    await waitFor(() => expect(play).toHaveBeenCalledTimes(1))
    expect(
      await screen.findByRole('button', { name: 'Pausar vídeo de fundo' }),
    ).toBeInTheDocument()
  })

  test('o botão pausa e depois volta a tocar', async () => {
    mockReducedMotion(false)
    renderWithIntl(<HeroVideo />)

    const pauseButton = await screen.findByRole('button', {
      name: 'Pausar vídeo de fundo',
    })
    fireEvent.click(pauseButton)
    expect(pause).toHaveBeenCalledTimes(1)

    const playButton = await screen.findByRole('button', {
      name: 'Tocar vídeo de fundo',
    })
    await act(async () => {
      fireEvent.click(playButton)
    })
    expect(play).toHaveBeenCalledTimes(2)
    expect(
      await screen.findByRole('button', { name: 'Pausar vídeo de fundo' }),
    ).toBeInTheDocument()
  })

  test('com "reduzir movimento" o vídeo não toca: fica a capa e o botão de tocar', async () => {
    mockReducedMotion(true)
    renderWithIntl(<HeroVideo />)

    expect(
      await screen.findByRole('button', { name: 'Tocar vídeo de fundo' }),
    ).toBeInTheDocument()
    expect(play).not.toHaveBeenCalled()
  })

  test('se o navegador bloqueia o autoplay, o botão oferece tocar', async () => {
    mockReducedMotion(false)
    play.mockImplementation(() => Promise.reject(new Error('NotAllowedError')))
    renderWithIntl(<HeroVideo />)

    expect(
      await screen.findByRole('button', { name: 'Tocar vídeo de fundo' }),
    ).toBeInTheDocument()
  })

  test('o vídeo é decorativo, mudo, em loop e tem capa', () => {
    mockReducedMotion(true)
    const { container } = renderWithIntl(<HeroVideo />)

    const video = container.querySelector('video')
    expect(video).toHaveAttribute('aria-hidden', 'true')
    expect(video).toHaveAttribute('poster', '/images/home-hero-palco.webp')
    expect(video).toHaveAttribute('loop')
    expect(video).toHaveAttribute('playsinline')
    expect(video?.muted).toBe(true)
  })
})
