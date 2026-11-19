import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { ProducerAvatar } from '@/components/producer/ProducerAvatar'
import type { ProductDetail } from '@/components/product/productTypes'
import { ReviewForm } from '@/components/product/ReviewForm'
import { StarRating } from '@/components/product/StarRating'
import type { MyReviewState } from '@/server/queries/productReviewQueries'

// Faixa de avaliações da página de produto: resumo (média + distribuição) e a
// lista de quem comprou. Sem avaliações, um estado vazio honesto (marketplace
// novo). O formulário de avaliação entra quando existir compra/Entitlement
// pra checar quem pode avaliar.
export async function ProductReviews({
  slug,
  rating,
  reviews,
  viewer,
}: Pick<ProductDetail, 'rating' | 'reviews'> & {
  slug: string
  viewer: MyReviewState
}) {
  const t = await getTranslations('product.reviews')
  const locale = await getLocale()
  const average = rating.average.toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

  return (
    <section
      id="avaliacoes"
      aria-labelledby="avaliacoes-titulo"
      className="scroll-mt-24 bg-background py-18 lg:py-28"
    >
      <div className="mx-auto max-w-340 px-4 lg:px-8">
        <div className="flex max-w-215 flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2
              id="avaliacoes-titulo"
              className="font-display text-[1.75rem] leading-none lg:text-4xl"
            >
              {t('title')}
            </h2>
            <span className="text-[0.8125rem] leading-[1.125rem] text-muted-foreground">
              {t('note')}
            </span>
          </div>

          {viewer.state === 'canReview' ? (
            <ReviewForm slug={slug} />
          ) : (
            <p className="text-[0.9375rem] leading-[1.4375rem] text-muted-foreground">
              {viewer.state === 'signedOut' ? (
                <>
                  <Link
                    href={`/login?callbackUrl=${encodeURIComponent(`/products/${slug}`)}`}
                    className="rounded-sm font-semibold text-azul underline underline-offset-3 dark:text-azul-claro"
                  >
                    {t('form.signIn')}
                  </Link>{' '}
                  {t('form.signedOut')}
                </>
              ) : (
                t('form.notBuyer')
              )}
            </p>
          )}

          {rating.count === 0 ? (
            <div className="flex flex-col gap-1.5 rounded-card border border-dashed border-border bg-card p-6">
              <span className="font-display text-lg leading-tight">
                {t('emptyTitle')}
              </span>
              <span className="text-[0.9375rem] leading-[1.4375rem] text-muted-foreground">
                {t('empty')}
              </span>
            </div>
          ) : (
            <>
              <div className="grid items-center gap-x-10 gap-y-6 rounded-card bg-card p-6 sm:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex flex-col gap-1.5">
                  <span className="font-display text-[2.6875rem] leading-[1.05]">
                    {average}
                  </span>
                  <StarRating rating={rating.average} starClassName="size-4.5" />
                  <span className="text-sm leading-5 text-muted-foreground">
                    {t('summary', { count: rating.count })}
                  </span>
                </div>
                <ul aria-label={t('distribution')} className="flex flex-col gap-2">
                  {rating.distribution.map((amount, index) => {
                    const stars = 5 - index
                    const percent = rating.count
                      ? Math.round((amount / rating.count) * 100)
                      : 0
                    return (
                      <li
                        key={stars}
                        className="grid grid-cols-[3.5rem_minmax(0,1fr)_1.75rem] items-center gap-3 text-[0.8125rem] leading-[1.125rem]"
                      >
                        <span>{t('starRow', { stars })}</span>
                        <span
                          aria-hidden
                          className="h-2 overflow-hidden rounded-full bg-background"
                        >
                          <span
                            className="block h-full rounded-full bg-azul"
                            style={{ width: `${percent}%` }}
                          />
                        </span>
                        <span className="text-right text-muted-foreground tabular-nums">
                          {amount}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <ul className="flex flex-col">
                {reviews.map((review) => (
                  <li
                    key={review.id}
                    className="flex flex-col gap-2.5 border-t border-border py-6"
                  >
                    <div className="flex items-center gap-3">
                      <ProducerAvatar
                        name={review.name}
                        className="size-9 [&_span]:text-sm"
                      />
                      <strong className="text-[0.9375rem] leading-5 font-medium">
                        {review.name}
                      </strong>
                    </div>
                    <span
                      role="img"
                      aria-label={t('starsLabel', { rating: review.rating })}
                    >
                      <StarRating rating={review.rating} starClassName="size-5" />
                    </span>
                    <p className="text-[0.8125rem] leading-[1.125rem] text-muted-foreground">
                      {t('reviewedOn', {
                        date: new Date(review.date).toLocaleDateString(locale, {
                          dateStyle: 'long',
                        }),
                      })}
                    </p>
                    <p className="max-w-[64ch] text-[0.9375rem] leading-6 whitespace-pre-line [overflow-wrap:anywhere]">
                      {review.text}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
