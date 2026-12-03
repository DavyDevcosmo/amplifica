'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { waveformHeights } from '@/lib/waveform'

// Topo dos cards de produto: a capa enviada pelo produtor ou, sem capa, uma
// forma de onda decorativa sobre a tinta. As alturas das barras saem do slug,
// então cada produto tem sempre o mesmo desenho. Capa que falha ao carregar
// (storage fora do ar) também cai na forma de onda, em vez do ícone quebrado.
const BARS = 36
const THUMB_BARS = 11
// Capa grande: poucas barras, mais grossas (36 barras finas viram uma faixa de
// cerca no card largo).
const BLEED_BARS = 16

export function CardMedia({
  seed,
  coverUrl,
  compact = false,
  thumb = false,
  bleed = false,
  fill = false,
  children,
}: {
  seed: string
  coverUrl?: string
  // Faixa baixa: a imagem só ajuda a achar a pedaleira.
  compact?: boolean
  // Capa grande (2:1 no celular, 16:10 daí em diante) de ponta a ponta no topo do card. Sem raio próprio: o
  // card recorta os cantos com overflow-hidden.
  bleed?: boolean
  // Preenche o espaço que o pai der (capa ao lado do conteúdo, como no carrinho).
  // Sem raio próprio; o pai recorta.
  fill?: boolean
  // Miniatura quadrada ao lado do título.
  thumb?: boolean
  children?: ReactNode
}) {
  const [failed, setFailed] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  // A imagem do HTML do servidor pode falhar antes de o React ligar o onError.
  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth === 0) setFailed(true)
  }, [])
  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden bg-marinho',
        thumb
          ? 'size-16 rounded-xl'
          : fill
            ? 'size-full'
            : bleed
              ? 'aspect-2/1 sm:aspect-16/10'
              : compact
                ? 'aspect-16/7 rounded-xl'
                : 'aspect-16/10 rounded-[14px]',
      )}
    >
      {coverUrl && !failed ? (
        // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
        <img
          ref={imgRef}
          src={coverUrl}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 flex items-center',
            thumb ? 'gap-px px-2' : bleed || fill ? 'gap-1 px-5' : 'gap-0.5 px-4',
          )}
        >
          {waveformHeights(
            seed,
            thumb ? THUMB_BARS : bleed || fill ? BLEED_BARS : BARS,
          ).map((height, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: barras fixas, nunca reordenam
              key={index}
              className="flex-1 rounded-[2px] bg-azul-claro/80"
              style={{ height: `${height * 0.6}%` }}
            />
          ))}
        </div>
      )}
      {children}
    </div>
  )
}
