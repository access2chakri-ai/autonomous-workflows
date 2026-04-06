# Workflow Platform - Quick Start Script (PowerShell)
# This script sets up and starts the entire platform

$ErrorActionPreference = "Stop"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Workflow Platform - Quick Start" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Check prerequisites
Write-Host "Checking prerequisites..." -ForegroundColor Yellow

try {
    docker --version | Out-Null
    Write-Host "OK Docker found" -ForegroundColor Green
} catch {
    Write-Host "X Error: Docker is not installed" -ForegroundColor Red
    exit 1
}

try {
    docker-compose --version | Out-Null
    Write-Host "OK Docker Compose found" -ForegroundColor Green
} catch {
    Write-Host "X Error: Docker Compose is not installed" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Check if .env exists
if (-not (Test-Path .env)) {
    Write-Host "Creating .env file from template..." -ForegroundColor Yellow
    Copy-Item .env.example .env
    
    # Generate secure keys
    Write-Host "Generating secure keys..." -ForegroundColor Yellow
    
    function Get-RandomHex {
        param([int]$Length)
        $bytes = New-Object byte[] $Length
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        return ($bytes | ForEach-Object { $_.ToString("x2") }) -join ''
    }
    
    function Get-RandomBase64 {
        param([int]$Length)
        $bytes = New-Object byte[] $Length
        [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        return [Convert]::ToBase64String($bytes)
    }
    
    $ENCRYPTION_KEY = Get-RandomHex -Length 32
    $JWT_SECRET = Get-RandomBase64 -Length 32
    $REFRESH_TOKEN_SECRET = Get-RandomBase64 -Length 32
    $DB_PASSWORD = Get-RandomBase64 -Length 16
    $MINIO_SECRET_KEY = Get-RandomBase64 -Length 16
    
    # Update .env file
    $content = Get-Content .env
    $content = $content -replace 'ENCRYPTION_KEY=.*', "ENCRYPTION_KEY=$ENCRYPTION_KEY"
    $content = $content -replace 'JWT_SECRET=.*', "JWT_SECRET=$JWT_SECRET"
    $content = $content -replace 'REFRESH_TOKEN_SECRET=.*', "REFRESH_TOKEN_SECRET=$REFRESH_TOKEN_SECRET"
    $content = $content -replace 'DB_PASSWORD=.*', "DB_PASSWORD=$DB_PASSWORD"
    $content = $content -replace 'MINIO_SECRET_KEY=.*', "MINIO_SECRET_KEY=$MINIO_SECRET_KEY"
    $content | Set-Content .env
    
    Write-Host "OK .env file created with secure keys" -ForegroundColor Green
} else {
    Write-Host "OK .env file exists" -ForegroundColor Green
}

Write-Host ""

# Generate RSA keys if they don't exist
if (-not (Test-Path keys/private.key) -or -not (Test-Path keys/public.key)) {
    Write-Host "Generating RSA keys for JWT..." -ForegroundColor Yellow
    
    if (-not (Test-Path keys)) {
        New-Item -ItemType Directory -Path keys | Out-Null
    }
    
    # Check if openssl is available
    try {
        openssl version | Out-Null
        openssl genrsa -out keys/private.key 2048 2>$null
        openssl rsa -in keys/private.key -pubout -out keys/public.key 2>$null
        Write-Host "OK RSA keys generated" -ForegroundColor Green
    } catch {
        Write-Host "WARNING OpenSSL not found. Please install OpenSSL or generate keys manually:" -ForegroundColor Yellow
        Write-Host "  openssl genrsa -out keys/private.key 2048" -ForegroundColor Gray
        Write-Host "  openssl rsa -in keys/private.key -pubout -out keys/public.key" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Continuing without RSA keys (you'll need to generate them manually)..." -ForegroundColor Yellow
    }
} else {
    Write-Host "OK RSA keys exist" -ForegroundColor Green
}

Write-Host ""

# Create required directories
Write-Host "Creating required directories..." -ForegroundColor Yellow
$directories = @("uploads", "exports", "backups")
foreach ($dir in $directories) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir | Out-Null
    }
}
Write-Host "OK Directories created" -ForegroundColor Green
Write-Host ""

# Build Docker images
Write-Host "Building Docker images (this may take a few minutes)..." -ForegroundColor Yellow
docker-compose build --parallel

if ($LASTEXITCODE -eq 0) {
    Write-Host "OK Docker images built successfully" -ForegroundColor Green
} else {
    Write-Host "X Failed to build Docker images" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Start services
Write-Host "Starting services..." -ForegroundColor Yellow
docker-compose up -d

if ($LASTEXITCODE -eq 0) {
    Write-Host "OK Services started" -ForegroundColor Green
} else {
    Write-Host "X Failed to start services" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Wait for services to be healthy
Write-Host "Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Check PostgreSQL
Write-Host -NoNewline "Checking PostgreSQL... "
try {
    docker-compose exec -T postgres pg_isready -U admin 2>$null | Out-Null
    Write-Host "OK" -ForegroundColor Green
} catch {
    Write-Host "WARNING Not ready yet" -ForegroundColor Yellow
}

# Check Redis
Write-Host -NoNewline "Checking Redis... "
try {
    docker-compose exec -T redis redis-cli ping 2>$null | Out-Null
    Write-Host "OK" -ForegroundColor Green
} catch {
    Write-Host "WARNING Not ready yet" -ForegroundColor Yellow
}

# Check MinIO
Write-Host -NoNewline "Checking MinIO... "
try {
    $response = Invoke-WebRequest -Uri "http://localhost:9000/minio/health/live" -UseBasicParsing -TimeoutSec 5 -ErrorAction SilentlyContinue
    Write-Host "OK" -ForegroundColor Green
} catch {
    Write-Host "WARNING Not ready yet" -ForegroundColor Yellow
}

Write-Host ""

# Run database migrations
Write-Host "Running database migrations..." -ForegroundColor Yellow
Start-Sleep -Seconds 5
docker-compose exec -T api-gateway npx prisma migrate deploy

if ($LASTEXITCODE -eq 0) {
    Write-Host "OK Migrations completed" -ForegroundColor Green
} else {
    Write-Host "WARNING Migrations may have failed (this is normal on first run)" -ForegroundColor Yellow
}

Write-Host ""

# Display status
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Setup Complete!" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Services are running:" -ForegroundColor White
Write-Host ""
Write-Host "  Frontend:      http://localhost" -ForegroundColor Cyan
Write-Host "  API Gateway:   http://localhost:3000" -ForegroundColor Cyan
Write-Host "  MinIO Console: http://localhost:9001" -ForegroundColor Cyan
Write-Host ""
Write-Host "MinIO Credentials:" -ForegroundColor White
Write-Host "  Username: admin" -ForegroundColor Gray
Write-Host "  Password: (check MINIO_SECRET_KEY in .env)" -ForegroundColor Gray
Write-Host ""
Write-Host "Useful commands:" -ForegroundColor White
Write-Host "  View logs:     docker-compose logs -f" -ForegroundColor Gray
Write-Host "  Stop services: docker-compose down" -ForegroundColor Gray
Write-Host "  Restart:       docker-compose restart" -ForegroundColor Gray
Write-Host "  Status:        docker-compose ps" -ForegroundColor Gray
Write-Host ""
Write-Host "Next steps:" -ForegroundColor White
Write-Host "  1. Open http://localhost in your browser" -ForegroundColor Gray
Write-Host "  2. Register a new user account" -ForegroundColor Gray
Write-Host "  3. Create your first workflow" -ForegroundColor Gray
Write-Host ""
Write-Host "For more information, see:" -ForegroundColor White
Write-Host "  - DOCKER_README.md" -ForegroundColor Gray
Write-Host "  - DOCKER_DEPLOYMENT.md" -ForegroundColor Gray
Write-Host "  - GETTING_STARTED.md" -ForegroundColor Gray
Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
