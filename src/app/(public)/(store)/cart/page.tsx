import { ChevronLeftIcon } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CartCountBadge } from '@/components/cart/CartCountBadge'
import { CartList } from '@/components/cart/CartList'
import { PageHeading } from '@/components/layout/PageHeading'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('cartPage')
  return { title: t('meta') }
}

export default async function CartPage() {
  const t = await getTranslations('cartPage')
  return (
    <div className="mx-auto flex w-full max-w-340 flex-col gap-6 px-4 py-6 lg:px-8 md:py-10">
      <Link
        href="/products"
        className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-sm pr-2 text-sm font-medium text-ardosia outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronLeftIcon aria-hidden className="size-4" />
        {t('back')}
      </Link>
      <CartList
        heading={
          <>
            <PageHeading className="text-[1.75rem] font-normal lg:text-[1.75rem]">
              {t('title')}
            </PageHeading>
            <CartCountBadge />
          </>
        }
      />
    </div>
  )
}
