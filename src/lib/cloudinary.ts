import 'server-only'
import { v2 as cloudinary } from 'cloudinary'
import { cloudinaryEnabled, env } from '@/lib/env'

// Cloudinary guarda e entrega as imagens públicas (foto e capa do produtor,
// capa do produto). Prévia de áudio e arquivos de download ficam no R2. O
// segredo só existe aqui no servidor: o navegador recebe os campos já
// assinados e envia o arquivo direto para o Cloudinary.

if (cloudinaryEnabled) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  })
}

const ALLOWED_FORMATS = 'jpg,png,webp'

function requireCloudinary() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey } = env
  const apiSecret = env.CLOUDINARY_API_SECRET
  if (!cloudinaryEnabled || !cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary não configurado (faltam variáveis de ambiente)')
  }
  return { cloudName, apiKey, apiSecret }
}

/**
 * Campos de um upload assinado para `publicId`. O formato fica assinado: o
 * Cloudinary recusa um arquivo fora de jpg/png/webp e não sobrescreve um ID
 * que já existe. O tamanho não dá para assinar, então a confirmação confere
 * com `getImage`.
 */
export function signImageUpload(publicId: string): {
  url: string
  fields: Record<string, string>
} {
  const { cloudName, apiKey, apiSecret } = requireCloudinary()
  const timestamp = String(Math.round(Date.now() / 1000))
  // overwrite assinado como 'false': reenviar os mesmos campos depois da
  // confirmação não troca a imagem já conferida (nem a capa já aprovada).
  const params = {
    timestamp,
    public_id: publicId,
    allowed_formats: ALLOWED_FORMATS,
    overwrite: 'false',
  }
  const signature = cloudinary.utils.api_sign_request(params, apiSecret)
  return {
    url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { ...params, api_key: apiKey, signature },
  }
}

/** Tamanho e formato da imagem enviada, ou `null` se ela não existe. */
export async function getImage(
  publicId: string,
): Promise<{ bytes: number; format: string } | null> {
  requireCloudinary()
  const resource = await cloudinary.api.resource(publicId).catch(() => null)
  if (!resource) return null
  return { bytes: Number(resource.bytes) || 0, format: String(resource.format ?? '') }
}

export async function destroyImage(publicId: string): Promise<void> {
  requireCloudinary()
  await cloudinary.uploader.destroy(publicId, { invalidate: true })
}

/** URL de entrega com a transformação crua (ex.: `c_limit,w_1200/f_auto`). */
export function cloudinaryUrl(publicId: string, transformation: string): string {
  return cloudinary.url(publicId, {
    secure: true,
    raw_transformation: transformation,
    urlAnalytics: false,
  })
}
