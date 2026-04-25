# SecurBank — Full-Stack Banking Application

> **React 18 · Express.js · MySQL 8 · Docker · AWS RDS**  
> A production-grade three-tier banking application built for portfolio & interview demonstration.

---

## Architecture

```
┌────────────┐     HTTP/WS      ┌────────────┐     REST API     ┌──────────────┐
│  React 18  │ ◄─────────────► │   Nginx    │ ◄─────────────► │  Express.js  │
│  Frontend  │                  │ Rev. Proxy │                  │   Backend    │
│  (Port 80) │                  └────────────┘                  │  (Port 5000) │
└────────────┘                                                   └──────┬───────┘
                                                                        │ mysql2
                                                          ┌─────────────┴──────────────┐
                                                          │                            │
                                                   ┌──────┴──────┐           ┌─────────┴─────┐
                                                   │ MySQL 8     │           │  AWS RDS      │
                                                   │ (Docker)    │           │  MySQL 8      │
                                                   └─────────────┘           └───────────────┘
```

## Features

| Feature                 | Customer | Manager | Admin |
|-------------------------|----------|---------|-------|
| Dashboard overview      | ✓        | ✓       | ✓     |
| View own accounts       | ✓        | ✓       | ✓     |
| Manage all accounts     |          | ✓       | ✓     |
| Transfer / Withdraw     | ✓        | ✓       | ✓     |
| Deposit funds           |          | ✓       | ✓     |
| Apply for loans         | ✓        | ✓       | ✓     |
| Approve / reject loans  |          | ✓       | ✓     |
| User management         |          | ✓       | ✓     |
| Activate / deactivate users |      |         | ✓     |
| Transaction history     | ✓        | ✓       | ✓     |
| Monthly analytics chart |          | ✓       | ✓     |

## Tech Stack

**Frontend**: React 18, React Router 6, TanStack Query, Recharts, Axios  
**Backend**: Node.js 20, Express 4, JWT auth, Helmet, Winston, bcryptjs  
**Database**: MySQL 8 (local Docker) / AWS RDS MySQL 8 (production)  
**Infrastructure**: Docker, Docker Compose, Nginx reverse proxy  
**CI/CD**: GitHub Actions

---

## Quick Start — Local Docker

```bash
# 1. Clone
git clone https://github.com/YOUR_USERNAME/securbank.git
cd securbank

# 2. Set environment variables
cp .env.example .env
# Edit .env if needed (defaults work out of the box)

# 3. Start all services
docker-compose up --build

# 4. Open browser
open http://localhost
```

Services started:
| Service   | URL                       |
|-----------|---------------------------|
| App (via Nginx) | http://localhost    |
| Frontend direct | http://localhost:3000 |
| Backend API     | http://localhost:5000/api |
| MySQL           | localhost:3306            |

**Demo accounts** (password: `Admin@123`):

| Role     | Email                      |
|----------|----------------------------|
| Admin    | admin@securbank.com        |
| Manager  | manager@securbank.com      |
| Customer | james@example.com          |

---

## AWS RDS Setup

### 1. Create RDS Instance (AWS Console)
- Engine: MySQL 8.0
- Instance class: db.t3.micro (free tier)
- Storage: 20 GB SSD
- Public access: **No** (use same VPC as EC2/ECS)
- Initial DB name: `bankingdb`
- Enable automated backups

### 2. Configure Security Group
Allow inbound on port **3306** from your backend's security group only.

### 3. Run the schema
```bash
mysql -h YOUR_RDS_ENDPOINT -u admin -p bankingdb < scripts/init.sql
```

### 4. Start with RDS
```bash
cp .env.rds.example .env.rds
# Fill in RDS_ENDPOINT, RDS_USER, RDS_PASSWORD, etc.

docker-compose -f docker-compose.rds.yml --env-file .env.rds up --build
```

---

## Project Structure

```
securbank/
├── docker-compose.yml          # Local (MySQL in Docker)
├── docker-compose.rds.yml      # Production (AWS RDS)
├── .env.example
├── .env.rds.example
├── scripts/
│   └── init.sql                # Schema + seed data
├── nginx/
│   ├── nginx.dev.conf
│   └── nginx.prod.conf
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── server.js
│       ├── app.js
│       ├── config/database.js  # Supports local + RDS (SSL)
│       ├── controllers/        # auth, account, transaction, loan, user, dashboard
│       ├── middleware/         # auth (JWT), errorHandler
│       ├── routes/             # per-resource Express routers
│       └── utils/              # logger (Winston), audit log
└── frontend/
    ├── Dockerfile              # Multi-stage: dev → build → nginx
    ├── package.json
    └── src/
        ├── App.jsx
        ├── context/AuthContext.jsx
        ├── utils/api.js        # Axios + auto token refresh
        ├── utils/format.js
        ├── components/         # Layout, Modal
        └── pages/              # Login, Register, Dashboard, Accounts,
                                # Transactions, Loans, Users, Profile
```

---

## API Reference

| Method | Endpoint                         | Auth         | Description              |
|--------|----------------------------------|--------------|--------------------------|
| POST   | /api/auth/register               | Public       | Create account           |
| POST   | /api/auth/login                  | Public       | Get JWT tokens           |
| POST   | /api/auth/refresh                | Public       | Refresh access token     |
| GET    | /api/dashboard                   | Any role     | Role-aware dashboard     |
| GET    | /api/accounts                    | Any role     | List accounts            |
| POST   | /api/accounts                    | Manager+     | Create account           |
| PATCH  | /api/accounts/:id/status         | Manager+     | Freeze / unfreeze        |
| GET    | /api/transactions                | Any role     | Paginated list           |
| POST   | /api/transactions/deposit        | Manager+     | Deposit funds            |
| POST   | /api/transactions/withdraw       | Any role     | Withdraw funds           |
| POST   | /api/transactions/transfer       | Any role     | Transfer between accounts|
| GET    | /api/loans                       | Any role     | List loans               |
| POST   | /api/loans                       | Any role     | Apply for loan           |
| PATCH  | /api/loans/:id/status            | Manager+     | Approve / reject         |
| GET    | /api/users                       | Manager+     | All users                |
| PUT    | /api/users/profile               | Any role     | Update own profile       |
| PATCH  | /api/users/:id/status            | Admin only   | Activate / deactivate    |

---

## Security Highlights
- **JWT** access (1h) + refresh tokens (7d) with auto-rotation
- **Bcrypt** password hashing (cost 10)
- **Helmet** HTTP security headers
- **Rate limiting** — 20 auth requests / 300 API requests per 15 min
- **SQL transactions with `FOR UPDATE`** row locks to prevent race conditions on balance updates
- **Audit log** table records every sensitive action with user ID + IP
- **SSL/TLS** for AWS RDS connections (`rejectUnauthorized: true`)
- **Non-root Docker user** in all containers

---

## License
MIT
