import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { ProducerAvatar } from './ProducerAvatar'

describe('ProducerAvatar', () => {
  test.each([
    ['Davi Timbres', 'DT'],
    ['Davi', 'D'],
    ['  maria   da  silva ', 'MS'],
    ['ana', 'A'],
  ])('sem foto, "%s" mostra as iniciais %s', (name, initials) => {
    render(<ProducerAvatar name={name} />)
    expect(screen.getByText(initials)).toBeInTheDocument()
  })

  test('com foto renderiza a imagem e não mostra iniciais', () => {
    const { container } = render(
      <ProducerAvatar name="Davi Timbres" url="https://cdn.test/a.webp" />,
    )
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', 'https://cdn.test/a.webp')
    expect(screen.queryByText('DT')).not.toBeInTheDocument()
  })

  test('é decorativo (aria-hidden)', () => {
    const { container } = render(<ProducerAvatar name="Davi" />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})
