# ──────────────────────────────────────────────────────────────
# SecurBank — Makefile
# Usage:  make <target>
# ──────────────────────────────────────────────────────────────

.PHONY: help up down build logs test clean rds-up rds-down shell-backend shell-db migrate

# Default: show help
help:
	@echo ""
	@echo "  SecurBank — available commands"
	@echo "  ─────────────────────────────────────────"
	@echo "  make up            Start all services (local MySQL)"
	@echo "  make down          Stop and remove containers"
	@echo "  make build         Rebuild all Docker images"
	@echo "  make logs          Tail logs from all containers"
	@echo "  make test          Run backend unit tests"
	@echo "  make clean         Remove containers, volumes, images"
	@echo ""
	@echo "  make rds-up        Start with AWS RDS (requires .env.rds)"
	@echo "  make rds-down      Stop RDS stack"
	@echo ""
	@echo "  make shell-backend  Open shell inside backend container"
	@echo "  make shell-db       Open MySQL CLI inside db container"
	@echo "  make migrate        Re-run init.sql against running db"
	@echo ""

# ── Local (Docker MySQL) ──────────────────────
up:
	@cp -n .env.example .env 2>/dev/null || true
	docker-compose up --build -d
	@echo ""
	@echo "  ✅  SecurBank running at http://localhost"
	@echo "  ──────────────────────────────────────"
	@echo "  Admin:    admin@securbank.com   / Admin@123"
	@echo "  Manager:  manager@securbank.com / Admin@123"
	@echo "  Customer: james@example.com     / Admin@123"
	@echo ""

down:
	docker-compose down

build:
	docker-compose build --no-cache

logs:
	docker-compose logs -f

# ── Tests ─────────────────────────────────────
test:
	cd backend && npm ci --silent && npm test

# ── Cleanup ───────────────────────────────────
clean:
	docker-compose down -v --rmi local
	@echo "Removed containers, volumes, and local images."

# ── AWS RDS ───────────────────────────────────
rds-up:
	@if [ ! -f .env.rds ]; then \
		echo "ERROR: .env.rds not found. Copy .env.rds.example and fill in your RDS values."; \
		exit 1; \
	fi
	docker-compose -f docker-compose.rds.yml --env-file .env.rds up --build -d
	@echo "✅  Started with AWS RDS backend."

rds-down:
	docker-compose -f docker-compose.rds.yml down

# ── Utilities ─────────────────────────────────
shell-backend:
	docker exec -it banking_backend sh

shell-db:
	docker exec -it banking_db mysql -u bankuser -pbankpassword bankingdb

migrate:
	docker exec -i banking_db mysql -u root -prootpassword bankingdb < scripts/init.sql
	@echo "✅  Schema applied."
