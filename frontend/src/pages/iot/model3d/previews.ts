// Ảnh xem trước chụp sẵn (public/iot-previews). Thêm hoặc sửa mẫu, vật dụng thì chụp lại:
// chạy `npm run dev`, mở /iot-gallery-dev.html rồi bấm "Chụp lại ảnh".
export type PreviewKind = 'templates' | 'items'
export const previewUrl = (kind: PreviewKind, id: string) => `${import.meta.env.BASE_URL}iot-previews/${kind}/${id}.webp`
