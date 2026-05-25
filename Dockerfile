# Base image
FROM node:22-slim

# Set working directory
WORKDIR /app

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl

# Copy root package files and install dependencies
COPY package*.json ./
RUN npm install --legacy-peer-deps

# Copy the entire server directory
COPY server/ ./server/

# Set server directory as working directory from now on
WORKDIR /app/server

# Install server dependencies
RUN npm install --legacy-peer-deps

# Set environment to production
ENV NODE_ENV=production

# Expose the port
EXPOSE 8080

# Generate client and then start the server dynamically
CMD npx prisma generate --schema=./prisma/schema.prisma && npm start
