import 'server-only'
import { randomUUID } from 'node:crypto'
import { env } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { createPresignedPutUrl, deleteObject, headObject, publicUrlFor } from '@/lib/r2'
import { SELLER_COVER_MAX_BYTES } from '@/schemas/sellerSchema'

// Capa do perfil público do produtor. Mesmo fluxo do avatar: URL pré-assinada
// para o navegador enviar direto ao R2, e só depois de conferir o arquivo é
// que `coverKey` muda (e a capa anterior sai do bucket).

const EXTENSION = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const

export type CoverContentType = keyof typeof EXTENSION

function publicBucket() {
  if (!env.R2_PUBLIC_BUCKET) {
    throw new Error('R2 não configurado (faltam variáveis de ambiente)')
  }
  return env.R2_PUBLIC_BUCKET
}

export function coverKeyPrefix(sellerId: string) {
  return `seller-covers/${sellerId}/`
}

// Só o formato que createSellerCoverUpload gera: <uuid>.<ext>, sem subpasta
// nem '..' (a mesma cautela do keyBelongsTo dos arquivos de produto).
const KEY_TAIL = /^[0-9a-f-]{36}\.(png|jpg|webp)$/

function coverKeyBelongsTo(key: string, sellerId: string) {
  const prefix = coverKeyPrefix(sellerId)
  return key.startsWith(prefix) && KEY_TAIL.test(key.slice(prefix.length))
}

/** URL pré-assinada de upload. Não grava nada no banco. */
export async function createSellerCoverUpload(
  sellerId: string,
  contentType: CoverContentType,
  size: number,
) {
  const key = `${coverKeyPrefix(sellerId)}${randomUUID()}.${EXTENSION[contentType]}`
  const uploadUrl = await createPresignedPutUrl(publicBucket(), key, contentType, size)
  return { uploadUrl, key }
}

/**
 * Confere que a chave é deste vendedor e que o arquivo chegou dentro do
 * limite, grava `coverKey` e apaga a capa anterior. Devolve a URL pública.
 */
export async function confirmSellerCover(sellerId: string, key: string) {
  if (!coverKeyBelongsTo(key, sellerId)) {
    throw new Error('Chave de capa não pertence a este vendedor')
  }
  const bucket = publicBucket()

  const head = await headObject(bucket, key)
  if (!head?.contentLength || head.contentLength > SELLER_COVER_MAX_BYTES) {
    if (head) {
      await deleteObject(bucket, key).catch((error) =>
        console.error('[sellerCoverService] falha ao apagar upload rejeitado', error),
      )
    }
    throw new Error('Upload não encontrado ou maior que o limite permitido')
  }

  const { coverKey: previousKey } = await prisma.sellerProfile.findUniqueOrThrow({
    where: { id: sellerId },
    select: { coverKey: true },
  })
  await prisma.sellerProfile.update({
    where: { id: sellerId },
    data: { coverKey: key },
  })

  if (previousKey && previousKey !== key) {
    await deleteObject(bucket, previousKey).catch((error) =>
      console.error('[sellerCoverService] falha ao apagar capa antiga', error),
    )
  }
  return publicUrlFor(key)
}
