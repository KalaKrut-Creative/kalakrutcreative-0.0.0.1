#!/bin/bash

set -e

# Run Prisma generation
npx prisma generate --schema=./prisma/schema.prisma

# Start the Node.js server
exec npm start
