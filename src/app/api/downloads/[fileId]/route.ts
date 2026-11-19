import 'server-only'
import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { env, r2ProductsEnabled } from '@/lib/env'
import { createPresignedGetUrl } from '@/lib/r2'
import { revisionIdSchema } from '@/schemas/reviewSchema'
import { authorizeDownload } from '@/server/services/downloadService'

// Download de um arquivo comprado. A sessão e o acesso são conferidos no banco
// a cada clique; a resposta é um 302 para uma URL assinada de 60 s do bucket
// privado (Content-Disposition: attachment). 404 para quem não comprou, para
// não revelar quais arquivos existem.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const bucket = env.R2_PRIVATE_BUCKET
  if (!r2ProductsEnabled || !bucket) {
    return NextResponse.json(
      { error: 'Armazenamento de arquivos (R2) não configurado' },
      { status: 503 },
    )
  }

  const fileId = revisionIdSchema.safeParse((await params).fileId)
  const file = fileId.success
    ? await authorizeDownload(session.user.id, fileId.data)
    : null
  if (!file) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const url = await createPresignedGetUrl(bucket, file.r2Key, file.fileName)
  const response = NextResponse.redirect(url, 302)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
