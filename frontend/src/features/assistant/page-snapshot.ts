// Giữ đường dẫn cũ: phần chụp trang và thực thi công cụ đã chuyển sang ./agent (ảnh chụp đánh số [n] theo đúng
// giao thức ui_* của backend SkillBridge, kèm ui_drag và công cụ của bề mặt đặc thù như IoT Lab).
export { capturePageSnapshot, captureContextSummary, resolveRef } from './agent/snapshot'
export { executeClientToolCalls } from './agent/executor'
