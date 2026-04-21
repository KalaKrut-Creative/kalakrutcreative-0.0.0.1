FROM node:22-slim

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./
COPY server/package*.json ./server/
COPY server/prisma/schema.prisma ./server/prisma/

# Install dependencies
RUN npm install --legacy-peer-deps
RUN cd server && npm install --legacy-peer-deps

# Generate Prisma client
RUN cd server && npx prisma generate

# Copy the rest of the application
COPY . .

# Build frontend assets for environments where server also serves the client.
RUN npm run build

# Set environment to production
ENV NODE_ENV=production

EXPOSE 8080

# Apply migrations and start the server
CMD ["npm", "start", "--prefix", "server"]
