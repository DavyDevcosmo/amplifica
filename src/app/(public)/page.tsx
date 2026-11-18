import { HomeHero } from '@/components/home/HomeHero'
import { SellerBand } from '@/components/home/SellerBand'
import { TrustStrip } from '@/components/home/TrustStrip'
import { StoreHeader } from '@/components/layout/StoreHeader'
import { CatalogSection } from '@/components/product/CatalogSection'
import { PEDALBOARD_BRANDS } from '@/components/product/productTypes'
import { getPublishedProducts } from '@/server/queries/storefrontQueries'

export default async function Home() {
  const products = await getPublishedProducts(8)

  return (
    <>
      <StoreHeader />
      <main className="flex-1">
        <HomeHero />
        <TrustStrip />
        <CatalogSection products={products} brands={PEDALBOARD_BRANDS} />
        <SellerBand />
      </main>
    </>
  )
}
