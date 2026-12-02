# DNTU.TeamWorkspace

Nền tảng quản lý công việc nhóm cho sinh viên & giảng viên DNTU — work items, kanban/gantt/calendar, sprints, wiki cộng tác realtime (CRDT), intake, notifications, webhooks, API ngoài.

## Kiến trúc

- **Backend**: ASP.NET Core 10 modular monolith — modules `Identity`, `Workspaces`, `Work`, `Collab`, `Platform`; SQL Server + Redis; SignalR cho realtime; OpenAPI tại `/openapi/v1.json`.
- **Frontend**: React 19 + Vite + Tailwind 4 + TanStack Query; API client sinh tự động bằng Orval từ OpenAPI (`npm run gen:api`); collaborative editor Quill + Yjs.

## Chạy development (Windows)

Yêu cầu: .NET 10 SDK, Node 22+, SQL Server LocalDB, Redis trên localhost.

```powershell
sqllocaldb start MSSQLLocalDB

# backend — http://localhost:5215
cd backend/src/TeamWorkspace.Api
dotnet run

# frontend — http://localhost:5174 (hoặc 5173)
cd frontend
npm ci
npm run dev
```

Tài khoản seed dev: `admin@teamworkspace.local` / `TeamWorkspace.Test#2026`.

### Lệnh hữu ích

| Lệnh | Tác dụng |
|---|---|
| `cd frontend && npm run gen:api` | Sinh lại typed client từ OpenAPI (backend phải đang chạy) |
| `node backend/e2e-full.cjs` | E2E API suite (102 tests) |
| `cd backend/tests/TeamWorkspace.Tests && dotnet test` | Integration tests xUnit |
| `cd frontend && npm run build` | Guard API-usage + strict tsc + vite build |

## Chạy production bằng Docker

Yêu cầu: Docker Desktop.

```bash
# tạo file .env cạnh docker-compose.yml:
#   SA_PASSWORD=<mật khẩu sql server mạnh>
#   JWT_SIGNING_KEY=<khóa bí mật ít nhất 64 ký tự>

docker compose up -d --build
```

Mở http://localhost:8080 — database tự migrate khi API khởi động, đăng ký tài khoản đầu tiên qua UI.

| Service | Image | Vai trò |
|---|---|---|
| `db` | mssql/server:2022 | SQL Server, volume `sqldata` |
| `redis` | redis:7-alpine | cache/backplane realtime |
| `api` | build từ `backend/Dockerfile` | ASP.NET Core, port trong 8080 |
| `web` | build từ `frontend/Dockerfile` | nginx serve SPA + reverse proxy API/SignalR |

## Quy tắc dự án

Xem `AGENTS.md` — bắt buộc về bản quyền, design system DNTU và chất lượng.
