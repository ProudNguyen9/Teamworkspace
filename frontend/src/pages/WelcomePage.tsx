import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { post } from '../lib/api'
import { useAuth } from '../stores/auth'
import { OwlMark } from './auth/AuthLayout'
import { cx } from '../lib/utils'

const USE_CASES = [
  { key: 'study', icon: '🎓', label: 'Học tập & đồ án', desc: 'Nhóm môn học, đồ án tốt nghiệp, bài tập lớn' },
  { key: 'teaching', icon: '📚', label: 'Giảng dạy', desc: 'Quản lý lớp, giao bài, theo dõi tiến độ sinh viên' },
  { key: 'research', icon: '🔬', label: 'Nghiên cứu', desc: 'Đề tài, lab, nhóm nghiên cứu khoa học' },
  { key: 'work', icon: '🏢', label: 'Công việc tổ chức', desc: 'Phòng ban, CLB, ban cán sự, sự kiện' },
]
const GOALS = [
  'Chia việc rõ ràng trong nhóm', 'Theo dõi tiến độ bằng Kanban', 'Quản lý sprint/đợt làm việc',
  'Lưu tài liệu chung (wiki)', 'Không bỏ sót deadline', 'Báo cáo tiến độ cho giảng viên',
]

// Wizard chào mừng cho user mới — 2 bước nhanh rồi vào app
export function WelcomePage() {
  const nav = useNavigate()
  const { me, loadMe } = useAuth()
  const [step, setStep] = useState(0)
  const [useCase, setUseCase] = useState('')
  const [goals, setGoals] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  async function finish() {
    setBusy(true)
    try {
      await post('/api/v1/me/onboarding', { useCase, goals, completed: true })
      await loadMe()
      nav('/', { replace: true })
    } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-app p-6">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <div className="mb-3 flex justify-center"><OwlMark size={56} /></div>
          <h1 className="font-display text-2xl font-bold text-1">Chào {me?.displayName?.split(' ').pop()}! Cú DNTU chào bạn 🦉</h1>
          <p className="mt-1 text-sm text-2">Hai câu nhanh để workspace gợi ý đúng nhu cầu của bạn.</p>
          <div className="mx-auto mt-4 flex w-40 gap-1.5">
            {[0, 1].map(i => <div key={i} className={cx('h-1 flex-1 rounded-full', step >= i ? 'bg-dntu-600' : 'bg-ink-200 dark:bg-ink-700')} />)}
          </div>
        </div>

        {step === 0 && (
          <div>
            <h2 className="mb-3 text-center text-[15px] font-semibold text-1">Bạn dùng TeamWorkspace chủ yếu để…</h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {USE_CASES.map(u => (
                <button key={u.key} onClick={() => { setUseCase(u.key); setStep(1) }}
                  className={cx('card p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md',
                    useCase === u.key && 'ring-2 ring-dntu-600')}>
                  <div className="text-2xl">{u.icon}</div>
                  <div className="mt-2 text-[14px] font-bold text-1">{u.label}</div>
                  <div className="mt-0.5 text-xs text-3">{u.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="mb-3 text-center text-[15px] font-semibold text-1">Điều gì quan trọng với bạn nhất? (chọn nhiều)</h2>
            <div className="flex flex-wrap justify-center gap-2">
              {GOALS.map(g => {
                const active = goals.includes(g)
                return (
                  <button key={g} onClick={() => setGoals(prev => active ? prev.filter(x => x !== g) : [...prev, g])}
                    className={cx('chip border px-3 py-1.5 text-[13px] transition-all',
                      active ? 'border-dntu-600 bg-dntu-50 text-dntu-700 dark:bg-dntu-950 dark:text-dntu-300' : 'border-app text-2 hover:border-ink-400')}>
                    {g}
                  </button>
                )
              })}
            </div>
            <div className="mt-8 flex justify-center gap-3">
              <button className="btn btn-ghost" onClick={() => setStep(0)}>Quay lại</button>
              <button className="btn btn-primary px-8" disabled={busy} onClick={finish}>{busy ? 'Đang lưu…' : 'Bắt đầu làm việc'}</button>
            </div>
            <div className="mt-3 text-center">
              <button className="text-xs text-3 hover:text-2" onClick={finish}>Bỏ qua, tự khám phá sau</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
