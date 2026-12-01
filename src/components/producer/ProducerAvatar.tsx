import { cn } from '@/lib/utils'

// Foto redonda do produtor. Sem foto, as iniciais sobre o azul da marca.
function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase()
}

export function ProducerAvatar({
  name,
  url,
  className,
  initialsClassName,
}: {
  name: string
  url?: string
  className?: string
  // Tamanho das iniciais; o padrão é o do cartão grande da lista de produtores.
  initialsClassName?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid aspect-square place-items-center overflow-hidden rounded-full bg-noite text-celeste',
        className,
      )}
    >
      {url ? (
        // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span
          className={cn(
            'font-display text-[clamp(1.75rem,5vw,2.75rem)] leading-none',
            initialsClassName,
          )}
        >
          {initialsOf(name)}
        </span>
      )}
    </span>
  )
}
