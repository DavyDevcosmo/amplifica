import 'server-only'
import type {
  CaptureKind,
  Device,
  FileKind,
  ProductType,
  RevisionStatus,
} from '@/generated/prisma/enums'
import { getSession } from '@/lib/auth'
import { r2Enabled } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { publicUrlFor } from '@/lib/r2'

/**
 * Admin da sessão, conferido **no banco** (não no cookie de sessão, que pode
 * estar até 5 min atrasado): quem perdeu o papel de admin para de aprovar e
 * de baixar entregáveis na hora. `null` para qualquer outro caso. Usado pelas
 * actions e pela rota de arquivo, que respondem falha em vez de redirecionar.
 */
export async function getAdminUser(): Promise<{ id: string } | null> {
  const session = await getSession()
  if (!session) return null
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, status: true },
  })
  if (user?.role !== 'ADMIN' || user.status !== 'ACTIVE') return null
  return { id: user.id }
}

/** Arquivo de qualquer versão, para o download do admin. */
export async function getFileForAdmin(
  fileId: string,
): Promise<{ r2Key: string; fileName: string; kind: FileKind } | null> {
  return prisma.productFile.findUnique({
    where: { id: fileId },
    select: { r2Key: true, fileName: true, kind: true },
  })
}

// ---------------------------------------------------------------------------
// Fila e revisão
// ---------------------------------------------------------------------------

// Capa e prévia ficam no bucket público; entregável nunca ganha URL aqui
// (o admin baixa pela rota /api/admin/files/[fileId]).
function publicFileUrl(kind: FileKind, r2Key: string): string | null {
  return r2Enabled && kind !== 'DELIVERABLE' ? publicUrlFor(r2Key) : null
}

export type ReviewQueueRow = {
  revisionId: string
  productId: string
  title: string
  sellerName: string
  isEdit: boolean
  version: number
  submittedAt: Date | null
  coverUrl: string | null
}

/** Versões esperando análise, a mais antiga primeiro. */
export async function getReviewQueue(): Promise<ReviewQueueRow[]> {
  const revisions = await prisma.productRevision.findMany({
    where: { status: 'PENDING_REVIEW' },
    orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      version: true,
      title: true,
      submittedAt: true,
      files: { where: { kind: 'COVER_IMAGE' }, select: { r2Key: true }, take: 1 },
      product: {
        select: {
          id: true,
          liveRevisionId: true,
          seller: { select: { displayName: true } },
        },
      },
    },
  })
  return revisions.map((revision) => {
    const cover = revision.files[0]
    return {
      revisionId: revision.id,
      productId: revision.product.id,
      title: revision.title,
      sellerName: revision.product.seller.displayName,
      isEdit: revision.product.liveRevisionId !== null,
      version: revision.version,
      submittedAt: revision.submittedAt,
      coverUrl: cover ? publicFileUrl('COVER_IMAGE', cover.r2Key) : null,
    }
  })
}

export type ReviewFile = {
  id: string
  kind: FileKind
  fileName: string
  contentType: string
  sizeBytes: number
  publicUrl: string | null
}

export type RevisionReview = {
  id: string
  productId: string
  version: number
  status: RevisionStatus
  title: string
  shortDescription: string
  description: string
  includes: string[]
  kinds: ProductType[]
  kindOther: string | null
  styles: string[]
  styleOther: string | null
  capturedAmp: string | null
  captureKind: CaptureKind | null
  captureKindOther: string | null
  youtubeUrl: string | null
  priceCents: number | null
  compatibility: Device[]
  inspiredBy: string | null
  changelog: string | null
  submittedAt: Date | null
  reviewedAt: Date | null
  reviewerName: string | null
  rejectionReason: string | null
  seller: { displayName: string; isFounder: boolean }
  isEdit: boolean
  liveVersion: number | null
  files: ReviewFile[]
}

/** Tudo o que o vendedor enviou na versão. `null` se ela não existe. */
export async function getRevisionForReview(
  revisionId: string,
): Promise<RevisionReview | null> {
  const revision = await prisma.productRevision.findUnique({
    where: { id: revisionId },
    include: {
      reviewer: { select: { name: true } },
      files: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          kind: true,
          r2Key: true,
          fileName: true,
          contentType: true,
          sizeBytes: true,
        },
      },
      product: {
        select: {
          id: true,
          liveRevision: { select: { id: true, version: true } },
          seller: { select: { displayName: true, isFounder: true } },
        },
      },
    },
  })
  if (!revision) return null

  const live = revision.product.liveRevision
  return {
    id: revision.id,
    productId: revision.product.id,
    version: revision.version,
    status: revision.status,
    title: revision.title,
    shortDescription: revision.shortDescription,
    description: revision.description,
    includes: revision.includes,
    kinds: revision.kinds,
    kindOther: revision.kindOther,
    styles: revision.styles,
    styleOther: revision.styleOther,
    capturedAmp: revision.capturedAmp,
    captureKind: revision.captureKind,
    captureKindOther: revision.captureKindOther,
    youtubeUrl: revision.youtubeUrl,
    priceCents: revision.priceCents,
    compatibility: revision.compatibility,
    inspiredBy: revision.inspiredBy,
    changelog: revision.changelog,
    submittedAt: revision.submittedAt,
    reviewedAt: revision.reviewedAt,
    reviewerName: revision.reviewer?.name ?? null,
    rejectionReason: revision.rejectionReason,
    seller: revision.product.seller,
    // edição = já existe outra versão no ar (a própria, depois de aprovada, não conta)
    isEdit: live !== null && live.id !== revision.id,
    liveVersion: live && live.id !== revision.id ? live.version : null,
    files: revision.files.map((file) => ({
      id: file.id,
      kind: file.kind,
      fileName: file.fileName,
      contentType: file.contentType,
      sizeBytes: file.sizeBytes,
      publicUrl: publicFileUrl(file.kind, file.r2Key),
    })),
  }
}
