'use client'

import { ImageIcon, PencilIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import {
  confirmSellerCoverAction,
  requestSellerCoverUploadAction,
} from '@/actions/sellerActions'
import { useIssueTranslator } from '@/components/auth/fieldErrors'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { sendUpload } from '@/lib/uploadTarget'
import { sellerCoverUploadSchema } from '@/schemas/sellerSchema'

// Capa larga do perfil público (/stores/<slug>). Mesmo fluxo da foto: pede a
// URL de upload, envia direto ao R2 e confirma.
export function CoverUpload({ initialUrl }: { initialUrl: string | null }) {
  const t = useTranslations('seller.profile.cover')
  const translateIssue = useIssueTranslator()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState(initialUrl)
  const [isPending, startTransition] = useTransition()

  function handleFile(file: File) {
    const parsed = sellerCoverUploadSchema.safeParse({
      contentType: file.type,
      size: file.size,
    })
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message
      toast.error(message ? translateIssue(message) : t('invalid'))
      return
    }

    startTransition(async () => {
      const upload = await requestSellerCoverUploadAction(parsed.data)
      if (!upload.success) {
        toast.error(upload.error)
        return
      }
      try {
        await sendUpload(upload.data, file, file.type)
      } catch {
        toast.error(t('uploadFailed'))
        return
      }
      const confirmed = await confirmSellerCoverAction({ key: upload.data.key })
      if (!confirmed.success) {
        toast.error(confirmed.error)
        return
      }
      setPreview(confirmed.data.coverUrl)
      toast.success(t('updated'))
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-5 font-semibold">{t('label')}</p>
      <div className="relative aspect-[16/5] min-h-28 overflow-hidden rounded-xl bg-marinho">
        {preview ? (
          // biome-ignore lint/performance/noImgElement: URL pública do R2, sem otimização do Next
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-celeste">
            <ImageIcon aria-hidden className="size-7" />
          </div>
        )}
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          aria-label={isPending ? t('uploading') : t('edit')}
          title={isPending ? t('uploading') : t('edit')}
          disabled={isPending}
          onClick={() => inputRef.current?.click()}
          className="absolute top-3 right-3 rounded-full shadow-sm"
        >
          {isPending ? <Spinner aria-hidden /> : <PencilIcon aria-hidden />}
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) handleFile(file)
          e.target.value = ''
        }}
      />
      <p className="text-[0.8125rem] leading-[1.1875rem] text-ardosia">{t('hint')}</p>
    </div>
  )
}
