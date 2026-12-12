# Database setup

PostgreSQL is the system of record for Version 1. The Prisma schema is located at `../prisma/schema.prisma`.

From the `backend` directory:

```powershell
docker compose up -d
npx prisma generate
npm run db:push
npm run db:seed
```

`db:push` creates or updates the PostgreSQL tables from the Prisma schema. `db:seed` creates the demo university, Main Admin, authorized demo registration IDs, sample rooms, approved sample PCs and a sample issue.

The database itself is stored in the Docker volume `lms_postgres_data`, not in a flat file inside the ZIP. This is normal for PostgreSQL. Use `pg_dump` for a portable backup after the database has been initialized.
