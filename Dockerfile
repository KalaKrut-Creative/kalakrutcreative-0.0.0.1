# Base image
FROM node:22-slim

# Set working directory
WORKDIR /app/server

# Install OpenSSL for Prisma
RUN apt-get update && apt-get install -y openssl

# Copy all server files and package manifests first
# This ensures the postinstall script can find the prisma schema
COPY server/package*.json ./
COPY server/ ./ 
COPY run.sh ./

# Now run npm install, which will trigger the postinstall script
RUN npm install --legacy-peer-deps

# Make the run script executable
RUN chmod +x run.sh

# Set environment to production
ENV NODE_ENV=production

# Expose the port
EXPOSE 8080

# Run container startup script
CMD ["./run.sh"]
