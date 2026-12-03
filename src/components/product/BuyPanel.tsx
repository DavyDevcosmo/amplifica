'use client'

import { CheckIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ClaimFreeButton } from '@/components/product/ClaimFreeButton'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useBuyNow } from '@/hooks/useBuyNow'
import { useCart } from '@/hooks/useCart'
import { cn, formatCurrency } from '@/lib/utils'

// Preço e ações de compra, dentro do painel branco da página de produto (as
// cores são fixas: o painel é branco nos dois temas). "Comprar agora" cria o
// pedido e já abre o pagamento da Stripe, sem passar por tela de confirmação;
// sem login, leva ao login e volta para este produto. Produto grátis libera
// o download direto (sem Stripe) e leva a "Minhas compras". "Adicionar ao carrinho" guarda o produto no carrinho local
// (rascunho; o preço é conferido no servidor ao pagar) e, sem login, leva ao
// login e volta para este produto.
export function BuyPanel({
  productId,
  slug,
  title,
  coverUrl,
  description,
  seller,
  signedIn,
  priceCents,
  compareAtCents,
  discount,
}: {
  productId: string
  slug: string
  title: string
  coverUrl?: string
  // Vão junto para o carrinho, que mostra descrição e produtor em cada linha.
  description?: string
  seller?: { name: string; slug: string; avatarUrl?: string }
  signedIn: boolean
  priceCents: number
  compareAtCents?: number
  discount: number
}) {
  const t = useTranslations('product')
  const tCard = useTranslations('productCard')
  const locale = useLocale()
  const tCheckout = useTranslations('checkout')
  const router = useRouter()
  const { has, toggle } = useCart()
  const inCart = has(productId)
  const { buy, busy, error } = useBuyNow(slug, `/products/${slug}`)
  const free = priceCents === 0

  function handleCart() {
    if (!signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/products/${slug}`)}`)
      return
    }
    toggle({
      id: productId,
      slug,
      title,
      priceCents,
      coverUrl,
      description,
      compareAtCents,
      sellerName: seller?.name,
      sellerSlug: seller?.slug,
      sellerAvatarUrl: seller?.avatarUrl,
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
        <ClaimFreeButton
          slug={slug}
          returnTo={`/products/${slug}`}
          size="pill-lg"
          className="w-full text-sm tracking-[0.14em]"
        >
          {t('buy.downloadFree')}
        </ClaimFreeButton>
      ) : (
        <Button
          type="button"
          size="pill-lg"
          disabled={busy}
          onClick={buy}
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
          onClick={handleCart}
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
