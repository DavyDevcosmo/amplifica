import 'server-only'
import { prisma } from '@/lib/prisma'

/**
 * Arquivo entregável que o usuário tem direito de baixar, ou `null`. O direito
 * é um acesso ativo (não revogado) a um item pago cuja revisão é a do arquivo:
 * quem comprou uma versão baixa os arquivos daquela versão. Cada liberação
 * grava um `Download`.
 */
export async function authorizeDownload(userId: string, fileId: string) {
  const file = await prisma.productFile.findFirst({
    where: {
      id: fileId,
      kind: 'DELIVERABLE',
      revision: {
        orderItems: {
          some: {
            status: 'PAID',
            entitlement: { userId, revokedAt: null },
          },
        },
      },
    },
    select: {
      id: true,
      r2Key: true,
      fileName: true,
      revision: {
        select: {
          orderItems: {
            where: { status: 'PAID', entitlement: { userId, revokedAt: null } },
            select: { entitlement: { select: { id: true } } },
            take: 1,
          },
        },
      },
    },
  })
  const entitlementId = file?.revision.orderItems[0]?.entitlement?.id
  if (!file || !entitlementId) return null

  await prisma.download.create({
    data: { userId, entitlementId, productFileId: file.id },
  })
  return { r2Key: file.r2Key, fileName: file.fileName }
}
