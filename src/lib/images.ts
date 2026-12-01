import 'server-only'
import { cloudinaryUrl, destroyImage, getImage } from '@/lib/cloudinary'
import { cloudinaryEnabled, env, r2Enabled } from '@/lib/env'
import { deleteObject, publicUrlFor } from '@/lib/r2'

// Imagens públicas: a chave salva no banco é um public ID do Cloudinary
// (começa com `amplifica/`) ou uma chave do bucket público do R2 (quando o
// Cloudinary não está configurado, como no dev com MinIO).

export type ImageVariant = 'avatar' | 'sellerCover' | 'productCover'

export const CLOUDINARY_PREFIX = 'amplifica/'

const TRANSFORMATION: Record<ImageVariant, string> = {
  avatar: 'c_fill,g_face,w_336,h_336/f_auto,q_auto',
  sellerCover: 'c_fill,g_auto,w_2400,h_750/f_auto,q_auto',
  productCover: 'c_limit,w_1200/f_auto,q_auto',
}

export function isCloudinaryId(key: string): boolean {
  return key.startsWith(CLOUDINARY_PREFIX)
}

export function imageUrlFor(
  key: string | null | undefined,
  variant: ImageVariant,
): string | undefined {
  if (!key) return undefined
  if (isCloudinaryId(key)) {
    return cloudinaryEnabled ? cloudinaryUrl(key, TRANSFORMATION[variant]) : undefined
  }
  return r2Enabled ? publicUrlFor(key) : undefined
}

/** Apaga a imagem de onde ela estiver. Nunca lança: órfão é lixo, não erro. */
export async function deleteStoredImage(key: string): Promise<void> {
  try {
    if (isCloudinaryId(key)) {
      await destroyImage(key)
    } else if (env.R2_PUBLIC_BUCKET) {
      await deleteObject(env.R2_PUBLIC_BUCKET, key)
    }
  } catch (error) {
    console.error('[images] falha ao apagar imagem', error)
  }
}

// O que o upload assinado aceita (allowed_formats em lib/cloudinary.ts).
const IMAGE_FORMATS = new Set(['jpg', 'png', 'webp'])

export type UploadedImageCheck =
  | { ok: true; bytes: number; format: string }
  | { ok: false; reason: 'missing' | 'tooLarge' | 'typeNotAllowed' }

/**
 * Confere no Cloudinary a imagem que o navegador enviou: existe, é
 * jpg/png/webp e cabe em `maxBytes`. Não apaga nada; quem chama decide.
 */
export async function checkUploadedImage(
  publicId: string,
  maxBytes: number,
): Promise<UploadedImageCheck> {
  const image = await getImage(publicId)
  if (!image) return { ok: false, reason: 'missing' }
  if (!IMAGE_FORMATS.has(image.format)) return { ok: false, reason: 'typeNotAllowed' }
  if (image.bytes <= 0 || image.bytes > maxBytes)
    return { ok: false, reason: 'tooLarge' }
  return { ok: true, ...image }
}

const UUID_TAIL = /^[0-9a-f-]{36}$/

/** `{prefix}{uuid}`, sem nada a mais (nem extensão, nem barra, nem ".."). */
export function isOwnedCloudinaryId(key: string, prefix: string): boolean {
  return key.startsWith(prefix) && UUID_TAIL.test(key.slice(prefix.length))
}
