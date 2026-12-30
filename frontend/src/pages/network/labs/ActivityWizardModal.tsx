// Trình soạn đề bài thực hành (Activity Wizard) cho Giảng viên / Doanh nghiệp.
import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import type { GradeCheckKind, LabGradeCheck, NetDoc } from '../model/netTypes'

const CHECK_KINDS: { value: GradeCheckKind; label: string }[] = [
  { value: 'hardware_post', label: 'Server đạt POST PASS' },
  { value: 'hardware_cpu', label: 'Số lượng CPU tối thiểu' },
  { value: 'hardware_ram', label: 'Dung lượng RAM ECC (GB)' },
  { value: 'hardware_raid', label: 'Mảng RAID hợp lệ' },
  { value: 'hardware_nic', label: 'Card mạng PCIe NIC' },
  { value: 'hardware_psu', label: 'Nguồn đôi dự phòng PSU' },
  { value: 'rack_mounted', label: 'Gắn trên tủ Rack 42U' },
  { value: 'port_up', label: 'Cổng vật lý UP' },
  { value: 'vlan_exists', label: 'Có VLAN' },
  { value: 'trunk_port', label: 'Cổng Trunk 802.1Q' },
  { value: 'stp_root', label: 'STP Root Bridge' },
  { value: 'ospf_neighbor_full', label: 'OSPF Neighbor FULL' },
  { value: 'bgp_established', label: 'BGP Established' },
  { value: 'hsrp_active', label: 'HSRP Active' },
  { value: 'nat_configured', label: 'Đã cấu hình NAT/PAT' },
  { value: 'acl_configured', label: 'Đã cấu hình ACL' },
  { value: 'service_enabled', label: 'Dịch vụ Server bật' },
  { value: 'probe_ping', label: 'Kiểm thử Ping thành công' },
  { value: 'probe_ping_blocked', label: 'Kiểm thử âm tính: bị ACL chặn' },
  { value: 'probe_dns', label: 'Phân giải DNS thành công' },
  { value: 'probe_http', label: 'Truy cập HTTP thành công' },
]

export function ActivityWizardModal({ doc, onSave, onClose }: { doc: NetDoc; onSave: (next: NetDoc) => void; onClose: () => void }) {
  const [title, setTitle] = useState(doc.title ?? '')
  const [instructions, setInstructions] = useState(doc.instructions ?? '')
  const [lockTopology, setLockTopology] = useState(Boolean(doc.locks?.lockTopology))
  const [lockHardware, setLockHardware] = useState(Boolean(doc.locks?.lockHardware))
  const [requireConsole, setRequireConsole] = useState(Boolean(doc.locks?.requireConsoleForCli))
  const [checks, setChecks] = useState<LabGradeCheck[]>(doc.checks ?? [])

  const addCheck = () => {
    setChecks(prev => [...prev, {
      id: `chk-${Date.now()}`,
      desc: 'Tiêu chí mới',
      weight: 20,
      kind: 'probe_ping',
      deviceId: doc.devices[0]?.id,
      params: {},
    }])
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-[740px] flex-col overflow-hidden rounded-lg border border-app bg-surface shadow-2xl" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-app px-4 py-3">
          <h3 className="text-[14.5px] font-semibold text-1">Activity Wizard — Thiết kế đề bài & Tiêu chí chấm điểm</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-3 hover:bg-app hover:text-1"><X size={16} /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-[12.5px]">
          <label className="block"><span className="mb-1 block font-medium text-2">Tên bài Lab</span>
            <input className="input" value={title} onChange={e => setTitle(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block font-medium text-2">Hướng dẫn đề bài</span>
            <textarea rows={3} className="input" value={instructions} onChange={e => setInstructions(e.target.value)} /></label>
          <div className="flex flex-wrap gap-4 rounded border border-app bg-app/50 p-2.5 text-[12px]">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={lockTopology} onChange={e => setLockTopology(e.target.checked)} /> Khóa sơ đồ thiết bị gốc</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={lockHardware} onChange={e => setLockHardware(e.target.checked)} /> Khóa tháo lắp phần cứng</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={requireConsole} onChange={e => setRequireConsole(e.target.checked)} /> Bắt buộc cắm cáp Console mới mở CLI</label>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-1">Tiêu chí chấm tự động ({checks.length})</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={addCheck}><Plus size={13} /> Thêm tiêu chí</button>
            </div>
            <div className="space-y-2">
              {checks.map((c, idx) => (
                <div key={c.id} className="grid grid-cols-[1fr_170px_70px_32px] items-center gap-1.5 rounded border border-app p-2">
                  <input className="input h-7 py-0 text-[12px]" value={c.desc} onChange={e => setChecks(prev => prev.map((x, i) => i === idx ? { ...x, desc: e.target.value } : x))} />
                  <select className="input h-7 py-0 text-[11.5px]" value={c.kind} onChange={e => setChecks(prev => prev.map((x, i) => i === idx ? { ...x, kind: e.target.value as GradeCheckKind } : x))}>
                    {CHECK_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
                  </select>
                  <input type="number" className="input h-7 py-0 text-center text-[12px]" value={c.weight} onChange={e => setChecks(prev => prev.map((x, i) => i === idx ? { ...x, weight: Number(e.target.value) || 0 } : x))} />
                  <button type="button" onClick={() => setChecks(prev => prev.filter((_, i) => i !== idx))} className="flex h-7 w-7 items-center justify-center rounded text-3 hover:text-red-600"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <footer className="flex justify-end gap-2 border-t border-app px-4 py-2.5">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Hủy</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => {
            onSave({ ...doc, title, instructions, locks: { lockTopology, lockHardware, requireConsoleForCli: requireConsole }, checks })
            onClose()
          }}>Lưu đề bài</button>
        </footer>
      </div>
    </div>
  )
}
