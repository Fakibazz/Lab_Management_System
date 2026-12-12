# Laboratory Management System V1

This package contains the original HTML, CSS and JavaScript frontend, a Node.js/Express REST API, and a PostgreSQL database schema with demo seed data. The existing frontend design has been preserved. Its API client now uses the real backend instead of browser `localStorage` mock data.

## Technology

- Frontend: existing HTML, CSS and Vanilla JavaScript
- Backend: Node.js 20+ and Express
- Database: PostgreSQL 16
- ORM: Prisma
- Authentication: bcrypt password hashing and JWT sessions
- Email verification: six digit OTP through SMTP; development mode prints OTP in the backend terminal
- Attachments: private server-side file storage for issue images and PDFs

## Quick start on Windows

Requirements:

1. Node.js 20 or newer
2. Docker Desktop (running) or a separately installed PostgreSQL 16 server
3. PowerShell or Windows Terminal

Open PowerShell in the `backend` folder and run:

```powershell
Copy-Item .env.example .env
npm install
docker compose up -d
npx prisma generate
npm run db:push
npm run db:seed
npm start
```

Then open:

```text
http://localhost:3000
```

The Express server serves the existing frontend and the API from the same origin. Do not open `index.html` directly from File Explorer; use the localhost address.

### If you already have PostgreSQL installed

You can skip Docker. Edit `DATABASE_URL` in `backend/.env` to match your local PostgreSQL username, password, database and port, then run the Prisma commands above.

## Demo accounts and registration records

The seed script creates one demo university:

- University: Demo University
- University code: `DEMO`

### Main Admin

- Login university: Demo University (DEMO)
- ID: `ADMIN001`
- Initial password: `Admin@12345`
- The system forces the Main Admin to change this password on the first login.

### Authorized demo registrations

These are **not pre-created login accounts**. They are approved registration records. Each person must register using the ID, create their own password and verify the institutional email with OTP.

| Role | Registration ID | Institutional email used for OTP |
|---|---|---|
| Student | `2023831022` | `2023831022@demo-university.edu` |
| Student | `2023831023` | `2023831023@demo-university.edu` |
| Student | `2023831024` | `2023831024@demo-university.edu` |
| Teacher | `TCH001` | `teacher1@demo-university.edu` |
| Teacher | `TCH002` | `teacher2@demo-university.edu` |
| Lab Assistant | `LAB001` | `lab1@demo-university.edu` |
| Lab Assistant | `LAB002` | `lab2@demo-university.edu` |

The role and email are retrieved from the authorized registration table. The person registering cannot choose a different role or enter a different email.

### OTP in local development

If SMTP is not configured, the backend prints the six digit OTP in the terminal running `npm start`. Copy that code into the registration form. This is only a development fallback. For real deployment, configure SMTP in `backend/.env` so OTP messages are delivered to institutional email accounts.

SMTP variables:

```env
SMTP_HOST=smtp.your-university.edu
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
SMTP_FROM="Lab Management System <no-reply@your-university.edu>"
```

## Main Version 1 workflows

### 1. Registration and access control

- User selects a university and enters their university registration ID.
- The backend checks `authorized_registrations`.
- The backend obtains the role and institutional email from that record.
- The user chooses a password.
- A six digit OTP is sent to the authorized institutional email.
- After OTP verification, the user account is created and the authorization record is marked as used.
- Students, teachers and lab assistants cannot self-assign roles.
- The Main Admin account is created by the seed process, not public registration.

### 2. University Main Admin

- Manage authorized student, teacher and lab assistant registration records.
- Add a record manually or bulk import a CSV.
- Create and activate/deactivate laboratory rooms.
- View university user accounts and deactivate/reactivate non-admin accounts.
- Disable or re-enable an unused registration record.
- Review and approve or reject new computer registrations submitted by lab assistants.
- Approve or decline permanent equipment movement requests.
- View the university dashboard, rooms, inventory, issues and reports.

CSV headers for bulk registration import:

