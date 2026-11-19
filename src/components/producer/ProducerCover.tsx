import { SOCIAL_NETWORKS } from '@/components/layout/SocialIcons'
import { ProducerAvatar } from '@/components/producer/ProducerAvatar'
import { FounderSeal } from '@/components/product/FounderSeal'
import type { ProductSeller } from '@/components/product/productTypes'
import { waveformHeights } from '@/lib/waveform'

const BARS = 96

// Topo do perfil público: a capa larga do produtor (ou, sem capa, a forma de
// onda dele sobre o marinho), a foto redonda saindo pela base, o nome sobre a
// capa e as redes à direita. O degradê na base garante o nome legível sobre
// qualquer foto.
export function ProducerCover({
  slug,
  name,
  avatarUrl,
  coverUrl,
  founder,
  founderLabel,
  social,
  socialLabel,
}: {
  slug: string
  name: string
  avatarUrl?: string
  coverUrl?: string
  founder: boolean
  founderLabel: string
  social: ProductSeller['social']
  socialLabel: string
}) {
  return (
    <header className="relative isolate">
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-marinho">
        {coverUrl ? (
          // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
          <img src={coverUrl} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center gap-[3px] px-2 opacity-40">
            {waveformHeights(slug, BARS).map((height, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: barras fixas, nunca reordenam
                key={index}
                className="flex-1 rounded-[2px] bg-azul-claro"
                style={{ height: `${height * 0.7}%` }}
              />
            ))}
          </div>
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/15 to-transparent" />
      </div>

      <div className="mx-auto flex h-56 max-w-340 items-end gap-4 px-4 sm:h-72 lg:h-92 lg:gap-8 lg:px-8">
        <ProducerAvatar
          name={name}
          url={avatarUrl}
          className="size-24 shrink-0 translate-y-1/3 border-4 border-background sm:size-32 lg:size-42"
        />
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-3 pb-4 lg:pb-9">
          <h1 className="flex min-w-0 items-center gap-3 font-display text-[1.75rem] leading-[1.05] text-white sm:text-4xl lg:text-[3.25rem]">
            <span className="line-clamp-2 wrap-anywhere">{name}</span>
            {founder && (
              <FounderSeal label={founderLabel} className="size-7 shrink-0 lg:size-9" />
            )}
          </h1>
          {social.length > 0 && (
            <ul aria-label={socialLabel} className="flex gap-2">
              {social.map(({ network, href }) => {
                const { label, Icon } = SOCIAL_NETWORKS[network]
                return (
                  <li key={network}>
                    <a
                      href={href}
                      aria-label={label}
                      target="_blank"
                      rel="noreferrer"
                      className="grid size-11 place-items-center rounded-full bg-white text-preto outline-none hover:bg-gelo focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    >
                      <Icon className="size-5" />
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </header>
  )
}
