import { screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'
import { ProducerCard } from './ProducerCard'

const base = { slug: 'davi', name: 'Davi Timbres', productCount: 3 }

describe('ProducerCard', () => {
  test('é um link para a vitrine do produtor com o nome', () => {
    renderWithIntl(<ProducerCard producer={base} />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/stores/davi')
    expect(screen.getByText('Davi Timbres')).toBeInTheDocument()
  })

  test('singular: 1 produto', () => {
    renderWithIntl(<ProducerCard producer={{ ...base, productCount: 1 }} />)
    expect(screen.getByText('1 produto')).toBeInTheDocument()
  })

  test.each([2, 12])('plural: %i produtos', (n) => {
    renderWithIntl(<ProducerCard producer={{ ...base, productCount: n }} />)
    expect(screen.getByText(`${n} produtos`)).toBeInTheDocument()
  })

  test('sem foto mostra as iniciais', () => {
    renderWithIntl(<ProducerCard producer={base} />)
    expect(screen.getByText('DT')).toBeInTheDocument()
  })

  test('com foto não mostra as iniciais', () => {
    renderWithIntl(
      <ProducerCard producer={{ ...base, avatarUrl: 'https://cdn.test/a.webp' }} />,
    )
    expect(screen.queryByText('DT')).not.toBeInTheDocument()
  })
})
