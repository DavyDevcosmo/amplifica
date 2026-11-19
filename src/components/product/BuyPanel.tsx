'use client'

import { CheckIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { startCheckoutAction } from '@/actions/checkoutActions'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { cn, formatCurrency } from '@/lib/utils'

// Preço e ações de compra, dentro do painel branco da página de produto (as
// cores são fixas: o painel é branco nos dois temas). "Comprar agora" cria o
// pedido e já abre o pagamento da Stripe, sem passar por tela de confirmação;
// sem login, leva ao login e volta para este produto. Produto grátis segue
// para o checkout. "Adicionar ao carrinho" ainda só alterna o estado visual.
export function BuyPanel({
  slug,
  priceCents,
  compareAtCents,
  discount,
}: {
  slug: string
  priceCents: number
  compareAtCents?: number
  discount: number
}) {
  const t = useTranslations('product')
  const tCard = useTranslations('productCard')
  const locale = useLocale()
  const tCheckout = useTranslations('checkout')
  const router = useRouter()
  const [inCart, setInCart] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [redirecting, setRedirecting] = useState(false)
  const [isPending, startTransition] = useTransition()
  const busy = isPending || redirecting
  const free = priceCents === 0

  function buyNow() {
    setError(null)
    startTransition(async () => {
      const result = await startCheckoutAction({ items: [{ productSlug: slug }] })
      if (!result.success) {
        if (result.code === 'SESSION_EXPIRED') {
          router.push(`/login?callbackUrl=${encodeURIComponent(`/products/${slug}`)}`)
          return
        }
        setError(result.error)
        return
      }
      setRedirecting(true)
      window.location.assign(result.data.url)
    })
  }

  return (
    <div className="flex flex-col gap-3.5 border-t border-ardosia/20 pt-5">
      <div className="flex flex-col gap-1">
        {discount > 0 && compareAtCents && (
          <div className="flex items-center gap-2.5">
            <s className="text-[0.9375rem] leading-5 text-ardosia">
              {formatCurrency(compareAtCents, { locale })}
            </s>
            <span className="rounded-full bg-azul/12 px-2.5 py-0.5 text-xs leading-[1.125rem] font-bold text-azul-forte">
              <span className="sr-only">{t('discount', { percent: discount })}</span>
              <span aria-hidden>-{discount}%</span>
            </span>
          </div>
        )}
        <span className="font-display text-[2.375rem] leading-none tabular-nums">
          {free ? tCard('free') : formatCurrency(priceCents, { locale })}
        </span>
        {!free && (
          <span className="text-[0.8125rem] leading-[1.125rem] text-ardosia">
            {t('buy.payment')}
          </span>
        )}
      </div>

      {free ? (
        <Link
          href={`/checkout?produto=${slug}`}
          className={cn(
            buttonVariants({ size: 'pill-lg' }),
            'w-full text-sm tracking-[0.14em]',
          )}
        >
          {t('buy.downloadFree')}
        </Link>
      ) : (
        <Button
          type="button"
          size="pill-lg"
          disabled={busy}
          onClick={buyNow}
          className="w-full text-sm tracking-[0.14em]"
        >
          {busy ? <Spinner aria-hidden /> : null}
          {busy ? tCheckout('redirecting') : t('buy.buyNow')}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm leading-5 text-destructive-strong">
          {error}
        </p>
      ) : null}
      {!free && (
        <button
          type="button"
          aria-pressed={inCart}
          onClick={() => setInCart((value) => !value)}
          className={cn(
            buttonVariants({ variant: 'outline-strong', size: 'pill-lg' }),
            'h-13 w-full border-marinho/35 text-marinho hover:bg-marinho/5',
          )}
        >
          {inCart && <CheckIcon aria-hidden className="size-4" strokeWidth={2.2} />}
          {t(inCart ? 'buy.inCart' : 'buy.addToCart')}
        </button>
      )}
    </div>
  )
}
