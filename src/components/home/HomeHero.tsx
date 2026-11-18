import Image from 'next/image'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { HeroStage } from '@/components/home/HeroStage'
import { PEDALBOARD_BRANDS } from '@/components/product/productTypes'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import pedalImage from '../../../public/images/home-hero-pedal.webp'
import vortexImage from '../../../public/images/home-hero-vortex.webp'

// Hero da home: fala com quem compra. Texto à esquerda, fechado por um fio e a
// lista de pedaleiras atendidas; à direita, a pedaleira recortada na frente de
// uma gravura (traço claro com alfa, sem blend, pra sobreviver ao 3D). As duas
// camadas ficam num palco que inclina com o mouse (HeroStage) e se separam com
// o scroll (.hero-vortex / .hero-pedal em globals.css). As duas imagens
// carregam cedo e com prioridade: o LCP é a pedaleira no desktop e a espiral
// no celular, então nenhuma das duas pode ser lazy (e preload não serve pra
// LCP que muda com a tela).
export async function HomeHero() {
  const t = await getTranslations('home.hero')

  return (
    <section
      aria-labelledby="hero-titulo"
      className="overflow-hidden bg-noite-2 text-white"
    >
      <div className="mx-auto grid max-w-340 items-center gap-y-12 px-4 pt-14 pb-16 lg:min-h-160 lg:grid-cols-[1.25fr_1fr] lg:gap-x-6 lg:px-8 lg:py-16">
        <div className="relative z-10 flex flex-col items-start">
          <h1
            id="hero-titulo"
            className="max-w-[13em] font-display text-[2.25rem] leading-[1.06] text-balance sm:text-[3.25rem] lg:text-[3.75rem]"
          >
            {/* Uma frase por bloco: a primeira pesa, a segunda responde mais leve.
                Largura em em, não ch: ch muda com a fonte e o título
                quebraria diferente no fallback (CLS). */}
            <span className="block">{t('title')}</span>{' '}
            <span className="mt-1 block font-normal! text-nevoa">{t('titleEnd')}</span>
          </h1>
          <p className="mt-7 max-w-[46ch] text-base leading-[1.7] text-pretty text-nevoa/85 lg:mt-8 lg:text-[1.0625rem]">
            {t('lead')}
          </p>
          <div className="mt-10 flex flex-wrap gap-3 lg:mt-11">
            <Link
              href="/#catalogo"
              className={cn(
                buttonVariants({ size: 'pill-lg' }),
                'focus-visible:ring-celeste focus-visible:ring-offset-2 focus-visible:ring-offset-noite',
              )}
            >
              {t('cta')}
            </Link>
            <Link
              href="/#vender"
              className={cn(
                buttonVariants({ variant: 'outline-strong', size: 'pill-lg' }),
                'border-white/35 text-white hover:bg-white/8 focus-visible:ring-celeste focus-visible:ring-offset-2 focus-visible:ring-offset-noite',
              )}
            >
              {t('sell')}
            </Link>
          </div>

          {/* Fecho do bloco: a primeira dúvida de quem compra é "funciona na
              minha?". Fio fino + marcas em texto, sem logo. */}
          <div className="mt-12 w-full max-w-[34rem] border-t border-white/12 pt-5 lg:mt-14">
            <p className="text-[0.8125rem] font-medium text-celeste">{t('compat')}</p>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.9375rem] font-semibold text-white/90 [font-stretch:112%]">
              {PEDALBOARD_BRANDS.map((brand) => (
                <li key={brand}>{brand}</li>
              ))}
            </ul>
          </div>
        </div>

        <HeroStage className="relative mx-auto aspect-square w-full max-w-88 sm:max-w-120 lg:max-w-136">
          <Image
            src={vortexImage}
            alt=""
            aria-hidden
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1024px) 900px, (min-width: 640px) 760px, 560px"
            className="hero-vortex absolute top-[-22%] left-[42%] w-[175%] max-w-none -translate-x-1/2 opacity-45 [mask-image:radial-gradient(circle_closest-side,black_40%,transparent_100%)]"
          />
          <div className="hero-pedal absolute inset-0 [transform:translateZ(60px)]">
            <Image
              src={pedalImage}
              alt={t('imageAlt')}
              loading="eager"
              fetchPriority="high"
              sizes="(min-width: 1024px) 680px, (min-width: 640px) 600px, 440px"
              className="absolute top-[60%] left-1/2 w-[112%] max-w-none -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_28px_32px_rgb(0_0_0/0.55)] sm:w-[128%]"
            />
          </div>
        </HeroStage>
      </div>
    </section>
  )
}
