# Quy tắc bắt buộc của dự án DNTU TeamWorkspace

## Bản quyền — tuyệt đối không vi phạm

1. **Không copy** bất kỳ code, CSS, asset, i18n key, tên bảng/cột, route, response shape hoặc text nào từ dự án nguồn khác mang giấy phép AGPL.
2. Mọi tham khảo sản phẩm quản lý công việc khác chỉ dùng để **hiểu ý tưởng, danh sách chức năng, bố cục và luồng UX** — hiểu ý tưởng rồi tự thiết kế lại.
3. Ngoại lệ thuộc quyền sở hữu của chủ dự án: **auth/login/register, module `chat` và module `ai-assistant` của `../Skill_Bridge_Backend` + `../Skill_Bridge_Fontend`** — được phép port và adapt sang React+Vite + ASP.NET Core modular monolith.
4. Mọi thư viện bên thứ ba phải có license MIT/Apache/BSD; kiểm tra license trước khi thêm dependency, không dùng package GPL/AGPL. **Ngoại lệ đã duyệt:** `gsap` được phép dùng để giữ nguyên hoạt ảnh linh vật Cú Trí Tuệ (ported từ SkillBridge).
5. Tên bảng, cột, route, response của repo này phải là thiết kế riêng.
6. Khi tích hợp chế độ `SkillBridge`, mọi bảng TeamWorkspace nằm trong schema `tw`; các bảng SkillBridge nằm trong schema `dbo`. Không ghi vào các bảng được chiếu (`WorkItems`, `WorkItemAssignees`, `Comments`) bằng `ExecuteUpdate`/`ExecuteDelete`/SQL thô — mọi thao tác ghi phải đi qua `TwDbContext.SaveChangesAsync` để bộ chiếu cập nhật `dbo` trong cùng transaction.
7. Mỗi khi `Skill_Bridge_Backend` thay đổi cột ở các bảng dùng chung (`users`, `roles`, `user_roles`, `student_profiles`, `lecturer_profiles`, `lecturer_assignments`, `companies`, `company_members`, `projects`, `project_members`, `project_milestones`, `workspace_settings`, `project_tasks`, `project_task_assignees`, `task_comments`, `task_checklist_items`, `project_activities`, `workspace_links`), bắt buộc chạy test hợp đồng schema ở `Teamworkspace/backend/tests/TeamWorkspace.Tests`.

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

- Chế độ `Standalone` (mặc định): LocalDB `(localdb)\MSSQLLocalDB`, database `DNTUTeamWorkspace`, schema `tw` (`sqllocaldb start MSSQLLocalDB` trước khi chạy).
- Chế độ `SkillBridge`: đặt `Integration:Mode=SkillBridge`, `ConnectionStrings:Default` trỏ database dùng chung với SkillBridge, kèm `SkillBridge:Jwt:{Issuer,Audience,SigningKey}`, `SkillBridge:BaseUrl`, `Integration:ServiceKey`. Ở chế độ này tắt `/dev/reset`, `DevSeed` và auth cục bộ.
- Redis: `localhost:6379`.
- Backend: `dotnet run --project backend/src/TeamWorkspace.Api` — OpenAPI tại `/openapi/v1.json`.
- Frontend: `cd frontend && npm run dev` (cổng `5174` khi chạy kèm SkillBridge FE `3000`). API client sinh bằng **Orval** từ OpenAPI (`npm run gen:api`), không viết tay endpoint.
- Phân quyền FE: `@casl/ability` + `@casl/react`, ability build từ permissions.

## E2E nhanh (dev)

- Tài khoản seed dev: `admin@teamworkspace.local` / mật khẩu `TeamWorkspace.Test#2026` (xem `backend/src/TeamWorkspace.Api/DevSeed.cs` — hằng `TestPassword`).
- Playwright có sẵn ở `../capture-runner/node_modules/playwright`; đăng nhập bằng cách gọi `POST /api/v1/auth/login` rồi set `localStorage["tw.tokens"]` = `data` trước khi mở trang.
- Sidebar tách riêng ở `frontend/src/shell/Sidebar.tsx`; tùy chỉnh điều hướng lưu qua preferences key `nav.sidebar.{slug}` (`shell/navPrefs.ts`).
- Tạo project chỉ có một giao diện: hộp thoại `frontend/src/pages/ProjectCreateModal.tsx`, mở bằng `openProjectCreate()` (`stores/projectCreate.ts`) từ mọi lối vào; route `/:slug/projects/new` chỉ mở hộp thoại này — không thêm form tạo project thứ hai.
- Tài khoản chưa thuộc workspace nào được tự cấp “Không gian của {tên}” khi vào `/` (`ensurePersonal` trong `frontend/src/stores/workspace.ts`); nếu đang có lời mời chờ thì mở `/invites` trước.
