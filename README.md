# Workflow Automation Platform

A professional, enterprise-grade workflow automation platform with AI-powered document processing, custom agents, and visual workflow designer - similar to Power Automate and n8n.

## 🚀 Features

### Visual Workflow Designer
- **Drag-and-drop interface** with Figma/n8n-style design
- **Node-based workflow builder** with real-time validation
- **Undo/Redo support** (Ctrl+Z, Ctrl+Y)
- **Node configuration panels** for each workflow step
- **Live execution progress** with real-time updates

### AI-Powered Processing
- **Custom AI Agents** with knowledge base integration
- **Document extraction** from PDF, DOCX, TXT, CSV
- **Claude Sonnet 4.6 & Haiku 4.5** integration
- **ChatGPT-style interface** for agent interaction
- **Context-aware responses** using uploaded documents

### Workflow Nodes
- **File Upload**: Upload documents from local storage or cloud (SharePoint, Google Drive, OneDrive, Dropbox)
- **AI Extraction**: Extract structured data using custom agents or default AI
- **Database Insert**: Store data in PostgreSQL, MySQL, SQL Server, MongoDB, Oracle
- **Excel Export**: Generate formatted Excel files with extracted data

### Execution History & Monitoring
- **Run history sidebar** in workflow editor
- **Detailed execution viewer** showing step-by-step progress
- **Input/output data** for each node
- **Execution logs** in console style
- **Download results** (Excel files, JSON data)
- **Real-time status updates** during execution

### Enterprise Features
- **Multi-workspace support** with role-based access control
- **Authentication** with JWT tokens and refresh tokens
- **Audit logging** for all operations
- **Credential management** with encryption
- **Data residency** support

## 🏗️ Architecture

### Tech Stack
- **Frontend**: React 18, TypeScript, Vite, TailwindCSS, ReactFlow
- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Queue**: BullMQ with Redis
- **Storage**: MinIO (S3-compatible)
- **AI**: Anthropic Claude API

### Project Structure
```
workflow-platform/
├── packages/
│   ├── api-gateway/          # REST API server
│   ├── execution-engine/     # Workflow execution worker
│   ├── frontend/             # React web application
│   └── shared/               # Shared types and utilities
├── prisma/                   # Database schema and migrations
├── docker-compose.yml        # Docker services (PostgreSQL, Redis, MinIO)
├── .env.example             # Environment variables template
└── README.md                # This file
```

## 🚦 Getting Started

### Prerequisites
- Node.js 18+ and npm
- Docker and Docker Compose
- Anthropic API key (for AI features)

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd workflow-platform
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env and add your API keys and configuration
```

Required environment variables:
```env
# Database
DATABASE_URL=postgresql://admin:password@127.0.0.1:5432/workflow_platform

# Redis
REDIS_URL=redis://127.0.0.1:6379

# MinIO (S3-compatible storage)
MINIO_ENDPOINT=127.0.0.1
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin

# AI API Keys
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# JWT Secrets
JWT_SECRET=your_jwt_secret_here
JWT_REFRESH_SECRET=your_jwt_refresh_secret_here

# Encryption
ENCRYPTION_KEY=your_32_character_encryption_key
```

4. **Start Docker services**
```bash
docker-compose up -d
```

5. **Run database migrations**
```bash
npx prisma migrate deploy
npx prisma generate
```

6. **Start the application**

In separate terminals:
```bash
# Terminal 1: API Gateway
cd packages/api-gateway
npm run dev

# Terminal 2: Execution Engine
cd packages/execution-engine
npm run dev

