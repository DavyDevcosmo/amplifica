'use client'

import { useState, useTransition } from 'react'

/**
 * "Comprar agora": cria o pedido e abre o pagamento da Stripe, sem tela de
 * confirmação no meio. Sem login, leva ao login e volta para `returnTo` (por
 * padrão, a página em que a pessoa está). A action é importada na hora do
 * clique para não entrar no módulo de quem só mostra o botão.
 */
export function useBuyNow(slug: string, returnTo?: string) {
  const [error, setError] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const [isPending, startTransition] = useTransition()

  function buy() {
    setError(null)
    startTransition(async () => {
      const { startCheckoutAction } = await import('@/actions/checkoutActions')
      const result = await startCheckoutAction({ items: [{ productSlug: slug }] })
      if (!result.success) {
        if (result.code === 'SESSION_EXPIRED') {
          const back =
            returnTo ?? `${window.location.pathname}${window.location.search}`
          window.location.assign(`/login?callbackUrl=${encodeURIComponent(back)}`)
          return
        }
        setError(result.error)
        return
      }
      setRedirecting(true)
      window.location.assign(result.data.url)
    })
  }

  return { buy, busy: isPending || redirecting, error }
}
