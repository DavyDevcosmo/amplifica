import { DownloadIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getFormatter, getLocale, getTranslations } from 'next-intl/server'
import { PageHeading } from '@/components/layout/PageHeading'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { requireUser } from '@/lib/auth'
import { cn, formatCurrency } from '@/lib/utils'
import { getMyPurchases } from '@/server/queries/purchaseQueries'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('purchases')
  return { title: t('meta') }
}

// Tudo o que o usuário já comprou, por pedido. Só leitura: o acesso ao
// arquivo é liberado pelo webhook de pagamento, não por esta página.
export default async function PurchasesPage() {
  const user = await requireUser('/purchases')
  const [t, tDevices, locale, format, orders] = await Promise.all([
    getTranslations('purchases'),
    getTranslations('admin.devices'),
    getLocale(),
    getFormatter(),
    getMyPurchases(user.id),
  ])

  return (
    <div className="mx-auto flex w-full max-w-280 flex-col gap-8 px-4 py-8 md:px-8 md:py-12">
      <header className="flex flex-col gap-2">
        <PageHeading>{t('title')}</PageHeading>
        <p className="text-base text-muted-foreground">{t('subtitle')}</p>
      </header>

      {orders.length === 0 ? (
        <Card className="max-w-[36rem] items-start gap-4 rounded-card p-6 ring-0 sm:p-8">
          <h2 className="font-display text-xl">{t('emptyTitle')}</h2>
          <p className="text-[0.9375rem] leading-6 text-ardosia">{t('emptyBody')}</p>
          <Link href="/products" className={cn(buttonVariants({ size: 'lg' }))}>
            {t('emptyCta')}
          </Link>
        </Card>
      ) : (
        <ul className="flex flex-col gap-6">
          {orders.map((order) => (
            <li key={order.id}>
              <Card
                aria-labelledby={`order-${order.id}`}
                className="gap-4 rounded-card p-5 ring-0 sm:p-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 id={`order-${order.id}`} className="text-base font-semibold">
                    {t('orderDate', {
                      date: format.dateTime(order.paidAt, { dateStyle: 'long' }),
                    })}
                  </h2>
                  <p className="text-sm text-ardosia">
                    {t('orderTotal', {
                      total: formatCurrency(order.totalCents, { locale }),
                    })}
                  </p>
                </div>
                <ul className="flex flex-col">
                  {order.items.map((item, index) => (
                    <li key={item.id} className="flex flex-col">
                      {index > 0 ? <Separator /> : null}
                      <div
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3',
                          index === 0 && 'pt-0',
                          index === order.items.length - 1 && 'pb-0',
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <Link
                            href={`/products/${item.slug}`}
                            className="rounded-sm text-base font-semibold outline-none hover:text-azul focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-azul-claro"
                          >
                            {item.title}
                          </Link>
                          <p className="text-sm text-ardosia">
                            {[
                              t(`type.${item.type}`),
                              ...item.devices.map((device) => tDevices(device)),
                            ].join(' · ')}
                          </p>
                          <p className="text-sm text-ardosia">
                            {t('bySeller', { name: item.seller })}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-base font-bold">
                            {item.priceCents === 0
                              ? t('free')
                              : formatCurrency(item.priceCents, { locale })}
                          </span>
                          {item.status === 'REFUNDED' ? (
                            <Badge variant="secondary">{t('refunded')}</Badge>
                          ) : null}
                        </div>
                        {item.status === 'PAID' && item.files.length > 0 ? (
                          <ul className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                            {item.files.map((file) => (
                              <li key={file.id}>
                                <a
                                  href={`/api/downloads/${file.id}`}
                                  aria-label={t('downloadLabel', { name: file.name })}
                                  className={cn(
                                    buttonVariants({ size: 'lg' }),
                                    'w-full max-w-full gap-2 sm:w-auto',
                                  )}
                                >
                                  <DownloadIcon aria-hidden className="size-4.5" />
                                  <span className="truncate">
                                    {item.files.length > 1 ? file.name : t('download')}
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
