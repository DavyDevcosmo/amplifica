import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// h1 das páginas de listagem (catálogo, produtores, compras, carrinho). Diz
// onde a pessoa está e nada além disso: tamanho de título de seção, caixa
// normal e peso médio, para os filtros e os cards ficarem no primeiro plano.
export function PageHeading({ className, ...props }: ComponentProps<'h1'>) {
  return (
    <h1
      className={cn(
        'text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] [font-stretch:100%] text-balance lg:text-[1.625rem]',
        className,
      )}
      {...props}
    />
  )
}
