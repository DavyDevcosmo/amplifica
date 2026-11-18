'use client'

import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { startCheckoutAction } from '@/actions/checkoutActions'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

// Pede à action o pedido + a URL da Stripe e leva o comprador para lá. Mantém
// o botão ocupado até a página trocar, para não gerar dois pedidos num duplo clique.
export function CheckoutButton({ slugs }: { slugs: string[] }) {
  const t = useTranslations('checkout')
  const [error, setError] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const [isPending, startTransition] = useTransition()
  const busy = isPending || redirecting

  function pay() {
    setError(null)
    startTransition(async () => {
      const result = await startCheckoutAction({
        items: slugs.map((productSlug) => ({ productSlug })),
      })
      if (!result.success) {
        setError(result.error)
        return
      }
      setRedirecting(true)
      window.location.assign(result.data.url)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        size="lg"
        disabled={busy}
        onClick={pay}
        className="h-12 w-full px-6 font-bold sm:w-fit"
      >
        {busy ? <Spinner aria-hidden /> : null}
        {busy ? t('redirecting') : t('pay')}
      </Button>
      {error ? (
        <p role="alert" className="text-sm leading-[1.3125rem] text-destructive-strong">
          {error}
        </p>
      ) : null}
    </div>
  )
}
