import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { RevisionDetails } from '@/components/admin/RevisionDetails'
import { requireRole } from '@/lib/auth'
import { revisionIdSchema } from '@/schemas/reviewSchema'
import { getRevisionForReview } from '@/server/queries/adminQueries'

// Título fixo de propósito: o metadata roda em paralelo com o guard do
// layout, então ler a versão aqui poderia mostrar o nome do produto a quem
// não é admin antes do redirecionamento.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.meta')
  return { title: t('queue') }
}

export default async function AdminRevisionPage({
  params,
}: {
  params: Promise<{ revisionId: string }>
}) {
  // O guard do layout não roda de novo em navegação no client: confere aqui.
  await requireRole('ADMIN', '/admin/products')
  const id = revisionIdSchema.safeParse((await params).revisionId)
  const revision = id.success ? await getRevisionForReview(id.data) : null
  if (!revision) notFound()
  return <RevisionDetails revision={revision} />
}
