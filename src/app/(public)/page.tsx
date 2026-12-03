import { HomeHero } from '@/components/home/HomeHero'
import { SellerBand } from '@/components/home/SellerBand'
import { StoreHeader } from '@/components/layout/StoreHeader'
import { CatalogSection } from '@/components/product/CatalogSection'
import { getPublishedProducts } from '@/server/queries/storefrontQueries'

export default async function Home() {
  const products = await getPublishedProducts(8)

  return (
    <>
      <StoreHeader onDark />
      <main className="flex-1">
        <HomeHero />
        <CatalogSection products={products} />
        <SellerBand />
      </main>
    </>
  )
}
