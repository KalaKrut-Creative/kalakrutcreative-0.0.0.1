FROM node:22-slim

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl

WORKDIR /app

# Copy server-specific files
COPY server/package*.json ./server/
COPY server/prisma/schema.prisma ./server/prisma/

# Install server dependencies
RUN cd server && npm install --legacy-peer-deps

# Generate Prisma client
RUN cd server && npx prisma generate

# Copy the rest of the server application
COPY server/ ./server/

# Set environment to production
ENV NODE_ENV=production

# Expose the server port
EXPOSE 8081

# Start the server
CMD ["npm", "start", "--prefix", "server"]
