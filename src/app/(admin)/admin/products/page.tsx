import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { ReviewQueue } from '@/components/admin/ReviewQueue'
import { SellerPageHeader } from '@/components/seller/shell/SellerPageHeader'
import { requireRole } from '@/lib/auth'
import { getReviewQueue } from '@/server/queries/adminQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.meta')
  return { title: t('queue') }
}

export default async function AdminProductsPage() {
  // O guard do layout não roda de novo em navegação no client: confere aqui.
  await requireRole('ADMIN', '/admin/products')
  const [rows, t] = await Promise.all([
    getReviewQueue(),
    getTranslations('admin.queue'),
  ])

  return (
    <div className="flex flex-col gap-6">
      <SellerPageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <p className="text-[0.8125rem] font-semibold text-ardosia" aria-live="polite">
            {t('count', { count: rows.length })}
          </p>
        }
      />
      <ReviewQueue rows={rows} />
    </div>
  )
}
