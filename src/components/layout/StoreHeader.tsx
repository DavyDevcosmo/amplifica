import { UserIcon } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CartOwnerSync } from '@/components/cart/CartOwnerSync'
import { HeaderCart } from '@/components/layout/HeaderCart'
import {
  HEADER_TONE_CLASS,
  HeaderPreferences,
} from '@/components/layout/HeaderPreferences'
import { HeaderSearch } from '@/components/layout/HeaderSearch'
import { Logo } from '@/components/layout/Logo'
import { MobileNavMenu } from '@/components/layout/MobileNavMenu'
import { StoreNav } from '@/components/layout/StoreNav'
import { buttonVariants } from '@/components/ui/button'
import { getSession } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { getCurrentSeller } from '@/server/queries/sellerQueries'

// Cabeçalho da loja, compartilhado pelas áreas pública e do cliente. Claro,
// sem fio nem borda embaixo: quem separa o cabeçalho do conteúdo é o espaço.
// Linha 1: marca, busca e ações (tema, idioma, carrinho, entrar), cada ação
// com o nome sob o ícone. Linha 2 (lg+): os links principais, centralizados.
// Abaixo de lg a busca desce para a própria linha e os links vão para o menu.
// Lê a sessão aqui (getSession é deduplicado por request): depois de uma
// action que muda o usuário, um router.refresh() já traz o estado novo pra cá.
// `onDark` (só a home): fundo noite nos dois temas, emendando na hero escura
// com o vídeo; logo, ações e links nos tons para fundo escuro.
export async function StoreHeader({ onDark = false }: { onDark?: boolean } = {}) {
  const session = await getSession()
  const t = await getTranslations('nav')
  const signedIn = Boolean(session)
  const isSeller = signedIn && Boolean(await getCurrentSeller())

  return (
    <header className={onDark ? 'bg-noite text-white' : 'bg-card text-foreground'}>
      <CartOwnerSync userId={session?.user.id ?? null} />
      <div className="mx-auto flex max-w-340 flex-wrap items-center gap-x-3 gap-y-3 px-4 pt-4 pb-3 lg:gap-x-10 lg:px-8 lg:pt-5 lg:pb-4">
        <Link
          href="/"
          aria-label={t('home')}
          className={cn(
            'flex min-h-11 items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
            onDark
              ? 'focus-visible:ring-celeste focus-visible:ring-offset-noite'
              : 'focus-visible:ring-ring',
          )}
        >
          <Logo inverse={onDark} />
        </Link>

        <HeaderSearch
          onDark={onDark}
          className="order-last w-full lg:order-none lg:max-w-160 lg:flex-1"
        />

        <div className="ml-auto flex items-center lg:gap-1">
          <HeaderPreferences labelled tone={onDark ? 'onDark' : 'auto'} />
          <HeaderCart className={onDark ? HEADER_TONE_CLASS.onDark : undefined} />
          {/* Link de navegação de verdade — não usa o componente Button
              (Base UI força role="button" nele mesmo com render={<Link/>}). */}
          <Link
            href={signedIn ? '/account/profile' : '/login'}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'lg' }),
              'hidden h-14 min-w-16 flex-col gap-1 px-2 text-xs font-medium lg:inline-flex',
              onDark && HEADER_TONE_CLASS.onDark,
            )}
          >
            <UserIcon aria-hidden className="size-5.5" />
            {signedIn ? t('account') : t('signIn')}
          </Link>
          <MobileNavMenu
            signedIn={signedIn}
            isSeller={isSeller}
            onDark={onDark}
            className="lg:hidden"
          />
        </div>
      </div>

      <div className="mx-auto hidden max-w-340 justify-center px-8 pt-3 pb-2 lg:flex">
        <StoreNav isSeller={isSeller} onDark={onDark} />
      </div>
    </header>
  )
}
