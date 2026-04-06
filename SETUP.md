# Quick Setup Guide

## Prerequisites Checklist
- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm installed (`npm --version`)
- [ ] Docker installed (`docker --version`)
- [ ] Docker Compose installed (`docker-compose --version`)
- [ ] Anthropic API key (get from https://console.anthropic.com/)

## Step-by-Step Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
# Copy example environment file
cp .env.example .env

# Edit .env and update these required values:
# - ANTHROPIC_API_KEY (required for AI features)
# - JWT_SECRET (generate with: openssl rand -base64 32)
# - JWT_REFRESH_SECRET (generate with: openssl rand -base64 32)
# - ENCRYPTION_KEY (must be exactly 32 characters)
# - DB_PASSWORD (change from default)
```

### 3. Start Docker Services
```bash
# Start PostgreSQL, Redis, and MinIO
docker-compose up -d

# Verify services are running
docker-compose ps
```

Expected output:
```
NAME                    STATUS
workflow-minio          Up
workflow-postgres       Up
workflow-redis          Up
```

### 4. Initialize Database
```bash
# Run migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# (Optional) Seed database with sample data
npx prisma db seed
```

### 5. Start Application Services

Open 3 separate terminals:

**Terminal 1 - API Gateway:**
```bash
cd packages/api-gateway
npm run dev
```
Wait for: `API Gateway started on port 3000`

**Terminal 2 - Execution Engine:**
```bash
cd packages/execution-engine
npm run dev
```
Wait for: `Execution engine started`

**Terminal 3 - Frontend:**
```bash
cd packages/frontend
npm run dev
```
Wait for: `Local: http://localhost:5173/`

### 6. Access the Application

Open your browser and navigate to:
- **Frontend**: http://localhost:5173
- **API Health Check**: http://localhost:3000/health
- **MinIO Console**: http://localhost:9001 (login: minioadmin/minioadmin)

### 7. Create Your First Account

1. Go to http://localhost:5173/register
2. Fill in:
   - Email
   - Password
   - Name
   - Workspace Name
3. Click "Register"
4. You'll be automatically logged in

### 8. Create Your First AI Agent

1. Navigate to "Agents" in the sidebar
2. Click "New Agent"
3. Configure:
   - Name: "Document Extractor"
   - System Prompt: "Extract key information from documents"
   - Model: "claude-sonnet-4-6"
   - Temperature: 0.7
4. Upload knowledge base documents (optional)
5. Click "Create Agent"

### 9. Create Your First Workflow

1. Navigate to "Workflows" in the sidebar
2. Click "New Workflow"
3. Add nodes:
   - Drag "File Upload" from left sidebar
   - Drag "AI Extraction" below it
   - Drag "Excel Export" below that
4. Connect nodes by dragging from output to input
5. Configure each node:
   - Click node → Configure in right panel
   - AI Extraction: Select your agent
6. Save workflow
7. Click "Execute" and upload a test file

### 10. View Results

- Click "Run History" to see past executions
- Click any execution to view details
- Download Excel file with extracted data

## Troubleshooting

### Docker services won't start
```bash
# Check if ports are already in use
netstat -an | grep 5432  # PostgreSQL
netstat -an | grep 6379  # Redis
netstat -an | grep 9000  # MinIO

# Stop conflicting services or change ports in docker-compose.yml
```

### Database connection fails
```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# View PostgreSQL logs
docker-compose logs postgres

# Restart PostgreSQL
docker-compose restart postgres
```

### API Gateway won't start
```bash
# Check if .env file exists
ls -la .env

# Verify DATABASE_URL format
# Should be: postgresql://user:password@127.0.0.1:5432/dbname

# Regenerate Prisma client
npx prisma generate
```

### Frontend shows blank page
```bash
# Check browser console (F12) for errors
# Clear browser cache
# Restart frontend dev server
```

### Execution fails with "Anthropic API error"
```bash
# Verify ANTHROPIC_API_KEY in .env
# Check API key is valid at https://console.anthropic.com/
# Restart execution engine after updating .env
```

## Verification Checklist

After setup, verify everything works:

- [ ] Can access frontend at http://localhost:5173
- [ ] Can register a new account
- [ ] Can create an AI agent
- [ ] Can create a workflow
- [ ] Can execute a workflow
- [ ] Can view execution results
- [ ] Can download Excel file
- [ ] Can see run history

## Next Steps

- Read the main [README.md](README.md) for detailed documentation
- Explore the API at http://localhost:3000/health
- Check out example workflows
- Customize AI agent prompts
- Configure database connections for workflows

## Getting Help

If you encounter issues:
1. Check the troubleshooting section above
2. Review Docker logs: `docker-compose logs`
3. Check application logs in terminal windows
4. Verify all environment variables are set correctly
5. Ensure all prerequisites are installed

## Clean Restart

If you need to start fresh:
```bash
# Stop all services
docker-compose down

# Remove volumes (WARNING: deletes all data)
docker-compose down -v

# Remove node_modules
rm -rf node_modules packages/*/node_modules

# Reinstall
npm install

# Start from step 3 above
```
