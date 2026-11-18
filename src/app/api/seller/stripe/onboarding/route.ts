import 'server-only'
import { NextResponse } from 'next/server'
import { getCurrentSeller } from '@/server/queries/sellerQueries'
import { createOnboardingLink } from '@/server/services/stripeConnectService'

// Leva o vendedor ao cadastro hospedado pela Stripe. É GET porque a Stripe
// também chama esta URL como `refresh_url` quando o link expira: cada visita
// gera um link novo (de uso único) e redireciona. Sem sessão de vendedor, cai
// em Recebimentos, que aplica o guard (login / onboarding de vendedor).
export async function GET(request: Request) {
  const payouts = new URL('/seller/payouts', request.url)

  const context = await getCurrentSeller()
  if (!context || context.seller.status === 'SUSPENDED') {
    return NextResponse.redirect(payouts, 303)
  }

  try {
    const url = await createOnboardingLink(context.seller.id)
    return NextResponse.redirect(url, 303)
  } catch (error) {
    console.error('[stripe] onboarding link', error)
    payouts.searchParams.set('stripe', 'erro')
    return NextResponse.redirect(payouts, 303)
  }
}
