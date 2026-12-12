# Laboratory Management System V1

A web-based Laboratory Management System designed to manage university laboratories, computers, equipment, maintenance issues, and room reservations.

## Technologies Used

- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Authentication:** JWT, bcrypt

## Features

- Role-based authentication and registration
- University Main Admin dashboard
- Student, Teacher, and Lab Assistant management
- Laboratory room management
- Computer and equipment inventory
- Equipment movement tracking
- Issue reporting and maintenance management
- Room reservation system
- Hardware upgrade recommendations
- Email OTP verification
- File attachments for issue reports

## Installation & Setup

**Requirements:** Node.js 20+, Docker Desktop, and Git.

1. Clone the repository:

   ```bash
   git clone https://github.com/Fakibazz/Lab_Management_System.git
   ```

2. Navigate to the backend:

   ```bash
   cd Lab_Management_System/backend
   ```

3. Configure environment variables:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Install dependencies:

   ```bash
   npm install
   ```

5. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

6. Initialize the database:

   ```bash
   npx prisma generate
   npm run db:push
   npm run db:seed
   ```

7. Start the application:

   ```bash
   npm start
   ```

8. Open in your browser:

   ```text
   http://localhost:3000
   ```

## Demo Admin Account

| Field | Value |
|---|---|
| University | Demo University |
| University Code | DEMO |
| Admin ID | ADMIN001 |
| Password | Admin@12345 |

*The admin must change the password on first login.*

## Project Structure

```text
Lab_Management_System/
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── frontend/
└── README.md
```

*Actual folder structure may vary.*

## Important

- Configure SMTP for email OTP verification.
- Change the default JWT secret before deployment.
- Replace demo credentials and registration data before production use.
- Use HTTPS and regular database backups in production.

---

**Laboratory Management System V1**  
Developed for university laboratory management.