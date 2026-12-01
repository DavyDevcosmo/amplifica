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

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024 // 2 MB

const ALLOWED_CONTENT_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const

type AllowedContentType = keyof typeof ALLOWED_CONTENT_TYPES

// Exportadas como funções puras (sem tocar prisma/R2) pra dar pra testar a
// regra de validação sem precisar mockar infraestrutura — mesmo espírito do
// computeLockout em loginThrottleService.ts.
export function isAllowedContentType(value: string): value is AllowedContentType {
  return value in ALLOWED_CONTENT_TYPES
}

export function isValidAvatarSize(size: number): boolean {
  return size > 0 && size <= MAX_AVATAR_BYTES
}

// Avatar mora no bucket público (a URL vai direto no <img>).
function publicBucket() {
  if (!env.R2_PUBLIC_BUCKET) {
    throw new Error('R2 não configurado (faltam variáveis de ambiente)')
  }
  return env.R2_PUBLIC_BUCKET
}

function avatarKeyPrefix(userId: string) {
  return `avatars/${userId}/`
}

function cloudinaryAvatarPrefix(userId: string) {
  return `${CLOUDINARY_PREFIX}avatars/${userId}/`
}

// public ID da foto dentro da URL de entrega (com transformação e versão).
const CLOUDINARY_AVATAR_IN_URL =
  /(amplifica\/avatars\/[^/]+\/[0-9a-f-]{36})(?:\.\w+)?(?:\?.*)?$/

// Chave da foto anterior para apagar: do R2, do Cloudinary, ou nenhuma (foto
// do Google, por exemplo). `user.image` pode ter qualquer texto (o Better Auth
// deixa o próprio usuário mudar), então só vale chave da pasta deste usuário —
// senão trocar a foto apagaria a imagem de outra pessoa.
function storedKeyOf(userId: string, image: string | null): string | null {
  if (!image) return null
  if (env.R2_PUBLIC_URL && image.startsWith(`${env.R2_PUBLIC_URL}/`)) {
    const key = image.slice(env.R2_PUBLIC_URL.length + 1)
    const prefix = avatarKeyPrefix(userId)
    const tail = key.slice(prefix.length)
    return key.startsWith(prefix) && !tail.includes('/') && !tail.includes('..')
      ? key
      : null
  }
  if (image.startsWith('https://res.cloudinary.com/')) {
    const id = CLOUDINARY_AVATAR_IN_URL.exec(image)?.[1]
    return id && isOwnedCloudinaryId(id, cloudinaryAvatarPrefix(userId)) ? id : null
  }
  return null
}

/**
 * Gera o destino do upload (POST assinado no Cloudinary ou PUT no R2). Não
 * escreve nada no banco ainda — só depois que o upload terminar de verdade
 * (`confirmAvatar`) é que `user.image` muda, pra nunca apontar pra uma
 * imagem que não existe.
 */
export async function createAvatarUpload(
  userId: string,
  contentType: string,
  size: number,
): Promise<UploadTarget> {
  if (!isAllowedContentType(contentType)) {
    throw new Error('Formato de imagem não aceito (use PNG, JPEG ou WEBP)')
  }
  if (!isValidAvatarSize(size)) {
    throw new Error('Imagem maior que o limite de 2 MB')
  }

  if (cloudinaryEnabled) {
    const key = `${cloudinaryAvatarPrefix(userId)}${randomUUID()}`
    return { method: 'POST', key, ...signImageUpload(key) }
  }

  const extension = ALLOWED_CONTENT_TYPES[contentType]
  const key = `${avatarKeyPrefix(userId)}${randomUUID()}.${extension}`
  const url = await createPresignedPutUrl(publicBucket(), key, contentType, size)
  return { method: 'PUT', url, key }
}

const UPLOAD_REJECTED = 'Upload não encontrado ou maior que o limite permitido'

// Cloudinary: confere dono, existência, formato e tamanho. Upload fora da
// regra é apagado na hora (senão vira lixo que nada referencia).
async function verifyCloudinaryAvatar(userId: string, key: string) {
  if (!isOwnedCloudinaryId(key, cloudinaryAvatarPrefix(userId))) {
    throw new Error('Chave de avatar não pertence a este usuário')
  }
  const check = await checkUploadedImage(key, MAX_AVATAR_BYTES)
  if (!check.ok) {
    if (check.reason !== 'missing') await deleteStoredImage(key)
    throw new Error(UPLOAD_REJECTED)
  }
}

// R2: a URL pré-assinada só *deveria* impedir um PUT maior, mas isso depende
// de o R2 de fato validar o Content-Length assinado; por isso confere o
// objeto real e apaga o que veio fora do limite.
async function verifyR2Avatar(userId: string, key: string) {
  if (!key.startsWith(avatarKeyPrefix(userId))) {
    throw new Error('Chave de avatar não pertence a este usuário')
  }
  const bucket = publicBucket()
  const head = await headObject(bucket, key)
  if (!head?.contentLength || head.contentLength > MAX_AVATAR_BYTES) {
    if (head) {
      await deleteObject(bucket, key).catch((error) =>
        console.error('[avatarService] falha ao apagar upload rejeitado', error),
      )
    }
    throw new Error(UPLOAD_REJECTED)
  }
}

/**
 * Confere o upload, atualiza `user.image` e apaga a foto anterior (do R2 ou
 * do Cloudinary) — nunca deixa lixo acumulando a cada troca de foto.
 */
export async function confirmAvatar(userId: string, key: string) {
  const fromCloudinary = isCloudinaryId(key)
  if (fromCloudinary && !cloudinaryEnabled) {
    throw new Error('Chave de avatar não pertence a este usuário')
  }
  if (fromCloudinary) await verifyCloudinaryAvatar(userId, key)
  else await verifyR2Avatar(userId, key)

  const imageUrl = fromCloudinary ? imageUrlFor(key, 'avatar') : publicUrlFor(key)
  if (!imageUrl) throw new Error(UPLOAD_REJECTED)

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  await prisma.user.update({ where: { id: userId }, data: { image: imageUrl } })

  const previousKey = storedKeyOf(userId, user.image)
  if (previousKey && previousKey !== key) await deleteStoredImage(previousKey)

  return imageUrl
}
