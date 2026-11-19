'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import { saveProductReviewAction } from '@/actions/productReviewActions'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { REVIEW_TEXT_MAX } from '@/schemas/productReviewSchema'

const STAR_PATH =
  'M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z'

// Formulário de avaliação de quem comprou: nota de 1 a 5 (grupo de rádios,
// funciona com teclado) e um texto curto. Depois de enviar, os campos voltam
// vazios; enviar de novo troca a avaliação anterior.
export function ReviewForm({ slug }: { slug: string }) {
  const t = useTranslations('product.reviews.form')
  const router = useRouter()
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const result = await saveProductReviewAction({ productSlug: slug, rating, text })
      if (!result.success) {
        setError(result.error)
        return
      }
      setRating(0)
      setText('')
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-6"
    >
      <h3 className="font-display text-xl leading-tight">{t('title')}</h3>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm leading-5 font-semibold">{t('rating')}</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <label
              key={star}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="rating"
                value={star}
                checked={rating === star}
                onChange={() => setRating(star)}
                className="peer sr-only"
                aria-label={t('star', { count: star })}
              />
              <svg viewBox="0 0 24 24" aria-hidden className="size-7">
                <path
                  d={STAR_PATH}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  className={cn(
                    'stroke-azul',
                    star <= rating ? 'fill-azul' : 'fill-transparent',
                  )}
                />
              </svg>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="review-text" className="text-sm leading-5 font-semibold">
          {t('text')}
        </label>
        <Textarea
          id="review-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={REVIEW_TEXT_MAX}
          rows={4}
          placeholder={t('placeholder')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          size="lg"
          disabled={isPending || rating === 0}
          className="h-12 px-6 font-bold"
        >
          {isPending ? <Spinner aria-hidden /> : null}
          {t('submit')}
        </Button>
        {saved ? (
          <p role="status" className="text-sm leading-5 text-muted-foreground">
            {t('saved')}
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm leading-[1.3125rem] text-destructive-strong">
          {error}
        </p>
      ) : null}
    </form>
  )
}
