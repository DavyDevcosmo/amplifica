'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { waveformHeights } from '@/lib/waveform'

// Topo dos cards de produto: a capa enviada pelo produtor ou, sem capa, uma
// forma de onda decorativa sobre a tinta. As alturas das barras saem do slug,
// então cada produto tem sempre o mesmo desenho. Capa que falha ao carregar
// (storage fora do ar) também cai na forma de onda, em vez do ícone quebrado.
const BARS = 36

export function CardMedia({
  seed,
  coverUrl,
  children,
}: {
  seed: string
  coverUrl?: string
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
    <div className="relative aspect-16/10 shrink-0 overflow-hidden rounded-[14px] bg-marinho">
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
        <div aria-hidden className="absolute inset-0 flex items-center gap-0.5 px-4">
          {waveformHeights(seed, BARS).map((height, index) => (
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
