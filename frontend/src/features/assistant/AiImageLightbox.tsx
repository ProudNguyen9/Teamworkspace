import { Download, X } from 'lucide-react'
import { useEffect } from 'react'

export interface AiLightboxImage {
  url: string
  fileName: string
}

/** Accessible full-resolution lightbox preview for uploaded and message images. */
export function AiImageLightbox({
  image,
  onClose,
}: {
  image: AiLightboxImage | null
  onClose: () => void
}) {
  useEffect(() => {
    if (!image) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [image, onClose])

  if (!image) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem hình ảnh ${image.fileName}`}
      onClick={onClose}
      className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-slate-950/92 px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-[max(1rem,env(safe-area-inset-top,0px))] backdrop-blur-md"
    >
      <div className="mb-3 flex w-full max-w-4xl items-center justify-between gap-2 text-white">
        <span className="truncate text-xs font-semibold text-white/85">{image.fileName}</span>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={image.url}
            download={image.fileName}
            onClick={e => e.stopPropagation()}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 sm:min-h-0"
          >
            <Download className="h-3.5 w-3.5" /> Tải xuống
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 sm:h-9 sm:w-9"
            aria-label="Đóng xem ảnh"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <img
        src={image.url}
        alt={image.fileName}
        onClick={e => e.stopPropagation()}
        className="max-h-[82dvh] max-w-full rounded-2xl object-contain shadow-2xl ring-1 ring-white/20"
      />
    </div>
  )
}
