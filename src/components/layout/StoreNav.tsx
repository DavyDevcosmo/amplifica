'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { storeNavItems } from '@/components/layout/navItems'
import { cn } from '@/lib/utils'

// Links principais, centralizados na segunda linha do cabeçalho. A página
// atual vai em negrito, com um traço azul embaixo (aria-current).
export function StoreNav({
  className,
  isSeller = false,
  onDark = false,
}: {
  className?: string
  isSeller?: boolean
  // Sobre o cabeçalho noite da home: links em névoa, branco no hover.
  onDark?: boolean
}) {
  const t = useTranslations('nav')
  const pathname = usePathname()

  return (
    <nav aria-label={t('main')} className={cn('flex items-center gap-8', className)}>
      {storeNavItems(isSeller).map((item) => {
        const current = pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'relative inline-flex min-h-11 items-center rounded-sm text-[0.9375rem] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2',
              onDark
                ? 'text-nevoa hover:text-white focus-visible:ring-celeste focus-visible:ring-offset-noite'
                : 'hover:text-azul focus-visible:ring-ring dark:hover:text-azul-claro',
              current ? 'font-bold' : 'font-medium',
            )}
          >
            {t(item.key)}
            {current && (
              <span
                aria-hidden
                className={cn(
                  'absolute inset-x-0 bottom-1 h-0.5 rounded-full',
                  onDark ? 'bg-azul-claro' : 'bg-azul dark:bg-azul-claro',
                )}
              />
            )}
          </Link>
        )
      })}
    </nav>
  )
}
