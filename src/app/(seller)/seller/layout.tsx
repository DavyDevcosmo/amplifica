import type { ReactNode } from 'react'
import { SellerMobileHeader } from '@/components/seller/shell/SellerMobileHeader'
import { SellerSidebar } from '@/components/seller/shell/SellerSidebar'
import { getSellerNavSummary, requireSeller } from '@/server/queries/sellerQueries'

// Guard de UX da área do vendedor: sem sessão vai para o login, sem perfil
// para o onboarding (/becomeSeller) e conta suspensa volta para a loja. As
// actions e queries de cada página ainda conferem o dono dos dados.
export default async function SellerLayout({ children }: { children: ReactNode }) {
  const { user, seller } = await requireSeller()
  // Não espera: somar as vendas custa três idas ao banco e só alimenta o selo
  // da Carteira na barra lateral. A página sai sem ele e o selo chega depois
  // (fica no fim de uma linha de altura fixa, então nada pula). Se a conta
  // falhar, o selo só não aparece; não derruba a página.
  const heldCents = getSellerNavSummary(seller.id).then(
    (summary) => summary.heldCents,
    () => 0,
  )

  return (
    <div className="flex min-h-dvh flex-col bg-aluminio lg:flex-row">
      <SellerSidebar
        className="hidden lg:flex"
        name={seller.displayName}
        image={user.image ?? null}
        isFounder={seller.isFounder}
        heldCents={heldCents}
        slug={seller.slug}
      />
      <SellerMobileHeader className="lg:hidden" slug={seller.slug} />
      <main className="min-w-0 flex-1 px-4 pt-8 pb-14 md:px-8 xl:px-10">
        {children}
      </main>
    </div>
  )
}
