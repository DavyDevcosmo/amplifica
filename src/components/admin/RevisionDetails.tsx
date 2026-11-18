import { ChevronLeftIcon, DownloadIcon, ExternalLinkIcon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { formatBrasiliaShortDate, formatBrasiliaTime } from '@/lib/brasiliaTime'
import { cn, formatCurrency, formatFileSize } from '@/lib/utils'
import type { RevisionReview } from '@/server/queries/adminQueries'
import { ReviewDecision } from './ReviewDecision'

const FOCUS =
  'outline-none focus-visible:ring-2 focus-visible:ring-azul focus-visible:ring-offset-2'

// Página de análise de uma versão: todo o material que o vendedor enviou, à
// esquerda, e a decisão (ou o resultado, se já foi analisada) à direita.
export function RevisionDetails({ revision }: { revision: RevisionReview }) {
  const t = useTranslations('admin.review')
  const tForm = useTranslations('seller.productForm')
  const tDevices = useTranslations('admin.devices')
  const locale = useLocale()
  const empty = t('empty')
  const when = (date: Date) => ({
    date: formatBrasiliaShortDate(date, locale),
    time: formatBrasiliaTime(date, locale),
  })

  const kinds = revision.kinds
    .map((kind) =>
      kind === 'OTHER' && revision.kindOther
        ? revision.kindOther
        : tForm.has(`info.kinds.${kind}.label`)
          ? tForm(`info.kinds.${kind}.label`)
          : kind,
    )
    .join(' + ')
  const styles = [
    ...revision.styles,
    ...(revision.styleOther ? [revision.styleOther] : []),
  ]
  const captureKind = revision.captureKind
    ? revision.captureKind === 'OTHER' && revision.captureKindOther
      ? revision.captureKindOther
      : tForm(`classification.captureKinds.${revision.captureKind}`)
    : null
  const price =
    revision.priceCents === null
      ? t('noPrice')
      : revision.priceCents === 0
        ? t('free')
        : formatCurrency(revision.priceCents, { locale })

  const cover = revision.files.find((file) => file.kind === 'COVER_IMAGE')
  const preview = revision.files.find((file) => file.kind === 'PREVIEW_AUDIO')
  const deliverables = revision.files.filter((file) => file.kind === 'DELIVERABLE')

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link
          href="/admin/products"
          className={cn(
            'inline-flex min-h-11 items-center gap-1.5 self-start rounded-full text-[0.8125rem] font-semibold text-ardosia hover:text-foreground',
            FOCUS,
          )}
        >
          <ChevronLeftIcon aria-hidden className="size-4" />
          {t('back')}
        </Link>
        <p className="type-eyebrow text-azul">
          {revision.isEdit
            ? t('eyebrowEdit')
            : t('eyebrowNew', { version: revision.version })}
        </p>
        <h1 className="font-display text-[clamp(1.625rem,2.6vw,2.125rem)] leading-[1.05] text-marinho wrap-anywhere dark:text-foreground">
          {revision.title || empty}
        </h1>
        <p className="text-[0.9375rem] leading-[1.375rem] text-ardosia">
          {revision.seller.displayName}
          {revision.seller.isFounder ? ` · ${t('founder')}` : null}
          {revision.submittedAt
            ? ` · ${t('submitted', when(revision.submittedAt))}`
            : null}
        </p>
        {revision.isEdit && revision.liveVersion !== null ? (
          <p className="rounded-xl bg-azul/10 px-3.5 py-2.5 text-sm leading-5 text-azul-forte dark:bg-azul/20 dark:text-azul-claro">
            {t('replaces', { version: revision.version, live: revision.liveVersion })}
          </p>
        ) : null}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4.5">
          <Section title={t('sections.media')}>
            <div className="grid gap-4 md:grid-cols-[12rem_minmax(0,1fr)]">
              <Field label={t('fields.cover')}>
                {cover?.publicUrl ? (
                  // biome-ignore lint/performance/noImgElement: capa vem do bucket público do R2, sem otimização do Next
                  <img
                    src={cover.publicUrl}
                    alt={t('coverAlt', { title: revision.title })}
                    className="aspect-square w-full max-w-48 rounded-tile object-cover"
                  />
                ) : (
                  <Muted>{cover ? t('noFileUrl') : t('noCover')}</Muted>
                )}
              </Field>
              <div className="flex min-w-0 flex-col gap-4">
                <Field label={t('fields.previewAudio')}>
                  {preview?.publicUrl ? (
                    <div className="flex flex-col gap-2">
                      {/* biome-ignore lint/a11y/useMediaCaption: prévia instrumental, sem fala */}
                      <audio
                        controls
                        preload="none"
                        src={preview.publicUrl}
                        className="w-full"
                      />
                      <span className="text-xs text-ardosia">{preview.fileName}</span>
                    </div>
                  ) : (
                    <Muted>{preview ? t('noFileUrl') : t('noPreview')}</Muted>
                  )}
                </Field>
                <Field label={t('fields.youtube')}>
                  {revision.youtubeUrl ? (
                    <a
                      href={revision.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'inline-flex min-h-11 items-center gap-1.5 self-start rounded-full font-semibold break-all text-azul underline-offset-4 hover:underline',
                        FOCUS,
                      )}
                    >
                      {revision.youtubeUrl}
                      <ExternalLinkIcon aria-hidden className="size-4 flex-none" />
                    </a>
                  ) : (
                    <Muted>{empty}</Muted>
                  )}
                </Field>
              </div>
            </div>
          </Section>

          <Section title={t('sections.deliverables')}>
            {deliverables.length === 0 ? (
              <Muted>{t('noDeliverables')}</Muted>
            ) : (
              <ul className="flex flex-col">
                {deliverables.map((file) => (
                  <li
                    key={file.id}
                    className="flex items-center gap-3 border-t border-ardosia/15 py-3 first:border-t-0 first:pt-0 last:pb-0"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold wrap-anywhere">
                        {file.fileName}
                      </span>
                      <span className="text-xs text-ardosia">
                        {formatFileSize(file.sizeBytes, locale)} · {file.contentType}
                      </span>
                    </span>
                    {/* rota do servidor que responde 302 para a URL assinada */}
                    <a
                      href={`/api/admin/files/${file.id}`}
                      aria-label={t('downloadLabel', { name: file.fileName })}
                      className={cn(
                        'inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[1.5px] border-marinho px-4 text-[0.8125rem] font-bold text-marinho hover:bg-marinho hover:text-white dark:border-foreground dark:text-foreground',
                        FOCUS,
                      )}
                    >
                      <DownloadIcon aria-hidden className="size-4" />
                      {t('download')}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title={t('sections.page')}>
            <Field label={t('fields.title')}>
              {revision.title || <Muted>{empty}</Muted>}
            </Field>
            <Field label={t('fields.shortDescription')}>
              {revision.shortDescription || <Muted>{empty}</Muted>}
            </Field>
            <Field label={t('fields.about')}>
              {revision.description ? (
                <p className="whitespace-pre-line">{revision.description}</p>
              ) : (
                <Muted>{empty}</Muted>
              )}
            </Field>
            <Field label={t('fields.includes')}>
              {revision.includes.length > 0 ? (
                <ul className="list-disc pl-5">
                  {revision.includes.map((item, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: itens podem se repetir
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                <Muted>{empty}</Muted>
              )}
            </Field>
            {revision.changelog ? (
              <Field label={t('fields.changelog')}>
                <p className="whitespace-pre-line">{revision.changelog}</p>
              </Field>
            ) : null}
          </Section>

          <Section title={t('sections.classification')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('fields.kinds')}>{kinds || <Muted>{empty}</Muted>}</Field>
              <Field label={t('fields.styles')}>
                {styles.length > 0 ? styles.join(', ') : <Muted>{empty}</Muted>}
              </Field>
              <Field label={t('fields.capturedAmp')}>
                {revision.capturedAmp || <Muted>{empty}</Muted>}
              </Field>
              <Field label={t('fields.captureKind')}>
                {captureKind ?? <Muted>{empty}</Muted>}
              </Field>
            </div>
          </Section>

          <Section title={t('sections.price')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('fields.price')}>
                <span className="font-semibold tabular-nums">{price}</span>
              </Field>
              <Field label={t('fields.compatibility')}>
                {revision.compatibility.length > 0 ? (
                  revision.compatibility.map((device) => tDevices(device)).join(', ')
                ) : (
                  <Muted>{empty}</Muted>
                )}
              </Field>
              <Field label={t('fields.inspiredBy')}>
                {revision.inspiredBy || <Muted>{empty}</Muted>}
              </Field>
            </div>
          </Section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          {revision.status === 'PENDING_REVIEW' ? (
            <ReviewDecision revisionId={revision.id} />
          ) : (
            <ReviewResult revision={revision} when={when} />
          )}
        </aside>
      </div>
    </div>
  )
}

function ReviewResult({
  revision,
  when,
}: {
  revision: RevisionReview
  when: (date: Date) => { date: string; time: string }
}) {
  const t = useTranslations('admin.result')
  const status = revision.status === 'PENDING_REVIEW' ? 'DRAFT' : revision.status
  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-5 md:p-6">
      <span
        className={cn(
          'inline-flex self-start rounded-full px-3 py-1 text-xs font-bold',
          status === 'APPROVED' && 'bg-success/12 text-success',
          status === 'REJECTED' && 'bg-destructive/10 text-destructive-strong',
          status === 'DRAFT' && 'bg-creme text-ardosia dark:bg-muted',
        )}
      >
        {t(status)}
      </span>
      {revision.reviewedAt ? (
        <p className="text-sm leading-5 text-ardosia">
          {t('by', {
            name: revision.reviewerName ?? '—',
            ...when(revision.reviewedAt),
          })}
        </p>
      ) : null}
      {revision.status === 'REJECTED' && revision.rejectionReason ? (
        <div className="flex flex-col gap-1">
          <p className="text-[0.8125rem] font-bold">{t('reason')}</p>
          <p className="text-sm leading-5 whitespace-pre-line">
            {revision.rejectionReason}
          </p>
        </div>
      ) : null}
    </section>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card bg-card p-5 md:p-6">
      <h2 className="text-lg leading-6 font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[0.8125rem] font-bold text-ardosia">{label}</span>
      <div className="text-[0.9375rem] leading-[1.4375rem] wrap-anywhere">
        {children}
      </div>
    </div>
  )
}

function Muted({ children }: { children: ReactNode }) {
  return <span className="text-ardosia italic">{children}</span>
}
