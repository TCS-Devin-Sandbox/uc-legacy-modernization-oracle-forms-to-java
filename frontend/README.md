# HRMS frontend (React 18 + TypeScript)

React replacement for the Oracle Forms screens (see `../migration-plan/component-mapping.md`).

| Legacy form | Route | Page |
|---|---|---|
| HRMS_LOGIN | `/login` | `LoginPage` |
| HRMS_MENU | `/` | `Layout` + `MenuPage` |
| HRMS_EMPLOYEE | `/employees` | `EmployeePage` |
| HRMS_LEAVE | `/leave` | `LeavePage` |
| HRMS_PAYROLL | `/payroll` | `PayrollPage` (needs `PAYROLL:VIEW`) |
| HRMS_PERFORMANCE | `/performance` | `PerformancePage` |

## Run

```bash
npm install
npm run dev        # http://localhost:5173, in-browser mock API
npm run dev:http   # same, against the Spring Boot backend on :8080 (.env.http)
npm test           # Vitest + Testing Library
npm run lint && npm run build
```

## API modes

All server calls go through the `HrmsApi` interface (`src/api/HrmsApi.ts`).

- **mock** (default): `src/api/mock/mockApi.ts`, an in-memory API seeded from the legacy
  `data/seed` SQL. It applies the business rules in `business-rules-catalog.md` with the FIX
  dispositions (e.g. the password is checked, unlike `PKG_SECURITY.authenticate`). Demo users
  share the password `Welcome1`.
- **http**: set `VITE_API_MODE=http` to call the Spring Boot API at `/api/v1`
  (`docs/api-design.md`). The Vite dev server proxies `/api` to `http://localhost:8080`.
