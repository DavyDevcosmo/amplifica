import 'server-only'
import { randomUUID } from 'node:crypto'
import { signImageUpload } from '@/lib/cloudinary'
import { cloudinaryEnabled, env } from '@/lib/env'
import {
  CLOUDINARY_PREFIX,
  checkUploadedImage,
  deleteStoredImage,
  imageUrlFor,
  isCloudinaryId,
  isOwnedCloudinaryId,
} from '@/lib/images'
import { prisma } from '@/lib/prisma'
import { createPresignedPutUrl, deleteObject, headObject, publicUrlFor } from '@/lib/r2'
import type { UploadTarget } from '@/lib/uploadTarget'
import { SELLER_COVER_MAX_BYTES } from '@/schemas/sellerSchema'

// Capa do perfil público do produtor. Mesmo fluxo do avatar: o navegador envia
// direto ao Cloudinary (ou ao R2, sem Cloudinary configurado), e só depois de
// conferir o arquivo é que `coverKey` muda (e a capa anterior é apagada).

const EXTENSION = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const

export type CoverContentType = keyof typeof EXTENSION

const NOT_OWNED = 'Chave de capa não pertence a este produtor'
const REJECTED = 'Upload não encontrado ou maior que o limite permitido'

function publicBucket() {
  if (!env.R2_PUBLIC_BUCKET) {
    throw new Error('R2 não configurado (faltam variáveis de ambiente)')
  }
  return env.R2_PUBLIC_BUCKET
}

export function coverKeyPrefix(sellerId: string) {
  return `seller-covers/${sellerId}/`
}

function cloudinaryCoverPrefix(sellerId: string) {
  return `${CLOUDINARY_PREFIX}seller-covers/${sellerId}/`
}

// Só o formato que createSellerCoverUpload gera: <uuid>.<ext>, sem subpasta
// nem '..' (a mesma cautela do keyBelongsTo dos arquivos de produto).
const KEY_TAIL = /^[0-9a-f-]{36}\.(png|jpg|webp)$/

function r2KeyBelongsTo(key: string, sellerId: string) {
  const prefix = coverKeyPrefix(sellerId)
  return key.startsWith(prefix) && KEY_TAIL.test(key.slice(prefix.length))
}

/** Destino do upload (POST assinado ou PUT pré-assinado). Não grava nada. */
export async function createSellerCoverUpload(
  sellerId: string,
  contentType: CoverContentType,
  size: number,
): Promise<UploadTarget> {
  if (cloudinaryEnabled) {
    const key = `${cloudinaryCoverPrefix(sellerId)}${randomUUID()}`
    return { method: 'POST', key, ...signImageUpload(key) }
  }
  const key = `${coverKeyPrefix(sellerId)}${randomUUID()}.${EXTENSION[contentType]}`
  const url = await createPresignedPutUrl(publicBucket(), key, contentType, size)
  return { method: 'PUT', url, key }
}

async function verifyCloudinaryCover(sellerId: string, key: string) {
  if (
    !cloudinaryEnabled ||
    !isOwnedCloudinaryId(key, cloudinaryCoverPrefix(sellerId))
  ) {
    throw new Error(NOT_OWNED)
  }
  const check = await checkUploadedImage(key, SELLER_COVER_MAX_BYTES)
  if (!check.ok) {
    if (check.reason !== 'missing') await deleteStoredImage(key)
    throw new Error(REJECTED)
  }
}

async function verifyR2Cover(sellerId: string, key: string) {
  if (!r2KeyBelongsTo(key, sellerId)) throw new Error(NOT_OWNED)
  const bucket = publicBucket()
  const head = await headObject(bucket, key)
  if (!head?.contentLength || head.contentLength > SELLER_COVER_MAX_BYTES) {
    if (head) {
      await deleteObject(bucket, key).catch((error) =>
        console.error('[sellerCoverService] falha ao apagar upload rejeitado', error),
      )
    }
    throw new Error(REJECTED)
  }
}

/**
 * Confere que a chave é deste vendedor e que o arquivo chegou dentro do
 * limite, grava `coverKey` e apaga a capa anterior. Devolve a URL pública.
 */
export async function confirmSellerCover(sellerId: string, key: string) {
  const fromCloudinary = isCloudinaryId(key)
  if (fromCloudinary) await verifyCloudinaryCover(sellerId, key)
  else await verifyR2Cover(sellerId, key)

  const { coverKey: previousKey } = await prisma.sellerProfile.findUniqueOrThrow({
    where: { id: sellerId },
    select: { coverKey: true },
  })
  await prisma.sellerProfile.update({
    where: { id: sellerId },
    data: { coverKey: key },
  })

  if (previousKey && previousKey !== key) await deleteStoredImage(previousKey)

  return (
    (fromCloudinary ? imageUrlFor(key, 'sellerCover') : undefined) ?? publicUrlFor(key)
  )
}
