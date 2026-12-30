import {
  Bot, BookOpen, Briefcase, CalendarDays, Camera, ChartColumn, CodeXml, Cpu, Database, FlaskConical, FolderOpen, Globe,
  GraduationCap, Heart, Leaf, Lightbulb, Megaphone, Network, Palette, Rocket, Server, ShieldCheck, Smartphone, Users, Wifi, Wrench,
  type LucideIcon,
} from 'lucide-react'

/** Icon project: Project.icon là key chuỗi lưu ở backend → icon nét mảnh (Lucide, ISC). */
const ICONS: Record<string, LucideIcon> = {
  folder: FolderOpen, code: CodeXml, chip: Cpu, cpu: Cpu, server: Server, wifi: Wifi, book: BookOpen,
  flask: FlaskConical, users: Users, briefcase: Briefcase, rocket: Rocket, graduation: GraduationCap,
  globe: Globe, bulb: Lightbulb, heart: Heart,
  database: Database, mobile: Smartphone, design: Palette, chart: ChartColumn, shield: ShieldCheck, tool: Wrench,
  calendar: CalendarDays, megaphone: Megaphone, ai: Bot, network: Network, camera: Camera, leaf: Leaf,
}

/** Danh sách icon cho người dùng chọn khi tạo / sửa project. */
export const PROJECT_ICON_CHOICES: { key: string; label: string }[] = [
  { key: 'folder', label: 'Thư mục' }, { key: 'code', label: 'Phần mềm' }, { key: 'chip', label: 'Vi điều khiển' },
  { key: 'book', label: 'Môn học' }, { key: 'flask', label: 'Nghiên cứu' }, { key: 'graduation', label: 'Đồ án' },
  { key: 'users', label: 'Nhóm' }, { key: 'briefcase', label: 'Công việc' }, { key: 'rocket', label: 'Khởi nghiệp' },
  { key: 'bulb', label: 'Ý tưởng' }, { key: 'globe', label: 'Website' }, { key: 'heart', label: 'Cộng đồng' },
  { key: 'database', label: 'Cơ sở dữ liệu' }, { key: 'mobile', label: 'Ứng dụng di động' }, { key: 'design', label: 'Thiết kế' },
  { key: 'chart', label: 'Dữ liệu & phân tích' }, { key: 'shield', label: 'An toàn thông tin' }, { key: 'tool', label: 'Kỹ thuật' },
  { key: 'calendar', label: 'Sự kiện' }, { key: 'megaphone', label: 'Truyền thông' }, { key: 'ai', label: 'Trí tuệ nhân tạo' },
  { key: 'network', label: 'Mạng máy tính' }, { key: 'server', label: 'Máy chủ & Data Center' }, { key: 'camera', label: 'Đa phương tiện' }, { key: 'leaf', label: 'Môi trường' },
]

export const PROJECT_COLORS: { value: string; name: string }[] = [
  { value: '#ab1f24', name: 'Đỏ DNTU' }, { value: '#e8833a', name: 'Cam' }, { value: '#f5a524', name: 'Vàng' }, { value: '#00a57d', name: 'Xanh ngọc' },
  { value: '#5d9cec', name: 'Xanh dương' }, { value: '#8b5cf6', name: 'Tím' }, { value: '#d6336c', name: 'Hồng' }, { value: '#46505c', name: 'Xám mực' },
]

/** Icon nét siêu mảnh (kiểu "thin"): stroke 1px. `color` tô icon; `duo` (tuỳ chọn) thêm bản lệch màu mờ phía sau. */
export function ProjectIcon({ name, size = 20, color, duo, stroke = 1, className }: {
  name?: string | null; size?: number; color?: string; duo?: boolean; stroke?: number; className?: string
}) {
  const I = ICONS[(name ?? '').toLowerCase()] ?? FolderOpen
  if (!duo) return <I size={size} strokeWidth={stroke} className={className} style={{ color }} />
  return (
    <span className={className} style={{ position: 'relative', display: 'inline-flex', width: size, height: size }}>
      <I size={size} strokeWidth={stroke} style={{ position: 'absolute', left: -size * 0.12, top: size * 0.12, color, opacity: 0.5 }} />
      <I size={size} strokeWidth={stroke} style={{ position: 'relative' }} />
    </span>
  )
}
