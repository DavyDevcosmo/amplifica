'use client'

import { PauseIcon, PlayIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

// Vídeo de fundo da hero: close das mãos numa guitarra sob luz de palco, em
// loop, mudo. É decorativo (aria-hidden): quem carrega a mensagem é o título.
// A capa estática aparece primeiro e é o que conta para o LCP. Toca só depois
// de hidratar e só sem "reduzir movimento"; se o navegador bloquear o
// autoplay (modo economia no iPhone, por exemplo), fica a capa e o botão
// oferece tocar. O botão de pausar existe porque o loop passa de 5 s (WCAG 2.2.2).
// Toca e reflete o resultado: o play() é rejeitado quando o autoplay é barrado.
function start(video: HTMLVideoElement, setPlaying: (playing: boolean) => void) {
  video.play().then(
    () => setPlaying(true),
    () => setPlaying(false),
  )
}

export function HeroVideo({ className }: { className?: string }) {
  const t = useTranslations('home.hero')
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!reduce.matches && ref.current) start(ref.current, setPlaying)
  }, [])

  function toggle() {
    const video = ref.current
    if (!video) return
    if (playing) {
      video.pause()
      setPlaying(false)
    } else {
      start(video, setPlaying)
    }
  }

  return (
    <div className={cn('relative', className)}>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="metadata"
        poster="/images/home-hero-palco.webp"
        aria-hidden="true"
        tabIndex={-1}
        className="hero-video size-full object-cover object-[45%_50%] lg:object-[40%_50%]"
      >
        <source src="/videos/home-hero.mp4" type="video/mp4" />
      </video>
      {/* Base do vídeo sumindo no fundo noite, para as garantias abaixo. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[26%] bg-linear-to-b from-transparent to-noite lg:h-[38%]"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t('pauseVideo') : t('playVideo')}
        className="absolute right-4 bottom-4 z-10 grid size-11 place-items-center rounded-full border border-white/30 bg-noite/55 text-white outline-none transition-colors hover:bg-noite/80 focus-visible:ring-2 focus-visible:ring-celeste focus-visible:ring-offset-2 focus-visible:ring-offset-noite lg:right-8 lg:bottom-7"
      >
        {playing ? (
          <PauseIcon aria-hidden className="size-4.5" fill="currentColor" />
        ) : (
          <PlayIcon aria-hidden className="size-4.5" fill="currentColor" />
        )}
      </button>
    </div>
  )
}
