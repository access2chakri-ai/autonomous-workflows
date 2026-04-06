#!/bin/bash

# Workflow Platform - Quick Start Script
# This script sets up and starts the entire platform

set -e

echo "=========================================="
echo "Workflow Platform - Quick Start"
echo "=========================================="
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
echo "Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}Error: Docker Compose is not installed${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker found${NC}"
echo -e "${GREEN}✓ Docker Compose found${NC}"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}Creating .env file from template...${NC}"
    cp .env.example .env
    
    # Generate secure keys
    echo "Generating secure keys..."
    ENCRYPTION_KEY=$(openssl rand -hex 32)
    JWT_SECRET=$(openssl rand -base64 32)
    REFRESH_TOKEN_SECRET=$(openssl rand -base64 32)
    DB_PASSWORD=$(openssl rand -base64 16)
    MINIO_SECRET_KEY=$(openssl rand -base64 16)
    
    # Update .env file
    sed -i.bak "s/ENCRYPTION_KEY=.*/ENCRYPTION_KEY=$ENCRYPTION_KEY/" .env
    sed -i.bak "s/JWT_SECRET=.*/JWT_SECRET=$JWT_SECRET/" .env
    sed -i.bak "s/REFRESH_TOKEN_SECRET=.*/REFRESH_TOKEN_SECRET=$REFRESH_TOKEN_SECRET/" .env
    sed -i.bak "s/DB_PASSWORD=.*/DB_PASSWORD=$DB_PASSWORD/" .env
    sed -i.bak "s/MINIO_SECRET_KEY=.*/MINIO_SECRET_KEY=$MINIO_SECRET_KEY/" .env
    
    rm .env.bak
    
    echo -e "${GREEN}✓ .env file created with secure keys${NC}"
else
    echo -e "${GREEN}✓ .env file exists${NC}"
fi
echo ""

# Generate RSA keys if they don't exist
if [ ! -f keys/private.key ] || [ ! -f keys/public.key ]; then
    echo -e "${YELLOW}Generating RSA keys for JWT...${NC}"
    mkdir -p keys
    openssl genrsa -out keys/private.key 2048 2>/dev/null
    openssl rsa -in keys/private.key -pubout -out keys/public.key 2>/dev/null
    chmod 600 keys/private.key
    chmod 644 keys/public.key
    echo -e "${GREEN}✓ RSA keys generated${NC}"
else
    echo -e "${GREEN}✓ RSA keys exist${NC}"
fi
echo ""

# Create required directories
echo "Creating required directories..."
mkdir -p uploads exports backups
echo -e "${GREEN}✓ Directories created${NC}"
echo ""

# Build Docker images
echo "Building Docker images (this may take a few minutes)..."
docker-compose build --parallel

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Docker images built successfully${NC}"
else
    echo -e "${RED}✗ Failed to build Docker images${NC}"
    exit 1
fi
echo ""

# Start services
echo "Starting services..."
docker-compose up -d

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Services started${NC}"
else
    echo -e "${RED}✗ Failed to start services${NC}"
    exit 1
fi
echo ""

# Wait for services to be healthy
echo "Waiting for services to be ready..."
sleep 10

# Check PostgreSQL
echo -n "Checking PostgreSQL... "
if docker-compose exec -T postgres pg_isready -U admin &> /dev/null; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${YELLOW}⚠ Not ready yet${NC}"
fi

# Check Redis
echo -n "Checking Redis... "
if docker-compose exec -T redis redis-cli ping &> /dev/null; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${YELLOW}⚠ Not ready yet${NC}"
fi

# Check MinIO
echo -n "Checking MinIO... "
if curl -s http://localhost:9000/minio/health/live &> /dev/null; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${YELLOW}⚠ Not ready yet${NC}"
fi

echo ""

# Run database migrations
echo "Running database migrations..."
sleep 5
docker-compose exec -T api-gateway npx prisma migrate deploy

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Migrations completed${NC}"
else
    echo -e "${YELLOW}⚠ Migrations may have failed (this is normal on first run)${NC}"
fi
echo ""

# Display status
echo "=========================================="
echo -e "${GREEN}Setup Complete!${NC}"
echo "=========================================="
echo ""
echo "Services are running:"
echo ""
echo "  Frontend:      http://localhost"
echo "  API Gateway:   http://localhost:3000"
echo "  MinIO Console: http://localhost:9001"
echo ""
echo "MinIO Credentials:"
echo "  Username: admin"
echo "  Password: (check MINIO_SECRET_KEY in .env)"
echo ""
echo "Useful commands:"
echo "  View logs:     docker-compose logs -f"
echo "  Stop services: docker-compose down"
echo "  Restart:       docker-compose restart"
echo "  Status:        docker-compose ps"
echo ""
echo "Next steps:"
echo "  1. Open http://localhost in your browser"
echo "  2. Register a new user account"
echo "  3. Create your first workflow"
echo ""
echo "For more information, see:"
echo "  - DOCKER_README.md"
echo "  - DOCKER_DEPLOYMENT.md"
echo "  - GETTING_STARTED.md"
echo ""
echo "=========================================="
