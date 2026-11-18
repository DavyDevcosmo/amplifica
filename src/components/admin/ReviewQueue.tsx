import { ChevronRightIcon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { formatBrasiliaShortDate, formatBrasiliaTime } from '@/lib/brasiliaTime'
import { cn } from '@/lib/utils'
import type { ReviewQueueRow } from '@/server/queries/adminQueries'

// Fila de análise: uma linha por versão enviada, a mais antiga no topo. A
// linha inteira é o link para a página da versão.
export function ReviewQueue({ rows }: { rows: ReviewQueueRow[] }) {
  const t = useTranslations('admin.queue')
  const locale = useLocale()

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-card bg-card p-6 md:p-8">
        <h2 className="text-lg leading-6 font-bold">{t('emptyTitle')}</h2>
        <p className="text-sm leading-5 text-ardosia">{t('emptyText')}</p>
      </div>
    )
  }

  return (
    <ul className="overflow-hidden rounded-card bg-card">
      {rows.map((row) => (
        <li
          key={row.revisionId}
          className="border-t border-ardosia/15 first:border-t-0"
        >
          <Link
            href={`/admin/products/${row.revisionId}`}
            className="group flex items-center gap-3.5 p-4 outline-none hover:bg-creme/60 focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-inset md:gap-5 md:px-6 dark:hover:bg-muted/40"
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-14 flex-none overflow-hidden rounded-tile',
                !row.coverUrl && 'bg-linear-135 from-marinho to-azul',
              )}
            >
              {row.coverUrl ? (
                // biome-ignore lint/performance/noImgElement: capa vem do bucket público do R2, sem otimização do Next
                <img src={row.coverUrl} alt="" className="size-full object-cover" />
              ) : null}
            </span>

            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <strong className="text-base leading-[1.375rem] font-bold wrap-anywhere">
                  {row.title}
                </strong>
                <span
                  className={cn(
                    'inline-flex rounded-full px-2.5 py-0.75 text-xs font-bold whitespace-nowrap',
                    row.isEdit
                      ? 'bg-azul/10 text-azul-forte dark:bg-azul/20 dark:text-azul-claro'
                      : 'bg-creme text-marinho dark:bg-muted dark:text-foreground',
                  )}
                >
                  {row.isEdit ? t('edit', { version: row.version }) : t('newProduct')}
                </span>
              </span>
              <span className="text-[0.8125rem] leading-[1.125rem] text-ardosia">
                {t('by', { seller: row.sellerName })}
                {row.submittedAt ? (
                  <>
                    {' · '}
                    {t('submitted', {
                      date: formatBrasiliaShortDate(row.submittedAt, locale),
                      time: formatBrasiliaTime(row.submittedAt, locale),
                    })}
                  </>
                ) : null}
              </span>
            </span>

            <span className="hidden text-[0.8125rem] font-bold text-azul md:inline">
              {t('open')}
            </span>
            <ChevronRightIcon
              aria-hidden
              className="size-5 flex-none text-ardosia transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
