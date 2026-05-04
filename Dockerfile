# Use an official Node.js runtime as a parent image
FROM node:20-slim

# Set the working directory in the container
WORKDIR /app

# Copy package.json and package-lock.json to the working directory
COPY package*.json ./

# Install any needed packages
RUN npm install

# Bundle app source
COPY . .

# The service in the container listens on port 8082.
EXPOSE 8082

# Run the application
CMD ["npm", "run", "dev:server"]