# Terminal 3: Frontend
cd packages/frontend
npm run dev
```

7. **Access the application**
- Frontend: http://localhost:5173
- API: http://localhost:3000
- MinIO Console: http://localhost:9001

### First Time Setup

1. **Create an account** at http://localhost:5173/register
2. **Create a workspace** (automatic on first login)
3. **Create an AI agent** at http://localhost:5173/agents/new
   - Upload knowledge base documents
   - Configure system prompt
   - Select AI model (Claude Sonnet 4.6 recommended)
4. **Create a workflow** at http://localhost:5173/workflows/new
   - Add nodes from the left sidebar
   - Connect nodes by dragging edges
   - Configure each node
   - Save and execute

## 📖 Usage Guide

### Creating a Workflow

1. **Navigate to Workflows** → Click "New Workflow"
2. **Add nodes** from the left sidebar:
   - Drag "File Upload" node to canvas
   - Drag "AI Extraction" node
   - Drag "Excel Export" node
3. **Connect nodes** by dragging from output to input
4. **Configure nodes**:
   - Click on each node to open configuration panel
   - Select data sources, agents, database connections
5. **Save workflow** using the save button
6. **Execute workflow** using the green Execute button

### Viewing Execution Results

**Option 1: From Workflow Editor**
- Click "Run History" button in workflow editor
- View past executions in the sidebar
- Click any execution to see details

**Option 2: From Executions Page**
- Navigate to http://localhost:5173/executions
- See all executions with statistics
- Click "View Details" on any execution

**Execution Viewer Shows:**
- Step-by-step progress with status indicators
- Input/output data for each node
- Execution logs and timing
- Error messages if failed
- Download buttons for Excel files and JSON data

### Creating Custom AI Agents

1. **Navigate to Agents** → Click "New Agent"
2. **Configure agent**:
   - Name and description
   - System prompt (instructions for the AI)
   - Select model (Claude Sonnet 4.6 or Haiku 4.5)
   - Set temperature (0.0-1.0)
3. **Upload knowledge base documents**:
   - PDF, DOCX, TXT files
   - Documents are embedded and used as context
4. **Test agent** in the chat interface
5. **Use in workflows** by selecting the agent in AI Extraction nodes

## 🔒 Security

### Best Practices
- ✅ All API keys stored in environment variables
- ✅ Credentials encrypted in database
- ✅ JWT authentication with refresh tokens
- ✅ Role-based access control
- ✅ Audit logging for all operations
- ✅ Input validation and sanitization
- ✅ CORS and rate limiting enabled

### Before Committing
1. Never commit `.env` file (already in .gitignore)
2. Never commit API keys or secrets
3. Review `exports/` folder - add to .gitignore if needed
4. Check for any uploaded files in `uploads/`

## 🐳 Docker Services

The platform uses Docker Compose for infrastructure:

```yaml
services:
  postgres:    # Database (port 5432)
  redis:       # Queue and cache (port 6379)
  minio:       # Object storage (port 9000, console 9001)
```

**Manage services:**
```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Restart a service
docker-compose restart postgres
```

## 📊 Database Schema

Key models:
- **User**: User accounts with authentication
- **Workspace**: Multi-tenant workspaces
- **Workflow**: Workflow definitions with nodes and edges
- **Execution**: Workflow execution records with results
- **Agent**: Custom AI agents with knowledge base
- **File**: Uploaded files and generated outputs
- **Credential**: Encrypted API keys and connection strings

## 🛠️ Development

### Project Commands

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Run tests (if available)
npm test

# Database commands
npx prisma migrate dev      # Create new migration
npx prisma studio          # Open database GUI
npx prisma generate        # Regenerate Prisma client

# Linting and formatting
npm run lint
npm run format
```

### Adding New Node Types

1. Create node class in `packages/execution-engine/src/nodes/`
2. Implement `INode` interface
3. Register in `packages/execution-engine/src/core/node-registry.ts`
4. Add UI component in `packages/frontend/src/components/workflows/`

## 🚀 Deployment

### Production Build

```bash
# Build all packages
npm run build

# Set NODE_ENV
export NODE_ENV=production

# Run migrations
npx prisma migrate deploy

# Start services
node packages/api-gateway/dist/main.js
node packages/execution-engine/dist/index.js
```

### Environment Variables for Production

Update `.env` with production values:
- Use strong, random secrets for JWT_SECRET and ENCRYPTION_KEY
- Use production database URLs
- Enable HTTPS
- Configure CORS for your domain
- Set up proper logging and monitoring

## 📝 API Documentation

### Authentication
```bash
# Register
POST /api/auth/register
Body: { email, password, name, workspaceName }

# Login
POST /api/auth/login
Body: { email, password }
Response: { accessToken, refreshToken, user }

# Refresh token
POST /api/auth/refresh
Body: { refreshToken }
```

### Workflows
```bash
# List workflows
GET /api/workflows

# Get workflow
GET /api/workflows/:id

# Create workflow
POST /api/workflows
Body: { name, description, nodes, edges }

# Update workflow
PUT /api/workflows/:id

# Delete workflow
DELETE /api/workflows/:id
```

### Executions
```bash
# Start execution
POST /api/executions
Body: { workflowId, input }

# Get execution
GET /api/executions/:id

# List executions
GET /api/executions?workflowId=xxx&limit=10

# Cancel execution
POST /api/executions/:id/cancel
```

### Agents
```bash
# List agents
GET /api/agents

# Create agent
POST /api/agents
Body: { name, description, systemPrompt, model, temperature }

# Upload document
POST /api/agents/:id/documents
Body: FormData with file

# Chat with agent
POST /api/agents/:id/chat
Body: { message, conversationId }
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- Inspired by Power Automate, n8n, and Zapier
- Built with React, Node.js, and PostgreSQL
- AI powered by Anthropic Claude
- UI components from Radix UI and Tailwind CSS

## 📞 Support

For issues and questions:
- Create an issue on GitHub
- Check existing documentation
- Review the code examples

---

**Built with ❤️ for workflow automation**
