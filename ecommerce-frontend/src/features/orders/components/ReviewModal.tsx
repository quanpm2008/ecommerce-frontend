import { IconPhoto, IconPlus, IconStar, IconStarFilled, IconX } from '@tabler/icons-react'
import { useRef, useState } from 'react'
import Alert from '../../../components/ui/Alert'
import Button from '../../../components/ui/Button'
import Modal from '../../../components/ui/Modal'
import TextareaField from '../../../components/ui/TextareaField'
import * as catalogApi from '../../../services/api/catalog'
import { ApiError } from '../../../services/api/client'
import ProductImage from '../../catalog/components/ProductImage'

const STAR_LABELS = ['', 'Rất tệ', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng']

type UploadedMedia = {
  objectKey: string
  previewUrl: string
  mediaType: 'IMAGE' | 'VIDEO'
}

/**
 * II.P3 Popup đánh giá sản phẩm · UC-C01.
 */
export default function ReviewModal({
  open,
  productName,
  coverImageUrl,
  orderCode,
  sellerName,
  onClose,
  onSubmit,
}: {
  open: boolean
  productName: string
  coverImageUrl: string | null
  orderCode: string
  sellerName: string
  onClose: () => void
  onSubmit: (payload: { rating: number; content?: string; mediaObjectKeys?: string[] }) => Promise<string | void>
}) {
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')
  const [media, setMedia] = useState<UploadedMedia[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const selected = Array.from(fileList)
    if (media.length + selected.length > 5) {
      setError('Tối đa 5 ảnh/video cho mỗi đánh giá.')
      return
    }
    setError(undefined)
    setUploading(true)
    try {
      const uploaded = await catalogApi.uploadProductServiceMedia(
        selected.map((file) => ({ file, durationSec: file.type.startsWith('video/') ? 10 : undefined })),
        'REVIEW_MEDIA',
      )
      setMedia((prev) => [...prev, ...uploaded])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được tệp đính kèm.')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async () => {
    setError(undefined)
    setSubmitting(true)
    const err = await onSubmit({
      rating,
      content: content.trim() || undefined,
      mediaObjectKeys: media.length > 0 ? media.map((m) => m.objectKey) : undefined,
    })
    setSubmitting(false)
    if (err) {
      setError(err)
    } else {
      setRating(5)
      setContent('')
      setMedia([])
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Đánh giá sản phẩm" maxWidth="max-w-[520px]">
      <div className="flex flex-col gap-5">
        <h2 className="pr-8 text-h2 text-text">Đánh giá sản phẩm</h2>

        <div className="flex items-center gap-3.5">
          <ProductImage src={coverImageUrl} className="size-12 shrink-0 rounded-[10px]" iconSize={18} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-medium text-text">{productName}</p>
            <p className="text-caption text-text-3">
              Đơn {orderCode} · {sellerName}
            </p>
          </div>
        </div>

        {error && <Alert>{error}</Alert>}

        <div className="flex flex-col items-center gap-2 rounded-card bg-soft py-5">
          <div className="flex items-center gap-2" role="radiogroup" aria-label="Chọn số sao">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} sao`}
                aria-checked={rating === star}
                role="radio"
                onClick={() => setRating(star)}
                className="p-0.5 text-star transition-transform hover:scale-110"
              >
                {star <= rating ? (
                  <IconStarFilled size={32} className="text-star" />
                ) : (
                  <IconStar size={32} className="text-line-strong" />
                )}
              </button>
            ))}
          </div>
          <span className="text-small font-medium text-text-2">{STAR_LABELS[rating]}</span>
        </div>

        <TextareaField
          label="Nội dung (tùy chọn)"
          placeholder="Chia sẻ cảm nhận về sản phẩm..."
          maxLength={1000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          {media.map((item, idx) => (
            <div key={item.objectKey} className="relative size-16 overflow-hidden rounded-[10px] bg-soft">
              {item.mediaType === 'IMAGE' ? (
                <img src={item.previewUrl} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center text-text-3">
                  <IconPhoto size={20} />
                </div>
              )}
              <button
                type="button"
                aria-label="Xóa tệp"
                onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-[#18181b]/85 text-white"
              >
                <IconX size={12} />
              </button>
            </div>
          ))}
          {media.length < 5 && (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4"
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="flex size-16 flex-col items-center justify-center gap-0.5 rounded-[10px] border border-dashed border-line-strong text-caption text-text-3 transition-colors hover:border-text hover:text-text disabled:opacity-50"
              >
                <IconPlus size={16} />
                <span>{uploading ? '...' : 'Ảnh/Video'}</span>
              </button>
            </>
          )}
        </div>

        <p className="text-caption text-text-3">Chỉ chọn sao vẫn hợp lệ. Tối đa 5 ảnh/video.</p>

        <div className="flex justify-end gap-2.5 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Trở lại
          </Button>
          <Button loading={submitting} disabled={uploading} onClick={() => void handleSubmit()}>
            Gửi đánh giá
          </Button>
        </div>
      </div>
    </Modal>
  )
}
