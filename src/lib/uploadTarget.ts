// Destino de um upload direto do navegador, devolvido pelas actions de
// "pedir upload": PUT pré-assinado no R2 ou POST assinado no Cloudinary. Nos
// dois, o servidor confere o arquivo depois, na action de confirmar.
export type UploadTarget =
  | { method: 'PUT'; url: string; key: string }
  | { method: 'POST'; url: string; key: string; fields: Record<string, string> }

export function sendUpload(
  target: UploadTarget,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(target.method, target.url)
    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(String(xhr.status)))
    xhr.onerror = () => reject(new Error('network'))

    if (target.method === 'PUT') {
      // o Content-Type está assinado na URL do R2
      xhr.setRequestHeader('Content-Type', contentType)
      xhr.send(file)
      return
    }
    // multipart: o navegador define o Content-Type com o boundary
    const form = new FormData()
    for (const [name, value] of Object.entries(target.fields)) form.append(name, value)
    form.append('file', file)
    xhr.send(form)
  })
}
