import { screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import ui from '@/messages/pt-BR/ui.json'
import { renderWithIntl } from '@/test/renderWithIntl'
import { StripeRequiredNotice } from './StripeRequiredNotice'

const copy = ui.seller.productForm.stripeRequired

describe('StripeRequiredNotice', () => {
  test('cadastro não começado: título, texto e link "Conectar com a Stripe" para Recebimentos', () => {
    renderWithIntl(<StripeRequiredNotice started={false} />)

    expect(
      screen.getByRole('heading', { name: 'Conecte a Stripe para criar produtos' }),
    ).toBeInTheDocument()
    expect(screen.getByText(copy.body)).toBeInTheDocument()
    expect(screen.queryByText(copy.pending)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conectar com a Stripe' })).toHaveAttribute(
      'href',
      '/seller/payouts',
    )
  })

  test('cadastro começado: mostra o aviso de pendente e "Continuar cadastro na Stripe"', () => {
    renderWithIntl(<StripeRequiredNotice started />)

    expect(screen.getByText(copy.pending)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Continuar cadastro na Stripe' }),
    ).toHaveAttribute('href', '/seller/payouts')
    expect(
      screen.queryByRole('link', { name: 'Conectar com a Stripe' }),
    ).not.toBeInTheDocument()
  })
})
