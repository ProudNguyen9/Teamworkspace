import { ChevronDown } from 'lucide-react'
import { PROJECT_COLORS, PROJECT_ICON_CHOICES, ProjectIcon } from '../lib/projectIcons'
import { Dropdown, cx } from './ui'

export function ProjectIdentityPicker({ color, icon, onColor, onIcon }: {
  color: string; icon: string; onColor: (color: string) => void; onIcon: (icon: string) => void
}) {
  return (
    <Dropdown width={296} maxHeight={360} trigger={
      <button type="button" aria-haspopup="true" aria-label="Đổi màu và biểu tượng" title="Đổi màu và biểu tượng"
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] transition-[filter] hover:brightness-110"
        style={{ background: color }}>
        <ProjectIcon name={icon} size={21} stroke={1.25} />
        <span aria-hidden className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-app bg-surface text-2">
          <ChevronDown size={10} strokeWidth={2.5} />
        </span>
      </button>
    }>
      {() => (
        <div className="p-1.5">
          <div role="radiogroup" aria-label="Màu nhận diện" className="flex items-center justify-between">
            {PROJECT_COLORS.map(c => (
              <button type="button" key={c.value} role="radio" aria-checked={color === c.value} aria-label={c.name} title={c.name} onClick={() => onColor(c.value)}
                className={cx('h-6 w-6 rounded-md transition-transform', color === c.value ? 'scale-110 ring-2 ring-ink-400 ring-offset-2 dark:ring-offset-ink-900' : 'hover:scale-105')}
                style={{ background: c.value }} />
            ))}
          </div>
          <div role="radiogroup" aria-label="Biểu tượng" className="mt-3 grid grid-cols-8 gap-1 border-t border-app pt-3">
            {PROJECT_ICON_CHOICES.map(i => (
              <button type="button" key={i.key} role="radio" aria-checked={icon === i.key} aria-label={i.label} title={i.label} onClick={() => onIcon(i.key)}
                className={cx('flex aspect-square items-center justify-center rounded-md border text-1 transition-colors', icon === i.key ? 'bg-app' : 'border-transparent hover:bg-app')}
                style={icon === i.key ? { borderColor: color, boxShadow: `inset 0 0 0 1px ${color}` } : undefined}>
                <ProjectIcon name={i.key} size={19} color={icon === i.key ? color : undefined} />
              </button>
            ))}
          </div>
        </div>
      )}
    </Dropdown>
  )
}
