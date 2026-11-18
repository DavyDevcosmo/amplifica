'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

const INTERVAL_MS = 2500
const MAX_REFRESHES = 24

// O webhook costuma chegar poucos segundos depois do retorno da Stripe. Reler
// a página até o pedido sair de "pendente" evita o comprador ter que recarregar.
export function PaymentStatusPoller() {
  const router = useRouter()

  useEffect(() => {
    let refreshes = 0
    const timer = setInterval(() => {
      refreshes += 1
      router.refresh()
      if (refreshes >= MAX_REFRESHES) clearInterval(timer)
    }, INTERVAL_MS)
    return () => clearInterval(timer)
  }, [router])

  return null
}
