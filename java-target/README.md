# java-target — HRMS Spring Boot backend

```bash
docker compose --profile postgres up -d                               # PostgreSQL 16 on :5432
mvn spring-boot:run -Dspring-boot.run.profiles=seed                   # schema + legacy demo data, API on :8080
mvn verify                                                            # tests (Testcontainers; needs Docker)
```

| Profile | Effect |
|---|---|
| (default) | PostgreSQL, Flyway applies `db/migration` |
| `seed` | also applies `db/seed` (legacy `data/seed` scripts) |
| `oracle` | dual-run against the legacy Oracle schema; Flyway off |

`db/migration/V1__core_schema.sql` and `db/seed/V1000__seed_data.sql` are generated from the legacy repo:

```bash
python3 tools/oracle_to_postgres.py ../../ts-plsql-oracle-forms-legacy-codebase
```

Add later schema changes as new `V<n>__*.sql` files; do not edit V1. Views (`schema/views`) use `CONNECT BY` and are replaced by repository queries.
