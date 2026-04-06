# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy root package files
COPY package*.json ./
COPY turbo.json ./

# Copy shared package
COPY packages/shared ./packages/shared

# Copy api-gateway package
COPY packages/api-gateway ./packages/api-gateway

# Install dependencies
RUN npm install

# Build shared package first
RUN npm run build --workspace=@workflow/shared

# Build api-gateway
RUN npm run build --workspace=@workflow/api-gateway

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Copy built shared package
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/

# Copy built api-gateway
COPY --from=builder /app/packages/api-gateway/dist ./packages/api-gateway/dist
COPY --from=builder /app/packages/api-gateway/package.json ./packages/api-gateway/

# Copy keys directory
COPY keys ./keys

# Copy prisma files
COPY prisma ./prisma
COPY prisma.config.ts ./

# Install production dependencies only
RUN npm install --production --workspace=@workflow/api-gateway --workspace=@workflow/shared

# Generate Prisma Client
RUN npx prisma generate

# Create uploads directory
RUN mkdir -p /app/uploads

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Start the application
CMD ["node", "packages/api-gateway/dist/main.js"]
