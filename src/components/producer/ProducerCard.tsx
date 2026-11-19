import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ProducerAvatar } from '@/components/producer/ProducerAvatar'
import type { ProducerCardData } from '@/server/queries/producerQueries'

// Um produtor na lista: foto redonda, nome e quantos produtos tem no ar.
export function ProducerCard({ producer }: { producer: ProducerCardData }) {
  const t = useTranslations('producersPage')
  return (
    <Link
      href={`/stores/${producer.slug}`}
      className="group/producer flex flex-col items-center gap-3 rounded-card p-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <ProducerAvatar
        name={producer.name}
        url={producer.avatarUrl}
        className="w-full max-w-40 ring-0 ring-azul transition-shadow group-hover/producer:ring-4"
      />
      <span className="flex flex-col gap-0.5">
        <span className="font-display text-lg leading-tight font-medium">
          {producer.name}
        </span>
        <span className="text-sm leading-5 text-muted-foreground">
          {t('count', { count: producer.productCount })}
        </span>
      </span>
    </Link>
  )
}
