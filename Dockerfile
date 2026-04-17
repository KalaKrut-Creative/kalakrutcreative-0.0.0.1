FROM node:22-slim

WORKDIR /app

# Copy package files first for better caching
COPY package*.json ./
COPY server/package*.json ./server/
COPY functions/package*.json ./functions/
COPY server/prisma/schema.prisma ./server/prisma/

# Install dependencies
RUN npm install --legacy-peer-deps
RUN cd server && npm install --legacy-peer-deps
RUN cd functions && npm install --legacy-peer-deps

# Generate Prisma client
ARG DATABASE_URL
RUN cd server && npx prisma generate

# Copy the rest of the application
COPY . .

# Build the frontend
RUN npm run build

# Set environment to production
ENV NODE_ENV=production

EXPOSE 8080

# Start the server using the compiled frontend
CMD ["npm", "start", "--prefix", "server"]