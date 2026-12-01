'use client'

import { CopyIcon, ExternalLinkIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'

type CopyState = 'idle' | 'copied' | 'failed'

// Endereço da página pública do produtor, com botão para copiar. A URL
// absoluta vem pronta do servidor (BETTER_AUTH_URL).
export function PublicPageLink({ url }: { url: string }) {
  const t = useTranslations('seller.publicPage')
  const [state, setState] = useState<CopyState>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <section
      aria-labelledby="public-page-title"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="public-page-title" className="text-base font-bold">
        {t('title')}
      </h2>
      <code className="block rounded-lg bg-muted px-3 py-2 text-sm break-all select-all">
        {url}
      </code>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={copy}>
          <CopyIcon aria-hidden />
          {t('copy')}
        </Button>
        <a href={url} className={buttonVariants({ variant: 'ghost' })}>
          <ExternalLinkIcon aria-hidden />
          {t('open')}
        </a>
        <p role="status" className="text-sm text-muted-foreground">
          {state === 'copied' ? t('copied') : state === 'failed' ? t('copyFailed') : ''}
        </p>
      </div>
    </section>
  )
}
