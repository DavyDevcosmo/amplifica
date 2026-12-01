'use client'

import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useClaimFree } from '@/hooks/useClaimFree'

// "Baixar grátis": libera o acesso sem Stripe e leva a "Minhas compras". Sem
// login, leva ao login e volta para `returnTo`. O erro aparece logo abaixo.
export function ClaimFreeButton({
  slug,
  returnTo,
  children,
  className,
  ...props
}: {
  slug: string
  returnTo?: string
} & Omit<ComponentProps<typeof Button>, 'onClick' | 'type' | 'disabled'>) {
  const { claim, busy, error } = useClaimFree(slug, returnTo)
  return (
    <div className="flex flex-col gap-1.5">
      <Button
        {...props}
        type="button"
        disabled={busy}
        onClick={claim}
        className={className}
      >
        {busy ? <Spinner aria-hidden /> : null}
        {children}
      </Button>
      {error ? (
        <p role="alert" className="text-xs leading-4 text-destructive-strong">
          {error}
        </p>
      ) : null}
    </div>
  )
}
