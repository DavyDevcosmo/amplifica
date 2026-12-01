import { screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'
import { SellerSidebar } from './SellerSidebar'

vi.mock('next/navigation', () => ({
  usePathname: () => '/seller',
}))

describe('SellerSidebar', () => {
  test('tem o link para a página pública do produtor', () => {
    renderWithIntl(
      <SellerSidebar
        name="Produtor Teste"
        image={null}
        isFounder={false}
        heldCents={Promise.resolve(0)}
        slug="loja-teste"
      />,
    )
    expect(screen.getByRole('link', { name: 'Ver minha página' })).toHaveAttribute(
      'href',
      '/stores/loja-teste',
    )
  })
})
