# Laboratory Management System V1

A web-based system for managing university laboratories, computers, equipment, maintenance issues, and room reservations.

## Technologies Used

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Authentication:** JWT, bcrypt

## Features

- Role-based authentication and registration
- Admin dashboard and user management
- Laboratory room management
- Computer and equipment inventory
- Equipment movement tracking
- Issue reporting and maintenance
- Room reservations
- Hardware upgrade recommendations
- Email OTP verification

## Installation & Setup

**Requirements:** Node.js 20+, Docker Desktop, Git.

```bash
git clone https://github.com/Fakibazz/Lab_Management_System.git
cd Lab_Management_System/backend
```

Configure environment variables:

```powershell
Copy-Item .env.example .env
```

Install dependencies and initialize the database:

```bash
npm install
docker compose up -d
npx prisma generate
npm run db:push
npm run db:seed
npm start
```

Open: http://localhost:3000

## Demo Login Credentials

### Main Admin

| Field | Credentials |
|---|---|
| University | Demo University |
| University Code | DEMO |
| User ID | ADMIN001 |
| Password | Admin@12345 |

**Note:** The Main Admin must change the password on first login.

### Authorized Registration Accounts

These are approved registration records, not pre-created login accounts. Users must register with their ID and verify their institutional email through OTP.

| Role | Registration ID | Email |
|---|---|---|
| Student | `2023831022` | `2023831022@demo-university.edu` |
| Student | `2023831023` | `2023831023@demo-university.edu` |
| Student | `2023831024` | `2023831024@demo-university.edu` |
| Teacher | `TCH001` | `teacher1@demo-university.edu` |
| Teacher | `TCH002` | `teacher2@demo-university.edu` |
| Lab Assistant | `LAB001` | `lab1@demo-university.edu` |
| Lab Assistant | `LAB002` | `lab2@demo-university.edu` |

Users create their own passwords during registration.

**OTP:** If SMTP is not configured, the OTP will appear in the backend terminal.

## Useful Commands

```bash
npm start                 # Start application
npm run db:push           # Update database schema
npm run db:seed           # Seed demo data
npm run db:studio         # Open Prisma Studio
docker compose up -d      # Start PostgreSQL
```

Health Check: http://localhost:3000/api/health

## Project Structure

```text
Lab_Management_System/
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── uploads/
│   └── package.json
├── frontend/
└── README.md
```

## Important

- Configure SMTP for email verification.
- Change the default JWT secret before deployment.
- Replace demo credentials and registration data before production.
- Use HTTPS and regular database backups.

---

**Laboratory Management System V1**  
University Laboratory Management Solution.