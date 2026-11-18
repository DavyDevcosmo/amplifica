'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useId, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { approveRevisionAction, rejectRevisionAction } from '@/actions/reviewActions'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { REJECTION_REASON_MAX, REJECTION_REASON_MIN } from '@/schemas/reviewSchema'

// Aprovar ou rejeitar a versão. Rejeitar abre o campo do motivo, que o
// vendedor vai ler; o botão de envio só libera com o mínimo de caracteres.
export function ReviewDecision({ revisionId }: { revisionId: string }) {
  const t = useTranslations('admin.decision')
  const router = useRouter()
  const reasonId = useId()
  const [pending, startTransition] = useTransition()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const trimmed = reason.trim().length
  const reasonOk = trimmed >= REJECTION_REASON_MIN && trimmed <= REJECTION_REASON_MAX

  function run(
    action: () => Promise<{ success: boolean; error?: string }>,
    done: string,
  ) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? null)
        return
      }
      toast.success(done)
      router.push('/admin/products')
    })
  }

  return (
    <section
      aria-labelledby={`${reasonId}-title`}
      className="flex flex-col gap-4 rounded-card bg-card p-5 md:p-6"
    >
      <div className="flex flex-col gap-1.5">
        <h2 id={`${reasonId}-title`} className="text-lg leading-6 font-bold">
          {t('title')}
        </h2>
        <p className="text-sm leading-5 text-ardosia">{t('text')}</p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm leading-5 text-destructive-strong"
        >
          {error}
        </p>
      ) : null}

      {rejecting ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!reasonOk) return
            run(() => rejectRevisionAction({ revisionId, reason }), t('rejected'))
          }}
        >
          <div className="flex flex-col gap-2">
            <label htmlFor={reasonId} className="text-[0.8125rem] font-bold">
              {t('reasonLabel')}
            </label>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={REJECTION_REASON_MAX}
              rows={5}
              autoFocus
              aria-describedby={`${reasonId}-help`}
              className="min-h-32 rounded-xl text-[0.9375rem] leading-[1.4375rem] md:text-[0.9375rem]"
            />
            <div
              id={`${reasonId}-help`}
              className="flex items-start justify-between gap-3 text-[0.8125rem] leading-[1.1875rem] text-ardosia"
            >
              <span>{t('reasonHelp')}</span>
              <span
                className={cn(
                  'tabular-nums',
                  !reasonOk && trimmed > 0 && 'text-destructive-strong',
                )}
              >
                {t('reasonCount', { count: trimmed, max: REJECTION_REASON_MAX })}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="submit"
              size="touch"
              disabled={!reasonOk || pending}
              className="rounded-full bg-destructive-strong text-white hover:bg-destructive-strong/90"
            >
              {t('sendReject')}
            </Button>
            <Button
              type="button"
              size="touch"
              variant="ghost"
              className="rounded-full"
              disabled={pending}
              onClick={() => {
                setRejecting(false)
                setError(null)
              }}
            >
              {t('cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2.5">
          <Button
            type="button"
            size="touch"
            disabled={pending}
            className="rounded-full bg-azul text-white hover:bg-azul-forte"
            onClick={() => run(() => approveRevisionAction(revisionId), t('approved'))}
          >
            {t('approve')}
          </Button>
          <Button
            type="button"
            size="touch"
            variant="outline-strong"
            disabled={pending}
            className="rounded-full text-destructive-strong"
            onClick={() => setRejecting(true)}
          >
            {t('reject')}
          </Button>
        </div>
      )}
    </section>
  )
}
