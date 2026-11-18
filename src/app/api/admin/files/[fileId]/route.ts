import 'server-only'
import { NextResponse } from 'next/server'
import { env, r2ProductsEnabled } from '@/lib/env'
import { createPresignedGetUrl } from '@/lib/r2'
import { FILE_RULES } from '@/schemas/productSchema'
import { revisionIdSchema } from '@/schemas/reviewSchema'
import { getAdminUser, getFileForAdmin } from '@/server/queries/adminQueries'

// Download de qualquer arquivo de produto pelo admin, para conferir o material
// antes de aprovar. O papel é lido do banco a cada clique (não do cookie), e a
// resposta é um 302 para uma URL assinada de 60 s. Não grava `Download`: essa
// tabela é dos compradores (exige um acesso comprado).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const admin = await getAdminUser()
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (!r2ProductsEnabled) {
    return NextResponse.json(
      { error: 'Armazenamento de arquivos (R2) não configurado' },
      { status: 503 },
    )
  }

  const fileId = revisionIdSchema.safeParse((await params).fileId)
  const file = fileId.success ? await getFileForAdmin(fileId.data) : null
  if (!file) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const bucket = FILE_RULES[file.kind].public
    ? env.R2_PUBLIC_BUCKET
    : env.R2_PRIVATE_BUCKET
  // biome-ignore lint/style/noNonNullAssertion: r2ProductsEnabled já confere os dois buckets
  const url = await createPresignedGetUrl(bucket!, file.r2Key, file.fileName)
  const response = NextResponse.redirect(url, 302)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
