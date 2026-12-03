'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ProductCard } from '@/components/product/ProductCard'
import type { ProductCardData } from '@/components/product/productTypes'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Vitrine da home: os produtos mais recentes e o atalho para o catálogo
// completo em /products (onde ficam os filtros por pedaleira).
export function CatalogSection({ products }: { products: ProductCardData[] }) {
  const t = useTranslations('home.catalog')

  return (
    <section
      id="catalogo"
      aria-labelledby="catalogo-titulo"
      className="scroll-mt-24 bg-background pt-12 pb-16 lg:pt-20 lg:pb-26"
    >
      <div className="mx-auto flex max-w-340 flex-col gap-7 px-4 lg:px-8">
        {products.length === 0 ? (
          // Loja sem nenhum produto publicado: sem "ver todos" (não há o que
          // ver). Aponta quem quer vender para /sell.
          <>
            <h2
              id="catalogo-titulo"
              className="font-display text-[1.75rem] leading-[1.1] lg:text-[2.75rem]"
            >
              {t('title')}
            </h2>
            <div className="flex flex-col items-start gap-3 rounded-card border border-ardosia/25 bg-card px-6 py-10 sm:items-center sm:py-12 sm:text-center">
              <p className="font-display text-xl leading-tight font-medium">
                {t('noneTitle')}
              </p>
              <p className="max-w-[48ch] text-[0.9375rem] leading-[1.375rem] text-muted-foreground">
                {t('noneText')}
              </p>
              <Link href="/sell" className={cn(buttonVariants({ size: 'pill' }))}>
                {t('noneAction')}
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-end">
              {/* O nome da seção fica só para leitores de tela: quem vê já
                  entende pelos cards. */}
              <h2 id="catalogo-titulo" className="sr-only">
                {t('title')}
              </h2>
              <Link
                href="/products"
                className="inline-flex min-h-11 items-center rounded-sm type-label text-azul underline-offset-3 outline-none hover:underline dark:text-azul-claro focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {t('seeAll')}
              </Link>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16.5rem),1fr))] gap-x-5 gap-y-6">
              {products.map((product) => (
                <li key={product.slug}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
