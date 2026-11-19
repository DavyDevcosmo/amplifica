import { SearchIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn } from '@/lib/utils'

// Busca do cabeçalho: um GET simples para o catálogo (/products?q=...). Sem
// JavaScript no cliente — o filtro `q` da página faz o resto.
export async function HeaderSearch({ className }: { className?: string }) {
  const t = await getTranslations('nav')

  return (
    <search className={cn('relative', className)}>
      <form action="/products" method="get" className="relative flex items-center">
        <label htmlFor="busca-header" className="sr-only">
          {t('searchLabel')}
        </label>
        <Input
          id="busca-header"
          name="q"
          type="search"
          maxLength={80}
          autoComplete="off"
          placeholder={t('searchPlaceholder')}
          className={cn(
            'h-14 rounded-2xl pr-20 pl-6 text-base md:h-14 md:text-base',
            SUN_SHADOW,
          )}
        />
        <Button
          type="submit"
          aria-label={t('searchSubmit')}
          className="absolute right-1.5 h-11 w-14 rounded-xl bg-noite text-white hover:bg-noite-2 md:h-11"
        >
          <SearchIcon aria-hidden className="size-5" />
        </Button>
      </form>
    </search>
  )
}
