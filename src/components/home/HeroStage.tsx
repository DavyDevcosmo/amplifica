'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

// Palco 3D do hero: inclina o conjunto alguns graus seguindo o mouse. Só em
// ponteiro fino (desktop) e sem movimento reduzido; senão fica parado. As
// camadas filhas ganham profundidade com translateZ (ver HomeHero).
export function HeroStage({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const media = window.matchMedia(
      '(pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    let frame = 0
    let visible = false

    function onMove(event: PointerEvent) {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!el) return
        const x = event.clientX / window.innerWidth - 0.5
        const y = event.clientY / window.innerHeight - 0.5
        el.style.setProperty('--tilt-x', `${(-y * 6).toFixed(2)}deg`)
        el.style.setProperty('--tilt-y', `${(x * 9).toFixed(2)}deg`)
      })
    }

    // Só escuta o mouse com o palco na tela: fora dela, cada movimento
    // recalcularia estilo à toa no resto da página.
    function sync() {
      window.removeEventListener('pointermove', onMove)
      if (media.matches && visible) {
        window.addEventListener('pointermove', onMove, { passive: true })
      } else {
        el?.style.removeProperty('--tilt-x')
        el?.style.removeProperty('--tilt-y')
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(el)
    media.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      media.removeEventListener('change', sync)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <div className={cn('perspective-[1400px]', className)}>
      <div
        ref={ref}
        className="relative size-full transform-3d transition-transform duration-700 ease-out [transform:rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))]"
      >
        {children}
      </div>
    </div>
  )
}
