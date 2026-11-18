import { cn } from '@/lib/utils'

const BARS = 168
const STEP = 8
const HEIGHT = 200

// Amplitude de cada barra: notas palhetadas a cada 23 barras (ataque forte,
// decaimento lento) com um corpo irregular por cima. Determinístico, pra o
// desenho ser o mesmo a cada render.
function amplitude(i: number) {
  const attack = Math.exp(-(i % 23) / 9)
  const body = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.61) * Math.cos(i * 0.23))
  const grain = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1
  return Math.min(0.86, 0.1 + attack * 0.62 * body + grain * 0.16)
}

const BAR_PATHS = Array.from({ length: BARS }, (_, i) => {
  const h = Math.max(4, Math.round(amplitude(i) * HEIGHT))
  return { x: i * STEP + 2.5, y: (HEIGHT - h) / 2, h }
})

function Bars({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${BARS * STEP} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('absolute inset-0 size-full', className)}
      fill="currentColor"
    >
      {BAR_PATHS.map(({ x, y, h }) => (
        <rect key={x} x={x} y={y} width={3} height={h} rx={1.5} />
      ))}
    </svg>
  )
}

// Forma de onda de prévia de áudio, parada, de ponta a ponta.
export function SoundWave({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative w-full [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]',
        className,
      )}
    >
      <Bars className="text-azul-claro/22" />
    </div>
  )
}
