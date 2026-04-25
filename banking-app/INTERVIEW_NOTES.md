# SecurBank — Interview Talking Points

This document helps you explain design decisions confidently in interviews.

---

## "Walk me through the architecture"

> "It's a classic **three-tier architecture** containerised with Docker Compose.  
> The **presentation tier** is React 18 — a SPA served by Nginx in production.  
> The **application tier** is Express.js — a RESTful API with JWT auth, business logic, and an audit trail.  
> The **data tier** is MySQL 8 — it supports both a local Docker container for development and AWS RDS for production, with a single config switch (`DB_SSL=true`).  
> Nginx acts as a reverse proxy in front of both tiers so the client hits one origin."

---

## "Why Express over a framework like NestJS?"

> "For this project size Express is more transparent — which is better for demonstrating architecture understanding. Every middleware, router, and error handler is explicit. NestJS adds conventions that are great for teams but obscure the wiring when you're explaining it to an interviewer."

---

## "How does the database connection work with both MySQL and RDS?"

> "The `config/database.js` file reads `DB_HOST`, `DB_USER`, and `DB_PASSWORD` from environment variables. When `DB_SSL=true` is set — which I only do in the RDS compose file — it adds `ssl: { rejectUnauthorized: true }` to the mysql2 pool config. So the code path is identical; only the transport layer changes. This is the twelve-factor app pattern: config in the environment, code is the same."

---

## "How do you prevent race conditions on balance transfers?"

> "The transfer endpoint opens a **MySQL transaction**, then issues `SELECT ... FOR UPDATE` on both accounts before modifying them. `FOR UPDATE` acquires a row-level exclusive lock — so if two concurrent transfers hit the same account, one blocks until the first commits. If anything throws mid-transfer, the `catch` block calls `ROLLBACK`, so the database is never left in a partial state. This is standard ACID behaviour."

---

## "How is authentication handled?"

> "I use a **dual-token JWT strategy**. Login returns a short-lived access token (1 hour) and a long-lived refresh token (7 days). The Axios client intercepts 401 responses, queues concurrent requests, silently calls `/auth/refresh`, updates storage, and replays the failed request. Users never see a login redirect unless their refresh token also expires. Passwords are hashed with bcrypt at cost factor 10."

---

## "What security measures did you implement?"

> "Several layers:  
> 1. **Helmet** sets secure HTTP headers (X-Frame-Options, HSTS etc.)  
> 2. **express-rate-limit** — 20 requests/15min on auth routes to throttle brute force  
> 3. **RBAC** — the `authorize()` middleware checks role on every protected route  
> 4. **Audit log table** — every login, transfer, and status change writes a row with user ID and IP  
> 5. **Non-root Docker user** — the container runs as `nodeapp` (UID 1001), not root  
> 6. **`FOR UPDATE` locks** prevent double-spend in concurrent transfers"

---

## "How would you scale this?"

> "Several axes:  
> **Horizontal**: Put the backend behind an ALB (Application Load Balancer), run multiple ECS tasks. JWT is stateless so no sticky sessions needed.  
> **Database**: RDS Read Replicas for read-heavy queries (transaction history). Connection pooling is already configured via mysql2's pool.  
> **Caching**: Add ElastiCache Redis in front of dashboard queries — they're expensive aggregations that don't need to be real-time.  
> **Async**: Move loan approval emails/notifications to an SQS queue + Lambda, so the API response is instant."

---

## "How are the Docker images structured?"

> "The backend uses a **two-stage build**: a `deps` stage installs only production dependencies with `npm ci --omit=dev`, then the final `production` stage copies those and the source. This keeps the image lean — no devDependencies, no npm cache.  
> The frontend uses **three stages**: development (for hot-reload), build (runs `react-scripts build`), and production (copies the built static files into an Nginx Alpine image). The final frontend image is ~25 MB."

---

## "Explain the folder structure"

```
backend/src/
├── config/      → DB connection pool (single source of truth)
├── controllers/ → Handle req/res, call no DB directly (go through model queries)
├── middleware/  → Cross-cutting concerns: auth, error handler
├── routes/      → URL → controller mapping only (no logic here)
└── utils/       → Logger, audit log helper
```

> "I followed **separation of concerns** strictly. Routes only map URLs to controllers. Controllers handle HTTP concerns. Business logic (EMI calculation, balance checks) lives in controllers but would move to a `services/` layer in a larger app. DB queries are inline for clarity but would use a repository pattern at scale."

---

## "What would you do differently at production scale?"

- Move business logic to a `services/` layer between controllers and DB
- Add input validation with `express-validator` on all routes
- Use database migrations tool (Flyway or Liquibase) instead of raw `init.sql`
- Add OpenAPI/Swagger spec generation (`swagger-jsdoc`)
- Add integration tests with a real test database (not just unit mocks)
- Implement refresh token rotation + revocation list (Redis)
- Add structured request IDs for distributed tracing
