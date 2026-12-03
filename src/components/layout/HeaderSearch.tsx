import { SearchIcon } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn } from '@/lib/utils'

// Busca do cabeçalho: um GET simples para o catálogo (/products?q=...). Sem
// JavaScript no cliente — o filtro `q` da página faz o resto. `onDark`: sobre o
// cabeçalho noite da home (campo gelo e botão azul).
export async function HeaderSearch({
  className,
  onDark = false,
}: {
  className?: string
  onDark?: boolean
}) {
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
            onDark
              ? 'border-gelo bg-gelo text-noite shadow-[1px_2px_2px_rgb(0_0_0/0.3),4px_10px_18px_-4px_rgb(0_0_0/0.5)] placeholder:text-marinho/75 focus-visible:border-gelo focus-visible:ring-celeste/60'
              : SUN_SHADOW,
          )}
        />
        <Button
          type="submit"
          aria-label={t('searchSubmit')}
          className={cn(
            'absolute right-1.5 h-11 w-14 rounded-xl text-white md:h-11',
            onDark ? 'bg-azul hover:bg-azul-forte' : 'bg-noite hover:bg-noite-2',
          )}
        >
          <SearchIcon aria-hidden className="size-5" />
        </Button>
      </form>
    </search>
  )
}
