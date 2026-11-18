'use client'

import { PlayIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

// Vídeo do vendedor no YouTube. Começa como miniatura + botão e só carrega o
// player (domínio sem cookies) no clique: a página não paga o peso do iframe
// de quem não vai assistir.
export function YoutubeEmbed({ videoId, title }: { videoId: string; title: string }) {
  const t = useTranslations('product.video')
  const [playing, setPlaying] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      <h3 className="type-eyebrow text-celeste">{t('title')}</h3>
      <div className="relative aspect-video w-full overflow-hidden rounded-card border border-celeste/25 bg-noite-3">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={t('play', { title })}
            className="group/play absolute inset-0 grid place-items-center outline-none focus-visible:ring-2 focus-visible:ring-celeste focus-visible:ring-inset"
          >
            {/* biome-ignore lint/performance/noImgElement: miniatura do YouTube, sem otimização do Next */}
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover"
            />
            <span
              aria-hidden
              className="relative grid size-18 place-items-center rounded-full bg-azul text-white group-hover/play:bg-azul-forte"
            >
              <PlayIcon className="size-6.5 fill-current" />
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
