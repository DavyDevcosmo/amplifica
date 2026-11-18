import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { requireRole } from '@/lib/auth'

// Guard de UX da área da equipe: sem sessão vai para o login, quem não é admin
// volta para a loja. O papel aqui vem do cookie de sessão (até 5 min de
// atraso); as actions e a rota de arquivo conferem de novo no banco.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole('ADMIN', '/admin/products')
  const t = await getTranslations('admin.shell')

  return (
    <div className="flex min-h-dvh flex-col bg-creme dark:bg-background">
      <header className="bg-marinho text-white">
        <div className="mx-auto flex min-h-14 w-full max-w-300 items-center justify-between gap-4 px-4 md:px-8">
          <Link
            href="/admin/products"
            className="flex min-h-11 items-center gap-2.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className="font-display text-lg leading-none">Amplifica</span>
            <span className="rounded-full bg-white/12 px-2.5 py-0.75 text-xs font-bold">
              {t('area')}
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full px-1 text-[0.8125rem] font-semibold text-celeste outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white"
          >
            {t('backToStore')}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-300 flex-1 px-4 pt-8 pb-14 md:px-8">
        {children}
      </main>
    </div>
  )
}
