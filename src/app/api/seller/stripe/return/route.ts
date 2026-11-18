import 'server-only'
import { NextResponse } from 'next/server'
import { getCurrentSeller } from '@/server/queries/sellerQueries'
import { syncStripeAccountStatus } from '@/server/services/stripeConnectService'

// `return_url` do cadastro da Stripe. Voltar daqui NÃO quer dizer que o
// cadastro terminou (o vendedor pode ter clicado em "salvar para depois"):
// relê a conta e grava o status real antes de mostrar Recebimentos.
export async function GET(request: Request) {
  const payouts = new URL('/seller/payouts', request.url)

  const context = await getCurrentSeller()
  if (context && context.seller.status !== 'SUSPENDED') {
    try {
      await syncStripeAccountStatus(context.seller.id)
    } catch (error) {
      console.error('[stripe] sync on return', error)
      payouts.searchParams.set('stripe', 'erro')
    }
  }
  return NextResponse.redirect(payouts, 303)
}
