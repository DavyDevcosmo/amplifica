import 'server-only'
import { NextResponse } from 'next/server'
import { getCurrentSeller } from '@/server/queries/sellerQueries'
import { createDashboardLink } from '@/server/services/stripeConnectService'

// Abre o painel Express da Stripe (saldo e saques) com um login link de uso
// único, gerado a cada clique.
export async function GET(request: Request) {
  const payouts = new URL('/seller/payouts', request.url)

  const context = await getCurrentSeller()
  if (!context?.seller.stripeAccountId || context.seller.status === 'SUSPENDED') {
    return NextResponse.redirect(payouts, 303)
  }

  try {
    const url = await createDashboardLink(context.seller.id)
    return NextResponse.redirect(url, 303)
  } catch (error) {
    console.error('[stripe] dashboard link', error)
    payouts.searchParams.set('stripe', 'erro')
    return NextResponse.redirect(payouts, 303)
  }
}
