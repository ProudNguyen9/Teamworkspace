import { useEffect, useState } from 'react'
import { cx } from '../../components/ui'
import { OwlMascot } from './OwlMascot'

const FUN_WAITING_HINTS = [
  'Đang đối chiếu phân quyền và ngữ cảnh trang hiện tại...',
  'Đang quét nhanh dữ liệu trực tiếp từ DNTU SkillBridge...',
  'Đang tổng hợp các điểm mấu chốt và đề xuất hành động...',
  'Sắp xong rồi nhé, đang trau chuốt câu trả lời cho bạn...',
]

export function ThinkingStageShowcase({
  skin,
  assistantName,
  mood,
  statusLabel,
}: {
  skin: string
  assistantName: string
  mood?: string | null
  statusLabel?: string | null
}) {
  const [hintIdx, setHintIdx] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => {
      setHintIdx(prev => (prev + 1) % FUN_WAITING_HINTS.length)
    }, 2400)
    return () => window.clearInterval(id)
  }, [])

  const displayMood =
    mood === 'reading_message' || mood === 'searching' || mood === 'thinking'
      ? mood
      : 'thinking'

  const isCyber = skin === 'CYBER_OWL'
  const stageBadge =
    displayMood === 'reading_message'
      ? 'Đang đọc tin nhắn'
      : displayMood === 'searching'
        ? 'Đang tra cứu'
        : 'Đang suy nghĩ'

  return (
    <div className="rounded-2xl border border-[#e4e7ec] bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:border-slate-700/80 dark:bg-[#151C2C]">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center">
          <OwlMascot mood={displayMood} skin={skin} size={40} trackCursor={false} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[#181C23] dark:text-white">{assistantName}</span>
            <span
              className={cx(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold',
                displayMood === 'searching'
                  ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                  : displayMood === 'reading_message'
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : isCyber
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                      : 'bg-rose-50 text-[#AB1F24] dark:bg-rose-500/15 dark:text-rose-300',
              )}
            >
              <span
                className={cx(
                  'h-1.5 w-1.5 animate-ping rounded-full',
                  displayMood === 'searching'
                    ? 'bg-amber-500'
                    : displayMood === 'reading_message'
                      ? 'bg-sky-500'
                      : isCyber
                        ? 'bg-cyan-400'
                        : 'bg-[#AB1F24]',
                )}
              />
              {stageBadge}
            </span>
          </div>

          <p className="mt-1 truncate text-[12px] text-[#5D6779] dark:text-slate-300">
            {statusLabel && statusLabel !== 'Sẵn sàng đồng hành cùng bạn'
              ? statusLabel
              : FUN_WAITING_HINTS[hintIdx]}
          </p>

          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#F1F3F5] dark:bg-slate-800">
            <div
              className={cx(
                'h-full w-1/2 rounded-full animate-toast-progress',
                isCyber
                  ? 'bg-cyan-500'
                  : displayMood === 'searching'
                    ? 'bg-amber-500'
                    : displayMood === 'reading_message'
                      ? 'bg-sky-500'
                      : 'bg-[#AB1F24]',
              )}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
