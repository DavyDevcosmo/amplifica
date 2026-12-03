import { HeadphonesIcon, PlayIcon, ShieldCheckIcon, ZapIcon } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { HeroVideo } from '@/components/home/HeroVideo'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const CTA =
  'h-14 rounded-full px-7 text-[1.0625rem] font-semibold focus-visible:ring-celeste focus-visible:ring-offset-2 focus-visible:ring-offset-noite'

// Hero da home: fala com quem compra, em uma frase e uma imagem. Fundo noite;
// à direita, o vídeo das mãos na guitarra sob luz de palco, que some no fundo
// pela esquerda (atrás do texto) e por cima (na emenda com o cabeçalho
// escuro da home). No celular a ordem é título, texto, botões, vídeo e
// garantias. No desktop, cabeçalho + hero ocupam a tela inteira: 9.75rem é a
// altura do StoreHeader a partir de lg (mudou o header, ajuste aqui). No
// celular o conteúdo empilhado já passa de uma tela. As garantias são verdades do produto: prévia grátis,
// compatibilidade por equipamento e download em Minhas compras.
export async function HomeHero() {
  const t = await getTranslations('home.hero')

  const proof = [
    {
      key: 'listen',
      Icon: HeadphonesIcon,
      title: t('listenTitle'),
      text: t('listenText'),
    },
    {
      key: 'compat',
      Icon: ShieldCheckIcon,
      title: t('compatTitle'),
      text: t('compatText'),
    },
    {
      key: 'download',
      Icon: ZapIcon,
      title: t('downloadTitle'),
      text: t('downloadText'),
    },
  ]

  return (
    <section
      aria-labelledby="hero-titulo"
      className="relative isolate flex flex-col overflow-hidden bg-noite text-white lg:min-h-[calc(100svh-9.75rem)]"
    >
      {/* Os blocos de texto ocupam a largura toda por cima do vídeo: sem
          pointer-events neles, o botão de pausar continua clicável. */}
      <div className="relative z-10 mx-auto w-full max-w-340 px-4 pt-8 lg:pointer-events-none lg:grid lg:flex-1 lg:content-center lg:px-8 lg:pt-[clamp(2.5rem,7vh,5rem)]">
        <div className="lg:pointer-events-auto lg:max-w-[min(43.75rem,48vw)]">
          <h1
            id="hero-titulo"
            className="text-[clamp(2.625rem,5vw,5rem)] leading-none font-[640] tracking-[-0.03em] text-balance [font-stretch:106%]"
          >
            {t('title')}{' '}
            <span className="whitespace-nowrap text-azul-claro">
              {t('titleAccent')}
            </span>
          </h1>
          <p className="mt-5 max-w-[30em] text-[clamp(1.0625rem,1.35vw,1.25rem)] leading-[1.55] text-pretty text-nevoa lg:mt-7">
            {t('lead')}
          </p>
          <div className="mt-7 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap lg:mt-10">
            <Link
              href="/products"
              className={cn(buttonVariants({ size: 'lg' }), CTA, 'gap-3')}
            >
              <PlayIcon aria-hidden className="size-4.5" fill="currentColor" />
              {t('cta')}
            </Link>
            <Link
              href="/sell"
              className={cn(
                buttonVariants({ variant: 'outline-strong', size: 'lg' }),
                CTA,
                'border-white/70 text-white hover:bg-white/8',
              )}
            >
              {t('sell')}
            </Link>
          </div>
        </div>
      </div>

      <HeroVideo className="mt-6 aspect-[4/3.4] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:aspect-auto lg:w-[min(62%,65rem)]" />

      <div className="relative z-10 mx-auto w-full max-w-340 px-4 pt-6 pb-8 lg:pointer-events-none lg:px-8 lg:pt-10 lg:pb-[clamp(2.5rem,6vh,4.5rem)]">
        <ul
          aria-label={t('proofLabel')}
          className="grid gap-3.5 text-[0.9375rem] leading-[1.3] lg:pointer-events-auto lg:flex lg:w-fit lg:flex-wrap lg:gap-0"
        >
          {proof.map(({ key, Icon, title, text }) => (
            <li
              key={key}
              className="flex items-center gap-3 lg:px-6 lg:py-1.5 lg:first:pl-0 lg:[&+&]:border-l lg:[&+&]:border-white/16"
            >
              <Icon aria-hidden strokeWidth={1.8} className="size-6.5 shrink-0" />
              <span className="flex flex-col">
                <strong className="font-semibold">{title}</strong>
                <span className="text-celeste">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
