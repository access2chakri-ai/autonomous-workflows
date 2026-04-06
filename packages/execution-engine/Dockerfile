# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy root package files
COPY package*.json ./
COPY turbo.json ./

# Copy shared package
COPY packages/shared ./packages/shared

# Copy execution-engine package
COPY packages/execution-engine ./packages/execution-engine

# Install dependencies
RUN npm install

# Build shared package first
RUN npm run build --workspace=@workflow/shared

# Build execution-engine
RUN npm run build --workspace=@workflow/execution-engine

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Copy built shared package
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/

# Copy built execution-engine
COPY --from=builder /app/packages/execution-engine/dist ./packages/execution-engine/dist
COPY --from=builder /app/packages/execution-engine/package.json ./packages/execution-engine/

# Copy keys directory
COPY keys ./keys

# Copy prisma files
COPY prisma ./prisma
COPY prisma.config.ts ./

# Install production dependencies only
RUN npm install --production --workspace=@workflow/execution-engine --workspace=@workflow/shared

# Generate Prisma Client
RUN npx prisma generate

# Create exports directory
RUN mkdir -p /app/exports

# Expose port (if needed for health checks)
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "console.log('Execution engine running')"

# Start the application
CMD ["node", "packages/execution-engine/dist/index.js"]
