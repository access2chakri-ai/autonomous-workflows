.PHONY: help build up down restart logs clean dev prod migrate seed backup restore

# Default target
help:
	@echo "Workflow Platform - Docker Commands"
	@echo ""
	@echo "Development:"
	@echo "  make dev          - Start in development mode with hot reload"
	@echo "  make dev-logs     - View development logs"
	@echo ""
	@echo "Production:"
	@echo "  make build        - Build all Docker images"
	@echo "  make up           - Start all services in production mode"
	@echo "  make down         - Stop all services"
	@echo "  make restart      - Restart all services"
	@echo "  make logs         - View logs from all services"
	@echo ""
	@echo "Database:"
	@echo "  make migrate      - Run database migrations"
	@echo "  make seed         - Seed database with sample data"
	@echo "  make db-backup    - Backup database"
	@echo "  make db-restore   - Restore database from backup"
	@echo ""
	@echo "Maintenance:"
	@echo "  make clean        - Stop and remove all containers and volumes"
	@echo "  make clean-build  - Clean and rebuild everything"
	@echo "  make status       - Show status of all services"
	@echo "  make health       - Check health of all services"
	@echo ""

# Development mode
dev:
	@echo "Starting services in development mode..."
	docker-compose -f docker-compose.yml up -d postgres redis minio
	@echo "Waiting for infrastructure services to be ready..."
	@sleep 10
	@echo "Infrastructure ready. Start API and Frontend manually:"
	@echo "  Terminal 1: cd packages/api-gateway && npm run dev"
	@echo "  Terminal 2: cd packages/execution-engine && npm run dev"
	@echo "  Terminal 3: cd packages/frontend && npm run dev"

dev-logs:
	docker-compose logs -f postgres redis minio

# Production mode
build:
	@echo "Building all Docker images..."
	docker-compose build --parallel

up:
	@echo "Starting all services in production mode..."
	docker-compose up -d
	@echo "Services started. Access:"
	@echo "  Frontend: http://localhost"
	@echo "  API: http://localhost:3000"
	@echo "  MinIO Console: http://localhost:9001"

down:
	@echo "Stopping all services..."
	docker-compose down

restart:
	@echo "Restarting all services..."
	docker-compose restart

logs:
	docker-compose logs -f

status:
	docker-compose ps

# Database operations
migrate:
	@echo "Running database migrations..."
	docker-compose exec api-gateway npx prisma migrate deploy

seed:
	@echo "Seeding database..."
	docker-compose exec api-gateway node scripts/seed.js

db-backup:
	@echo "Backing up database..."
	@mkdir -p backups
	docker-compose exec postgres pg_dump -U admin workflow_platform > backups/backup_$$(date +%Y%m%d_%H%M%S).sql
	@echo "Backup saved to backups/"

db-restore:
	@echo "Restoring database from latest backup..."
	@latest=$$(ls -t backups/*.sql | head -1); \
	if [ -z "$$latest" ]; then \
		echo "No backup files found in backups/"; \
		exit 1; \
	fi; \
	echo "Restoring from $$latest"; \
	docker-compose exec -T postgres psql -U admin workflow_platform < $$latest

# Health checks
health:
	@echo "Checking service health..."
	@echo "\nPostgreSQL:"
	@docker-compose exec postgres pg_isready -U admin || echo "PostgreSQL is not ready"
	@echo "\nRedis:"
	@docker-compose exec redis redis-cli ping || echo "Redis is not ready"
	@echo "\nMinIO:"
	@curl -s http://localhost:9000/minio/health/live > /dev/null && echo "MinIO is healthy" || echo "MinIO is not ready"
	@echo "\nAPI Gateway:"
	@curl -s http://localhost:3000/health > /dev/null && echo "API Gateway is healthy" || echo "API Gateway is not ready"
	@echo "\nFrontend:"
	@curl -s http://localhost/health > /dev/null && echo "Frontend is healthy" || echo "Frontend is not ready"

# Cleanup
clean:
	@echo "Stopping and removing all containers and volumes..."
	@read -p "This will delete all data. Are you sure? [y/N] " -n 1 -r; \
	echo; \
	if [[ $$REPLY =~ ^[Yy]$$ ]]; then \
		docker-compose down -v; \
		echo "Cleanup complete."; \
	else \
		echo "Cleanup cancelled."; \
	fi

clean-build: clean
	@echo "Rebuilding everything..."
	docker-compose build --no-cache
	docker-compose up -d

# Individual service commands
api-logs:
	docker-compose logs -f api-gateway

engine-logs:
	docker-compose logs -f execution-engine

frontend-logs:
	docker-compose logs -f frontend

db-logs:
	docker-compose logs -f postgres

redis-logs:
	docker-compose logs -f redis

minio-logs:
	docker-compose logs -f minio

# Shell access
api-shell:
	docker-compose exec api-gateway sh

engine-shell:
	docker-compose exec execution-engine sh

db-shell:
	docker-compose exec postgres psql -U admin -d workflow_platform

redis-shell:
	docker-compose exec redis redis-cli

# Quick commands
quick-start: build up migrate
	@echo "Platform is ready!"
	@echo "Access at: http://localhost"

quick-restart: down up
	@echo "Platform restarted!"
