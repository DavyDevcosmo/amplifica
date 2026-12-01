'use client'

import { useState, useTransition } from 'react'

/**
 * "Baixar grátis": libera o acesso ao produto grátis e leva a "Minhas compras",
 * sem passar pela Stripe. Sem login, leva ao login e volta para `returnTo` (por
 * padrão, a página em que a pessoa está). A action é importada na hora do
 * clique, como em `useBuyNow`.
 */
export function useClaimFree(slug: string, returnTo?: string) {
  const [error, setError] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const [isPending, startTransition] = useTransition()

  function claim() {
    setError(null)
    startTransition(async () => {
      const { claimFreeProductAction } = await import('@/actions/checkoutActions')
      const result = await claimFreeProductAction({ productSlug: slug })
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
      window.location.assign(result.data.redirectTo)
    })
  }

  return { claim, busy: isPending || redirecting, error }
}
