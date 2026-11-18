import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { YoutubeEmbed } from '@/components/product/YoutubeEmbed'
import { renderWithIntl } from '@/test/renderWithIntl'

const ID = 'dQw4w9WgXcQ'

describe('YoutubeEmbed', () => {
  test('começa com miniatura e botão, sem iframe', () => {
    const { container } = renderWithIntl(<YoutubeEmbed videoId={ID} title="Plexi 68" />)

    expect(
      screen.getByRole('button', { name: 'Reproduzir vídeo do YouTube: Plexi 68' }),
    ).toBeInTheDocument()
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
    )
    expect(container.querySelector('iframe')).toBeNull()
  })

  test('ao clicar troca pela iframe nocookie com autoplay e title', async () => {
    const user = userEvent.setup()
    const { container } = renderWithIntl(<YoutubeEmbed videoId={ID} title="Plexi 68" />)

    await user.click(screen.getByRole('button', { name: /Reproduzir vídeo/ }))

    const frame = container.querySelector('iframe')
    expect(frame).toHaveAttribute(
      'src',
      `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0`,
    )
    expect(frame).toHaveAttribute('title', 'Plexi 68')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
