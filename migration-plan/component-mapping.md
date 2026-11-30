# Component Mapping: Oracle Forms / PL/SQL → Spring Boot + React

Checked against the legacy source (`ts-plsql-oracle-forms-legacy-codebase`: 11 packages, 6 Forms exports, 2 trigger files) using [business-rules-catalog.md](business-rules-catalog.md) (BR-*) and [dependency-map.md](dependency-map.md). Every public procedure/function in each `.pks` is listed. **Status** is the target state: *port* (same behaviour), *fix* (port with the catalog's FIX), *replace* (framework feature), *drop* (not needed), *defer* (needs a decision or missing source).

Java packages: `com.hrms.<module>` — `common`, `security`, `employee`, `leave`, `payroll`, `performance`, `reporting`, `integration`. REST paths follow [docs/api-design.md](../docs/api-design.md) under `/api/v1`.

## 1. Package → service mapping

### PKG_SECURITY → `com.hrms.security`

| PL/SQL | Java | Status | Rules / notes |
|---|---|---|---|
| `authenticate` | `AuthService.login` → `POST /auth/login` | fix | BR-SEC-001..005: **verify the password** (legacy never does), generic error, active employees only |
| `hash_password` | `PasswordEncoder` (BCrypt, `DelegatingPasswordEncoder`) | fix | MD5 → BCrypt; legacy MD5 hashes upgraded on next login |
| `is_session_valid` | `JwtAuthenticationFilter` | replace | 30-min expiry (BR-SEC-009) |
| `logout` | `POST /auth/logout` | port | stateless JWT; client drops token |
| `has_permission` | `PermissionEvaluator` + `@PreAuthorize("hasAuthority('PAYROLL:APPROVE')")` | port | BR-SEC-012 grade thresholds (≥8 all, ≥5 view, else leave + employee view) |
| `change_password` | `AuthService.changePassword` → `POST /auth/change-password` | port | BR-SEC-017 complexity |
| `encrypt_ssn` / `decrypt_ssn` | `SsnCipher` (AES-GCM, key from config/KMS) | fix | hard-coded key and CBC removed (BR-SEC-018/019) |

### PKG_EMPLOYEE → `com.hrms.employee`

| PL/SQL | Java | Status | Rules / notes |
|---|---|---|---|
| `create_employee` | `EmployeeService.create` → `POST /employees` | fix | BR-EMP-001..012; also creates salary + HIRE history (form path skipped them, BR-EMP-026) |
| `update_employee` | `EmployeeService.update` → `PUT /employees/{id}` | port | |
| `validate_employee` | `CreateEmployeeRequest` Bean Validation + `EmployeeValidator` | port | single email regex (BR-EMP-032) |
| `generate_emp_number` | `EmployeeNumberGenerator` (DB sequence) | fix | `MAX+1` race removed (BR-EMP-008) |
| `get_employee`, `get_employee_by_number`, `emp_exists`, `is_active` | `EmployeeService.findById/findByNumber` → `GET /employees/{id}` | port | |
| `search_employees` | `EmployeeService.search` (JPA Specification) → `GET /employees` | fix | SQL injection removed (BR-EMP-013) |
| `terminate_employee` | `EmployeeService.terminate` → `POST /employees/{id}/terminate` | fix | publishes `EmployeeTerminatedEvent`; Leave cancels pending requests (BR-EMP-018) |
| `transfer_employee` | `EmployeeService.transfer` → `POST /employees/{id}/transfer` | port | active only (BR-EMP-014) |
| `promote_employee` | `EmployeeService.promote` → `POST /employees/{id}/promote` | port | writes salary record via `SalaryService` |
| `rehire_employee` | `EmployeeService.rehire` → `POST /employees/{id}/rehire` | fix | DB trigger blocked rehire (BR-EMP-020) |
| `get_direct_reports` | `GET /employees/{id}/direct-reports` | port | |
| `get_org_chart` | `EmployeeService.getOrgChart` (recursive CTE) → `GET /employees/{id}/org-chart` | port | |
| `get_headcount_by_dept` | `ReportingService.headcount` | port | moved to reporting |
| `get_tenure_years` | `Employee.tenureYears()` | port | |
| `set_session_context` | Spring `SecurityContext` / `AuditorAware` | replace | |

### PKG_PAYROLL → `com.hrms.payroll`

| PL/SQL | Java | Status | Rules / notes |
|---|---|---|---|
| `create_pay_periods`, `get_current_period`, `close_pay_period` | `PayPeriodService` → `GET /payroll/periods` | port | pay date moves back to Friday (BR-PAY-003) |
| `create_payroll_run` | `PayrollService.createRun` → `POST /payroll/runs` | port | open period only (BR-PAY-004) |
| `calculate_payroll` | `PayrollService.calculate` (Spring Batch `payrollJob`) → `POST /payroll/runs/{id}/calculate` | fix | PENDING only (BR-PAY-006); one transaction per run, no 50-row partial commits |
| `calculate_employee_pay` | `PayrollCalculator.calculate(employee, period)` | port | |
| `calculate_federal_tax` | `TaxCalculator.federal` | fix | brackets in `TaxTable` config, not code (BR-PAY-012); HEAD_OF_HOUSEHOLD = DECIDE (BR-PAY-013) |
| `calculate_state_tax` | `TaxCalculator.state` | port | |
| `calculate_fica`, `calculate_medicare` | `TaxCalculator.socialSecurity/medicare` | port | wage base + additional Medicare |
| `approve_payroll` | `PayrollService.approve` → `POST /payroll/runs/{id}/approve` | port | CALCULATED only, `PAYROLL:APPROVE` |
| `reverse_payroll` | `PayrollService.reverse` → `POST /payroll/runs/{id}/reverse` | fix | status check added (BR-PAY-020) |
| `create_salary_record`, `get_current_salary`, `get_salary_as_of` | `SalaryService` → `GET /employees/{id}/salary-history` | port | used by Employee |
| `get_ytd_earnings`, `get_payslip` | `PayslipService` → `GET /payroll/runs/{id}/details` | port | |
| `generate_pay_register` | `PayRegisterExporter` (CSV) | port | `UTL_FILE` → file/object storage |

### PKG_LEAVE → `com.hrms.leave`

| PL/SQL | Java | Status | Rules / notes |
|---|---|---|---|
| `submit_leave_request` | `LeaveService.submit` → `POST /leave/requests` | fix | BR-LV-001..012; auto-approve types actually work (BR-LV-012); half day = one date (BR-LV-006) |
| `approve_leave_request` | `LeaveService.approve` → `POST /leave/requests/{id}/approve` | fix | approver must be the manager (BR-LV-013) |
| `reject_leave_request` | `LeaveService.reject` → `POST /leave/requests/{id}/reject` | port | releases pending (BR-LV-014) |
| `cancel_leave_request` | `LeaveService.cancel` → `POST /leave/requests/{id}/cancel` | port | BR-LV-015 |
| `calculate_business_days` | `BusinessDayCalculator` | port | observed holidays still DECIDE (BR-LV-005) |
| `check_leave_overlap` | `LeaveRequestRepository.existsOverlap` | port | BR-LV-008 |
| `get_leave_balance`, `adjust_leave_balance`, `initialize_balances` | `LeaveBalanceService` → `GET /leave/balances` | port | |
| `get_pending_requests` | `GET /leave/pending-approvals` | port | |
| `get_team_calendar` | `GET /leave/team-calendar?month=` | port | endpoint added to api-design |
| `run_monthly_accrual` | Spring Batch `leaveAccrualJob` | fix | idempotent per month (BR-LV-016) |
| `process_carryover`, `expire_carryover` | Spring Batch `leaveCarryoverJob` | fix | double subtraction removed (BR-LV-018) |

### PKG_PERFORMANCE → `com.hrms.performance`

| PL/SQL | Java | Status | Rules / notes |
|---|---|---|---|
| `create_review_cycle`, `open_review_cycle`, `close_review_cycle` | `ReviewCycleService` → `GET /performance/cycles` | port | DRAFT → OPEN → CLOSED (BR-PRF-001) |
| `generate_reviews_for_cycle`, `create_review` | `ReviewService.generateForCycle` | port | active employees with a manager (BR-PRF-002) |
| `submit_self_assessment` | `POST /performance/reviews/{id}/self-assessment` | port | BR-PRF-003 |
| `submit_manager_review` | `POST /performance/reviews/{id}/manager-review` | fix | rating 1–5, label (BR-PRF-004); status check added |
| `acknowledge_review` | `POST /performance/reviews/{id}/acknowledge` | port | |
| `get_team_reviews` | `GET /performance/reviews?reviewer=me` | port | |
| `add_goal`, `update_goal_progress` | `GoalService` → `POST /performance/goals`, `PUT /performance/goals/{id}/progress` | port | total weight ≤ 100 |
| `get_rating_distribution` | `ReportingService.ratingDistribution` | port | |

### Shared: PKG_COMMON, PKG_VALIDATION, PKG_AUDIT, PKG_NOTIFICATION → `com.hrms.common`

| PL/SQL | Java | Status | Notes |
|---|---|---|---|
| `PKG_COMMON.get_param*` / `set_param` | `SystemParameterService` (table `SYSTEM_PARAMETERS`) | port | |
| `PKG_COMMON.business_days_between`, `add_business_days` | `BusinessDayCalculator` | port | shared with Leave |
| `PKG_COMMON.format_*`, `get_fiscal_*` | DTO formatting / `FiscalCalendar` | port | display formatting moves to React |
| `PKG_COMMON.log_error`, `log_info` | SLF4J + `@ControllerAdvice` | replace | |
| `PKG_COMMON.is_valid_*`, `PKG_VALIDATION.*` | Bean Validation annotations + `Validators` | port | one email regex everywhere (BR-EMP-032) |
| `PKG_VALIDATION.validate_salary_for_grade` | `SalaryService` check against `JOB_GRADES` | port | |
| `PKG_AUDIT.log_action`, `get_change_history` | `AuditService` + JPA entity listener | fix | allow `STATUS_CHANGE` action (audit constraint mismatch) |
| `PKG_AUDIT.purge_old_records` | `@Scheduled` purge | port | retention = DECIDE |
| `PKG_NOTIFICATION.send_notification`, `cancel_notification` | `NotificationService` (Spring events → queue table) | port | |
| `PKG_NOTIFICATION.process_queue`, `retry_failed` | `@Scheduled` + `JavaMailSender` | fix | SMTP from config, not code |

### PKG_REPORTING → `com.hrms.reporting`, PKG_INTEGRATION → `com.hrms.integration`

| PL/SQL | Java | Status | Notes |
|---|---|---|---|
| `headcount_report`, `turnover_report`, `new_hires_report`, `compensation_summary`, `leave_utilization_report`, `payroll_summary_report`, `eeo_compliance_report` | `ReportingService` → `GET /reports/{name}` (JSON + CSV) | port | `HRMS_REPORTS` form is missing; UI deferred |
| `refresh_reporting_tables` | — | drop | placeholder in source; query live tables or a view |
| `generate_gl_journal` | `GlJournalExporter` (Spring Batch) | port | pipe-delimited file |
| `export_benefits_feed` | `BenefitsFeedExporter` | port | fixed width |
| `import_time_attendance`, `sync_org_structure` | — | defer | stubs in source; needs real interface spec |
| `get_integration_status` | `GET /integration/status` | port | |

## 2. Forms → React mapping (built in `frontend/`)

| Form | Route / component | Blocks / tabs → UI | Status |
|---|---|---|---|
| `HRMS_LOGIN` | `/login` `LoginPage` | USERNAME, PASSWORD, BTN_LOGIN, ERROR_MSG → React Hook Form + Zod, `role=alert`; legacy messages kept | done |
| `HRMS_MENU` (+ `.mmb`) | `Layout` + `MenuPage` | menu items → nav + tiles hidden by `can(module, action)`; route guard shows "Access denied." | done; Reports/Admin deferred (forms missing) |
| `HRMS_EMPLOYEE` | `/employees` `EmployeePage` | search block → `SearchForm`; `TP_PERSONAL` + `TP_JOB` → `EmployeeEditor`; transfer/terminate → `EmployeeActions`; `SALARY` block → `SalaryHistory`; `TP_HISTORY` → `EmploymentHistory`; `TP_DEPENDENTS` → placeholder | done; dependents need an endpoint |
| LOVs `LOV_DEPARTMENTS`, `LOV_JOB_TITLES`, `LOV_MANAGERS`, `LOV_LOCATIONS` | `<select>` fed by `useLookups()` / employee search | active rows only | done |
| `HRMS_LEAVE` | `/leave` `LeavePage` | `LEAVE_BALANCE` → stat cards; `TP_MY_REQUESTS`, `TP_NEW_REQUEST`, `TP_APPROVALS`, `TP_CALENDAR` → tabs | done |
| `HRMS_PAYROLL` | `/payroll` `PayrollPage` | `TP_PERIODS`, `TP_RUNS`, `TP_DETAILS`; Create/Calculate/Approve (+Reverse) buttons by status and permission | done |
| `HRMS_PERFORMANCE` | `/performance` `PerformancePage` | `TP_CYCLES`, `TP_REVIEWS` (self + team/manager review), `TP_GOALS` | done |
| `HRMS_REPORTS`, `HRMS_ADMIN` | — | referenced by menu, not in source | defer |

## 3. Trigger migration

| Legacy trigger | Target |
|---|---|
| Forms `WHEN-NEW-FORM-INSTANCE` (session check) | `RequireAuth` route guard + JWT filter |
| Forms `WHEN-VALIDATE-ITEM` / `WHEN-VALIDATE-RECORD` | Zod schema (client) + Bean Validation (server) |
| Forms `PRE-INSERT` (emp number, defaults) | `EmployeeService.create` (server only) |
| Forms `POST-QUERY` (lookup display) | DTO mapping + `useQuery` |
| Forms `WHEN-BUTTON-PRESSED` | `useMutation` → REST call |
| Forms `ON-ERROR` / `ON-MESSAGE` | `@ControllerAdvice` problem details → `ErrorBanner` |
| DB `trg_employees` (BIU validation, history, emp number) | `EmployeeService` + `EmployeeHistoryListener`; history columns fixed to match DDL |
| DB `trg_employees` rehire block | removed (BR-EMP-020) |
| DB `trg_audit` (row audit) | `AuditEntityListener` (`@PostPersist/@PostUpdate/@PostRemove`) |

## 4. Gaps found while checking

- The previous version listed only 4 packages; `PKG_COMMON`, `PKG_VALIDATION`, `PKG_AUDIT`, `PKG_NOTIFICATION`, `PKG_REPORTING`, `PKG_INTEGRATION` were missing.
- `promote_employee`, `rehire_employee`, salary procedures, pay-period procedures, `acknowledge_review` and goal procedures had no mapping.
- `process_carryover` was named as the double-subtraction site; the bug comment is on `expire_carryover` (BR-LV-018). Both map to `leaveCarryoverJob`.
- No `PKG_DEPARTMENT` exists; departments are reference data served by `GET /lookups`.
- New endpoints needed beyond api-design.md: `GET /lookups`, `GET /auth/me`, `GET /leave/team-calendar`, `GET /leave/business-days`, `POST /employees/{id}/promote|rehire`, `POST /performance/reviews/{id}/acknowledge`.