```csv
registrationId,role,institutionalEmail,displayName
2023831025,student,2023831025@demo-university.edu,Demo Student 04
TCH003,teacher,teacher3@demo-university.edu,Demo Teacher 03
LAB003,assistant,lab3@demo-university.edu,Demo Lab Assistant 03
```

### 3. Computer inventory

- Lab assistants submit new equipment records.
- The backend generates a permanent asset ID, for example `DEMO_PC_000031`.
- New submissions remain pending until Main Admin approval.
- Approved assets appear in the official inventory.
- The asset ID does not change when a computer moves to another room.
- Room and workstation are stored separately from the permanent asset ID.
- Asset actions and movement history are recorded.

### 4. Equipment movement

- Teacher or lab assistant submits a movement request.
- Main Admin approves or declines it.
- After approval, the source lab assistant confirms physical dispatch.
- The selected equipment is then marked `In transit`.
- The receiving lab assistant confirms physical arrival.
- Only after arrival confirmation does the backend update the current room and workstation.
- The permanent asset ID remains unchanged. A monitor paired to a moved PC follows that PC to the destination workstation.

### 5. Issue and service tickets

- Students, teachers and lab assistants can submit either a problem/incident or a service request/requirement.
- Lab assistant verifies, accepts or rejects the ticket.
- The assistant records the work and resolution note.
- The reporter can confirm that the problem is fixed or reopen it.
- Ticket history and computer maintenance history are stored.
- Issue attachments support JPG, PNG and PDF files up to 10 MB each, maximum five files per upload.

### 6. Reservations and recommendations

- Teachers can request room reservations.
- Backend checks room availability, usable PC capacity and confirmed booking overlaps.
- Lab assistants or Main Admin can approve or reject reservations.
- Students, teachers and lab assistants can submit hardware upgrade recommendations.
- Lab assistants or Main Admin can endorse or decline recommendations.

## Database structure

The Prisma schema is in `backend/prisma/schema.prisma`. It includes:

- `University`
- `User`
- `AuthorizedRegistration`
- `EmailVerification`
- `Room`
- `AssetSequence`
- `Asset`
- `AssetRegistrationSubmission`
- `AssetChangeRequest`
- `AssetHistory`
- `Issue`
- `IssueLog`
- `Reservation`
- `Movement`
- `Recommendation`
- `RecommendationSupport`
- `AuditLog`
- `FileUpload`

The demo database is created by `npm run db:push` and populated by `npm run db:seed`. PostgreSQL data is persisted in the Docker volume `lms_postgres_data`.

## Important environment settings before deployment

Edit `backend/.env` before exposing this system to a real university:

1. Change `JWT_SECRET` to a long, random secret.
2. Change the PostgreSQL username and password.
3. Set `NODE_ENV=production`.
4. Configure real SMTP credentials.
5. Use HTTPS behind a production reverse proxy.
6. Configure regular PostgreSQL backups.
7. Replace demo authorized registration records with the university's approved data.
8. Restrict access to the Main Admin account and enable MFA at the hosting or identity-provider layer where available.

Do not deploy using the demo admin password or the demo SMTP settings.

## Current V1 boundaries

- The database is designed with a university ID on institutional records, and registration/login include university selection. This V1 seed contains one demo university. A platform-wide Super Admin onboarding portal for creating new universities is a future release.
- The first university's approved ID/email list is entered manually or imported by its Main Admin. Direct integration with a university student information system is not included.
- Hardware specifications are entered by lab assistants; automatic network discovery of PCs is a future feature.
- The frontend's existing layout and page design are retained. A focused Main Admin dashboard has been added for registration and asset approvals.
- Production deployment, real university SMTP credentials, automated backups and independent security testing are still required before live institutional use.

## Useful commands

```powershell
# Start PostgreSQL
docker compose up -d

# Apply the Prisma schema
npx prisma db push

# Re-seed demo data
npm run db:seed

# Open database browser
npm run db:studio

# Start API and frontend
npm start
```

Health check: `http://localhost:3000/api/health`
