import type { ReactNode } from 'react'

// Logo chim cú DNTU — tự vẽ cho hệ thống này (không lấy từ nguồn ngoài)
export function OwlMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#ab1f24" />
      <path d="M32 12c-9 0-15 7-15 16 0 11 6 20 15 24 9-4 15-13 15-24 0-9-6-16-15-16z" fill="#fff" />
      <circle cx="25.5" cy="28" r="5.5" fill="#ab1f24" /><circle cx="38.5" cy="28" r="5.5" fill="#ab1f24" />
      <circle cx="25.5" cy="28" r="2.2" fill="#fff" /><circle cx="38.5" cy="28" r="2.2" fill="#fff" />
      <path d="M32 33l-2.5 4h5z" fill="#f5a524" />
    </svg>
  )
}

export function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex min-h-screen bg-app">
      {/* form */}
      <div className="flex w-full flex-col justify-center px-6 py-10 sm:px-14 lg:w-[46%] lg:px-20">
        <div className="mx-auto w-full max-w-md anim-fade">
          <div className="mb-8 flex items-center gap-3">
            <img src="/dntu-logo.svg" alt="DNTU" width={42} height={42} />
            <div>
              <div className="font-display text-lg font-bold leading-tight text-1">DNTU TeamWorkspace</div>
              <div className="text-xs text-3">Đại học Công nghệ Đồng Nai</div>
            </div>
          </div>
          <h1 className="font-display text-2xl font-bold text-1">{title}</h1>
          <p className="mt-1.5 text-sm text-2">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
      </div>
      {/* branding panel */}
      <div className="relative hidden flex-1 overflow-hidden lg:block" style={{ background: 'linear-gradient(160deg, #8e191e 0%, #ab1f24 45%, #540f13 100%)' }}>
        <div className="absolute inset-0 opacity-[.13]" style={{ backgroundImage: 'radial-gradient(circle at 25% 20%, #fff 0.8px, transparent 0.8px)', backgroundSize: '26px 26px' }} />
        <div className="relative z-10 flex h-full flex-col justify-between p-14">
          <div className="flex items-center gap-3 text-white/90">
            <span className="text-sm font-semibold tracking-widest uppercase">DNTU · Since 2005</span>
          </div>
          <div className="max-w-lg">
            <OwlMark size={84} />
            <h2 className="font-display mt-6 text-4xl font-bold leading-snug text-white">
              Nơi đồ án, nhóm và giảng viên<br />cùng nhịp một tiến độ.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-white/75">
              Quản lý công việc theo workspace khoa/phòng, project cho từng đồ án — môn học,
              Kanban trực quan, sprint rõ ràng và thông báo tức thì. Xây dựng cho sinh viên và giảng viên DNTU.
            </p>
            <div className="mt-8 flex gap-3">
              {['Kanban kéo-thả', 'Sprint & Module', 'Wiki nội bộ'].map(x => (
                <span key={x} className="rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-medium text-white/85">{x}</span>
              ))}
            </div>
          </div>
          <div className="text-xs text-white/50">© {new Date().getFullYear()} Đại học Công nghệ Đồng Nai — Đồ án TeamWorkspace</div>
        </div>
      </div>
    </div>
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-2">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-dntu-600">{error}</span>}
    </label>
  )
}
