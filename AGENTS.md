# Quy tắc bắt buộc của dự án DNTU TeamWorkspace

## Bản quyền — tuyệt đối không vi phạm

1. **Không copy** bất kỳ code, CSS, asset, i18n key, tên bảng/cột, route, response shape hoặc text nào từ `../TeamWorkspace` (bản fork Plane AGPL) hoặc từ Plane.
2. `../TeamWorkspace` chỉ được dùng để **tham khảo danh sách chức năng, bố cục và luồng UX** — hiểu ý tưởng rồi tự thiết kế lại. Tương tự các sản phẩm như Plane/Linear/Jira: học cách tổ chức thông tin, không sao chép biểu đạt.
3. Ngoại lệ duy nhất: **auth/login/register của `../Backend` + `../Frontend` (SkillBridge)** — đây là code của chính chủ dự án, được phép port và adapt sang React+Vite.
4. Mọi thư viện bên thứ ba phải có license MIT/Apache/BSD; kiểm tra license trước khi thêm dependency, không dùng package GPL/AGPL.
5. Tên bảng, cột, route, response của repo này phải là thiết kế riêng (không trùng hệ thống snake_case/contract của Plane).
6. Không đưa chuỗi `plane`, `propel`, `makeplane` vào bất cứ đâu trong repo này.

## Giao diện — không "thuần AI"

1. Nhìn vào phải nhận ra **DNTU**: đỏ `#AB1F24` / `#8E191E`, giấy ấm, mực navy `#24262B`, logo DNTU, mascot cú, typography Plus Jakarta Sans/Be Vietnam Pro + Fraunces cho tiêu đề, copy tiếng Việt học thuật (Khoa, Học kỳ, Đồ án, Sprint).
2. Không làm kiểu template AI đại trà: tránh gradient tím-xanh generic, tránh card bo tròn + shadow mặc định trông giống mọi dashboard khác. Phong cách "in ấn/hồ sơ": hairline mảnh, radius nhỏ, nhấn đỏ tiết chế, trạng thái có màu riêng rõ ràng.
3. Mọi màn hình phải có trạng thái rỗng, loading skeleton, lỗi — với mascot/copy riêng, không dùng text mặc định.
4. Bố cục có thể học theo cách tổ chức của các công cụ quản lý công việc (sidebar workspace, header search, task peek, board/list) nhưng phải vẽ lại theo design tokens của riêng mình.
5. Dark mode, responsive, phím tắt (Ctrl+K, C) là bắt buộc ở các màn chính.

## Chất lượng — làm tới 100%

1. Không logic giả: tính năng chưa làm thật thì không hiện trên UI (không nút chết, không mock cứng).
2. Mỗi phase xong phải: `dotnet build` 0 lỗi, `dotnet test` pass, frontend `npm run build` pass, và chạy luồng E2E thật (Playwright hoặc browser preview) trước khi sang phase tiếp.
3. Phân quyền kiểm tra ở cả backend (bắt buộc) và frontend (CASL chỉ để hiển thị).
4. Không commit secrets; cấu hình nhạy cảm qua user-secrets/env vars.

## Môi trường dev (Windows)

- SQL Server: LocalDB `(localdb)\MSSQLLocalDB`, database `DNTUTeamWorkspace` (`sqllocaldb start MSSQLLocalDB` trước khi chạy).
- Redis: `localhost:6379` (đang chạy sẵn trên máy).
- Backend: `dotnet run --project backend/src/TeamWorkspace.Api` — OpenAPI tại `/openapi/v1.json`.
- Frontend: `cd frontend && npm run dev`. API client sinh bằng **Orval** từ OpenAPI (`npm run gen:api`), không viết tay endpoint.
- Phân quyền FE: `@casl/ability` + `@casl/react`, ability build từ `/api/v1/auth/me` permissions.

## E2E nhanh (dev)

- Tài khoản seed dev: `admin@teamworkspace.local` / mật khẩu `TeamWorkspace.Test#2026` (xem `backend/src/TeamWorkspace.Api/DevSeed.cs` — hằng `TestPassword`).
- Playwright có sẵn ở `../capture-runner/node_modules/playwright`; đăng nhập bằng cách gọi `POST /api/v1/auth/login` rồi set `localStorage["tw.tokens"]` = `data` trước khi mở trang.
- Sidebar tách riêng ở `frontend/src/shell/Sidebar.tsx`; tùy chỉnh điều hướng lưu qua preferences key `nav.sidebar.{slug}` (`shell/navPrefs.ts`).
