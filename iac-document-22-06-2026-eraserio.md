# 



# Technical Design Document: KalaKrut Creative Platform Migration
---

## Document Metadata
| Field | Value |
| ----- | ----- |
| **Project Name** | KalaKrut Creative - Cloud-Native Migration |
| **Document Version** | 1.0 |
| **Last Updated** | 2024 |
| **Status** | Draft |
---

## 1. Overview
### 1.1 Executive Summary
This document outlines the technical design for migrating KalaKrut Creative from its legacy environment to a modern, cost-effective, serverless architecture. The solution enables mobile-first development workflows using browser-based cloud IDEs while leveraging Google Cloud Run for production hosting with a strict pay-as-you-go model.

### 1.2 Background
The current legacy environment presents challenges in:

- Development flexibility (requires desktop-bound tooling)
- Cost efficiency (always-on infrastructure)
- Deployment automation (manual processes)
The proposed architecture addresses these concerns through containerization, Infrastructure as Code, and GitOps automation.

### 1.3 Scope
**In Scope:**

- Docker-based local development environment
- Google Cloud Run serverless deployment
- OpenTofu infrastructure provisioning
- GitHub Actions + Digger GitOps pipeline
- PostgreSQL database integration (Neon/Supabase)
**Out of Scope:**

- Kubernetes orchestration
- Virtual machine compute (GCE)
- Dedicated caching layers
- Enterprise load balancers
---

## 2. Goals and Non-Goals
### 2.1 Goals
| Priority | Goal | Success Metric |
| ----- | ----- | ----- |
| P0 | Enable mobile browser-based development | Full stack runnable from Codeanywhere/Codespaces |
| P0 | Achieve near-zero idle costs | Scale-to-zero configuration verified |
| P0 | Automate infrastructure deployment | PR-based GitOps workflow functional |
| P1 | Maintain strict credential isolation | No hardcoded secrets in codebase |
| P1 | Platform-agnostic tooling | 100% open-source IaC tools |
### 2.2 Non-Goals
- Multi-region deployment (single region: asia-south1)
- High-availability clustering
- Custom domain/SSL configuration (deferred to Phase 2)
- Database provisioning via IaC (using managed Neon/Supabase)
---

## 3. Architecture
### 3.1 System Architecture Diagram
```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DEVELOPMENT ENVIRONMENT                            │
│                     (Codeanywhere / GitHub Codespaces)                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────────────┐  │
│  │    Frontend     │    │     Backend     │    │   External Database     │  │
│  │   (React/Node)  │───▶│  (Node/Prisma)  │───▶│   (Neon/Supabase)       │  │
│  │   Port: 3000    │    │   Port: 9000    │    │   PostgreSQL            │  │
│  └─────────────────┘    └─────────────────┘    └─────────────────────────┘  │
│           │                      │                                           │
│           └──────────────────────┘                                           │
│                    Docker Compose                                            │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                          PRODUCTION ENVIRONMENT                              │
│                          (Google Cloud Platform)                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        Google Cloud Run                              │    │
│  │                       (asia-south1 region)                           │    │
│  │  ┌─────────────────┐    ┌─────────────────┐                          │    │
│  │  │    Frontend     │    │     Backend     │                          │    │
│  │  │    Service      │───▶│    Service      │──────┐                   │    │
│  │  │  (Scale 0-5)    │    │  (Scale 0-5)    │      │                   │    │
│  │  └─────────────────┘    └─────────────────┘      │                   │    │
│  └──────────────────────────────────────────────────│───────────────────┘    │
│                                                      │                        │
│                                                      ▼                        │
│                                          ┌─────────────────────────┐         │
│                                          │   Managed PostgreSQL    │         │
│                                          │   (Neon/Supabase)       │         │
│                                          └─────────────────────────┘         │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                            CI/CD PIPELINE                                    │
│                    (GitHub Actions + Digger + OpenTofu)                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌───────────┐  │
│  │   GitHub     │───▶│   Digger     │───▶│  OpenTofu    │───▶│   GCP     │  │
│  │   PR/Push    │    │   Runner     │    │  Plan/Apply  │    │  Deploy   │  │
│  └──────────────┘    └──────────────┘    └──────────────┘    └───────────┘  │
│         │                                        │                           │
│         └────────────────────────────────────────┘                           │
│                    PR Comment Feedback                                       │
└─────────────────────────────────────────────────────────────────────────────┘
```
### 3.2 Directory Structure
```
kalaakrut-creative/
├── .github/
│   └── workflows/
│       └── digger.yml              # GitOps automation pipeline
├── infra/
│   ├── main.tf                     # Primary OpenTofu configuration
│   ├── variables.tf                # Input variable definitions
│   ├── outputs.tf                  # Output value definitions
│   ├── providers.tf                # Provider configuration
│   └── digger.yml                  # Digger project configuration
├── frontend/
│   ├── Dockerfile                  # Frontend container definition
│   ├── package.json
│   └── src/
├── backend/
│   ├── Dockerfile                  # Backend container definition
│   ├── package.json
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
├── docker-compose.yml              # Local development orchestration
├── .env.example                    # Environment variable template
└── README.md
```
---

## 4. Data Model
### 4.1 Environment Variable Schema
| Variable | Context | Description | Required |
| ----- | ----- | ----- | ----- |
| `DATABASE_URL`  | Dev/Prod | PostgreSQL connection string | Yes |
| `NODE_ENV`  | Dev/Prod | Runtime environment identifier | Yes |
| `PORT`  | Backend | Server listening port | Yes |
| `REACT_APP_API_URL`  | Frontend | Backend API endpoint | Yes |
| `GCP_PROJECT_ID`  | IaC | Google Cloud project identifier | Yes |
| `GCP_REGION`  | IaC | Deployment region | Yes |
### 4.2 Secret Management Strategy
```
┌─────────────────────────────────────────────────────────────┐
│                    SECRET FLOW                               │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Development:                                                │
│  ┌─────────────┐                                             │
│  │  .env file  │──▶ Docker Compose ──▶ Container ENV        │
│  │  (gitignore)│                                             │
│  └─────────────┘                                             │
│                                                              │
│  Production:                                                 │
│  ┌─────────────┐                                             │
│  │  GitHub     │──▶ Digger/Actions ──▶ OpenTofu Variables   │
│  │  Secrets    │                              │              │
│  └─────────────┘                              ▼              │
│                                        Cloud Run Secrets     │
└─────────────────────────────────────────────────────────────┘
```
---

## 5. Configuration Files
### 5.1 Local Development Configuration
#### `docker-compose.yml` 
```yaml
# =============================================================================
# KalaKrut Creative - Local Development Environment
# =============================================================================
# Usage: docker-compose up --build
# Prerequisites: .env file with DATABASE_URL
# =============================================================================

version: "3.9"

services:
  # ---------------------------------------------------------------------------
  # Backend Service - Node.js/Prisma API Server
  # ---------------------------------------------------------------------------
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
      target: development
    container_name: kalaakrut-backend
    restart: unless-stopped
    ports:
      - "9000:9000"
    environment:
      - NODE_ENV=development
      - PORT=9000
      - DATABASE_URL=${DATABASE_URL}
    env_file:
      - .env
    volumes:
      # Mount source code for hot-reload
      - ./backend/src:/app/src:ro
      - ./backend/prisma:/app/prisma:ro
      # Persist node_modules in named volume
      - backend_node_modules:/app/node_modules
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:9000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    networks:
      - kalaakrut-network

  # ---------------------------------------------------------------------------
  # Database Migration Runner - Executes Prisma Migrations
  # ---------------------------------------------------------------------------
  db-migrate:
    build:
      context: ./backend
      dockerfile: Dockerfile
      target: development
    container_name: kalaakrut-db-migrate
    environment:
      - DATABASE_URL=${DATABASE_URL}
    env_file:
      - .env
    command: >
      sh -c "
        echo 'Waiting for database connection...' &&
        npx prisma migrate deploy &&
        npx prisma generate &&
        echo 'Migrations completed successfully!'
      "
    depends_on:
      backend:
        condition: service_started
    networks:
      - kalaakrut-network

  # ---------------------------------------------------------------------------
  # Frontend Service - React Development Server
  # ---------------------------------------------------------------------------
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      target: development
    container_name: kalaakrut-frontend
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - REACT_APP_API_URL=http://localhost:9000
      - WATCHPACK_POLLING=true
      - CHOKIDAR_USEPOLLING=true
    volumes:
      # Mount source code for hot-reload
      - ./frontend/src:/app/src:ro
      - ./frontend/public:/app/public:ro
      # Persist node_modules in named volume
      - frontend_node_modules:/app/node_modules
    depends_on:
      backend:
        condition: service_healthy
      db-migrate:
        condition: service_completed_successfully
    networks:
      - kalaakrut-network

# =============================================================================
# Named Volumes - Persist dependencies across container rebuilds
# =============================================================================
volumes:
  backend_node_modules:
    driver: local
  frontend_node_modules:
    driver: local

# =============================================================================
# Networks - Isolated bridge network for service communication
# =============================================================================
networks:
  kalaakrut-network:
    driver: bridge
    name: kalaakrut-network
```
#### `.env.example` 
```bash
# =============================================================================
# KalaKrut Creative - Environment Variables Template
# =============================================================================
# Instructions:
# 1. Copy this file to .env: cp .env.example .env
# 2. Fill in your actual values
# 3. Never commit .env to version control
# =============================================================================

# -----------------------------------------------------------------------------
# Database Configuration (Neon/Supabase PostgreSQL)
# -----------------------------------------------------------------------------
# Format: postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require
DATABASE_URL=postgresql://username:password@host.neon.tech:5432/kalaakrut?sslmode=require

# -----------------------------------------------------------------------------
# Application Configuration
# -----------------------------------------------------------------------------
NODE_ENV=development

# -----------------------------------------------------------------------------
# Google Cloud Platform (for production deployment)
# -----------------------------------------------------------------------------
GCP_PROJECT_ID=your-gcp-project-id
GCP_REGION=asia-south1
```
#### `backend/Dockerfile` 
```dockerfile
# =============================================================================
# KalaKrut Creative - Backend Dockerfile
# =============================================================================
# Multi-stage build for development and production environments
# =============================================================================

# -----------------------------------------------------------------------------
# Base Stage - Common dependencies
# -----------------------------------------------------------------------------
FROM node:20-alpine AS base

WORKDIR /app

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl

# Copy package files
COPY package*.json ./
COPY prisma ./prisma/

# -----------------------------------------------------------------------------
# Development Stage - Hot-reload enabled
# -----------------------------------------------------------------------------
FROM base AS development

# Install all dependencies (including devDependencies)
RUN npm ci

# Generate Prisma client
RUN npx prisma generate

# Copy source code
COPY . .

# Expose port
EXPOSE 9000

# Start development server with hot-reload
CMD ["npm", "run", "dev"]

# -----------------------------------------------------------------------------
# Production Build Stage - Optimized build
# -----------------------------------------------------------------------------
FROM base AS builder

# Install all dependencies for build
RUN npm ci

# Generate Prisma client
RUN npx prisma generate

# Copy source code
COPY . .

# Build application (if using TypeScript)
RUN npm run build --if-present

# Prune dev dependencies
RUN npm prune --production

# -----------------------------------------------------------------------------
# Production Stage - Minimal runtime image
# -----------------------------------------------------------------------------
FROM node:20-alpine AS production

WORKDIR /app

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy built application from builder
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/src ./src

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 9000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:9000/health || exit 1

# Start production server
CMD ["npm", "start"]
```
#### `frontend/Dockerfile` 
```dockerfile
# =============================================================================
# KalaKrut Creative - Frontend Dockerfile
# =============================================================================
# Multi-stage build for development and production environments
# =============================================================================

# -----------------------------------------------------------------------------
# Base Stage - Common dependencies
# -----------------------------------------------------------------------------
FROM node:20-alpine AS base

WORKDIR /app

# Copy package files
COPY package*.json ./

# -----------------------------------------------------------------------------
# Development Stage - Hot-reload enabled
# -----------------------------------------------------------------------------
FROM base AS development

# Install all dependencies
RUN npm ci

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Start development server
CMD ["npm", "start"]

# -----------------------------------------------------------------------------
# Production Build Stage - Static asset generation
# -----------------------------------------------------------------------------
FROM base AS builder

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build static assets
RUN npm run build

# -----------------------------------------------------------------------------
# Production Stage - Nginx static server
# -----------------------------------------------------------------------------
FROM nginx:alpine AS production

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Copy built static assets
COPY --from=builder /app/build /usr/share/nginx/html

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
```
---

### 5.2 Infrastructure as Code (OpenTofu)
#### `infra/digger.yml` 
```yaml
# =============================================================================
# KalaKrut Creative - Digger Project Configuration
# =============================================================================
# Defines which Terraform/OpenTofu projects Digger manages
# Docs: https://docs.digger.dev/reference/digger.yml
# =============================================================================

projects:
  - name: kalaakrut-production
    # -------------------------------------------------------------------------
    # Directory containing OpenTofu configuration files
    # -------------------------------------------------------------------------
    dir: infra

    # -------------------------------------------------------------------------
    # Workflow to use (defined in .github/workflows/digger.yml)
    # -------------------------------------------------------------------------
    workflow: default

    # -------------------------------------------------------------------------
    # Workspace - maps to OpenTofu workspace
    # -------------------------------------------------------------------------
    workspace: default

    # -------------------------------------------------------------------------
    # Trigger configuration
    # -------------------------------------------------------------------------
    include_patterns:
      - "infra/**"
    exclude_patterns:
      - "infra/digger.yml"

    # -------------------------------------------------------------------------
    # Auto-merge approved plans on push to main
    # -------------------------------------------------------------------------
    auto_merge: false

workflows:
  default:
    env_vars:
      # Pass GCP credentials from GitHub Secrets
      - name: GOOGLE_CREDENTIALS
        value_from: GOOGLE_CREDENTIALS
    plan:
      steps:
        - init:
            extra_args:
              - "-upgrade"
        - plan:
            extra_args:
              - "-var=project_id=$GCP_PROJECT_ID"
              - "-var=backend_container_image=$BACKEND_IMAGE"
              - "-var=frontend_container_image=$FRONTEND_IMAGE"
    apply:
      steps:
        - init:
            extra_args:
              - "-upgrade"
        - apply:
            extra_args:
              - "-var=project_id=$GCP_PROJECT_ID"
              - "-var=backend_container_image=$BACKEND_IMAGE"
              - "-var=frontend_container_image=$FRONTEND_IMAGE"
```
#### `infra/outputs.tf` 
```hcl
# =============================================================================
# KalaKrut Creative - OpenTofu Output Definitions
# =============================================================================
# Exported values after infrastructure provisioning
# =============================================================================

# -----------------------------------------------------------------------------
# Backend Service Outputs
# -----------------------------------------------------------------------------
output "backend_service_url" {
  description = "The public HTTPS URL of the backend Cloud Run service"
  value       = google_cloud_run_v2_service.backend.uri
}

output "backend_service_name" {
  description = "The name of the deployed backend Cloud Run service"
  value       = google_cloud_run_v2_service.backend.name
}

output "backend_latest_revision" {
  description = "The latest revision name of the backend service"
  value       = google_cloud_run_v2_service.backend.latest_created_revision
}

# -----------------------------------------------------------------------------
# Frontend Service Outputs
# -----------------------------------------------------------------------------
output "frontend_service_url" {
  description = "The public HTTPS URL of the frontend Cloud Run service"
  value       = google_cloud_run_v2_service.frontend.uri
}

output "frontend_service_name" {
  description = "The name of the deployed frontend Cloud Run service"
  value       = google_cloud_run_v2_service.frontend.name
}

output "frontend_latest_revision" {
  description = "The latest revision name of the frontend service"
  value       = google_cloud_run_v2_service.frontend.latest_created_revision
}

# -----------------------------------------------------------------------------
# Artifact Registry Outputs
# -----------------------------------------------------------------------------
output "artifact_registry_repository" {
  description = "The full Artifact Registry repository path for pushing container images"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.container_repo.repository_id}"
}

# -----------------------------------------------------------------------------
# Service Account Outputs
# -----------------------------------------------------------------------------
output "cloud_run_service_account_email" {
  description = "Email of the Cloud Run service account"
  value       = google_service_account.cloud_run_sa.email
}
```
#### `infra/providers.tf` 
```hcl
# =============================================================================
# KalaKrut Creative - OpenTofu Provider Configuration
# =============================================================================
# Provider setup for Google Cloud Platform
# =============================================================================

terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }

  # ---------------------------------------------------------------------------
  # Backend Configuration - State Storage
  # ---------------------------------------------------------------------------
  # Uncomment and configure for remote state storage
  # backend "gcs" {
  #   bucket = "kalaakrut-terraform-state"
  #   prefix = "terraform/state"
  # }
}

# -----------------------------------------------------------------------------
# Google Cloud Provider
# -----------------------------------------------------------------------------
provider "google" {
  project = var.project_id
  region  = var.region
}
```
#### `infra/variables.tf` 
```hcl
# =============================================================================
# KalaKrut Creative - OpenTofu Variable Definitions
# =============================================================================
# All configurable parameters for infrastructure provisioning
# =============================================================================

# -----------------------------------------------------------------------------
# Project Configuration
# -----------------------------------------------------------------------------
variable "project_id" {
  description = "The Google Cloud Project ID where resources will be created"
  type        = string

  validation {
    condition     = length(var.project_id) > 0
    error_message = "Project ID must not be empty."
  }
}

variable "region" {
  description = "The GCP region for resource deployment"
  type        = string
  default     = "asia-south1"

  validation {
    condition     = can(regex("^[a-z]+-[a-z]+[0-9]$", var.region))
    error_message = "Region must be a valid GCP region format (e.g., asia-south1)."
  }
}

# -----------------------------------------------------------------------------
# Backend Service Configuration
# -----------------------------------------------------------------------------
variable "backend_service_name" {
  description = "Name of the backend Cloud Run service"
  type        = string
  default     = "kalaakrut-backend"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{0,61}[a-z0-9]$", var.backend_service_name))
    error_message = "Service name must be lowercase, start with a letter, and contain only letters, numbers, and hyphens."
  }
}

variable "backend_container_image" {
  description = "Container image URI for the backend service"
  type        = string

  validation {
    condition     = can(regex("^(gcr\\.io|[a-z]+-docker\\.pkg\\.dev)/", var.backend_container_image))
    error_message = "Container image must be from GCR or Artifact Registry."
  }
}

variable "backend_container_port" {
  description = "Port the backend container listens on"
  type        = number
  default     = 9000

  validation {
    condition     = var.backend_container_port >= 1 && var.backend_container_port <= 65535
    error_message = "Container port must be between 1 and 65535."
  }
}

# -----------------------------------------------------------------------------
# Frontend Service Configuration
# -----------------------------------------------------------------------------
variable "frontend_service_name" {
  description = "Name of the frontend Cloud Run service"
  type        = string
  default     = "kalaakrut-frontend"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{0,61}[a-z0-9]$", var.frontend_service_name))
    error_message = "Service name must be lowercase, start with a letter, and contain only letters, numbers, and hyphens."
  }
}

variable "frontend_container_image" {
  description = "Container image URI for the frontend service"
  type        = string

  validation {
    condition     = can(regex("^(gcr\\.io|[a-z]+-docker\\.pkg\\.dev)/", var.frontend_container_image))
    error_message = "Container image must be from GCR or Artifact Registry."
  }
}

variable "frontend_container_port" {
  description = "Port the frontend container listens on"
  type        = number
  default     = 3000

  validation {
    condition     = var.frontend_container_port >= 1 && var.frontend_container_port <= 65535
    error_message = "Container port must be between 1 and 65535."
  }
}

# -----------------------------------------------------------------------------
# Scaling Configuration
# -----------------------------------------------------------------------------
variable "min_instances" {
  description = "Minimum number of container instances (0 for scale-to-zero)"
  type        = number
  default     = 0

  validation {
    condition     = var.min_instances >= 0 && var.min_instances <= 100
    error_message = "Minimum instances must be between 0 and 100."
  }
}

variable "max_instances" {
  description = "Maximum number of container instances"
  type        = number
  default     = 5

  validation {
    condition     = var.max_instances >= 1 && var.max_instances <= 100
    error_message = "Maximum instances must be between 1 and 100."
  }
}

# -----------------------------------------------------------------------------
# Resource Limits
# -----------------------------------------------------------------------------
variable "cpu_limit" {
  description = "CPU limit per container instance"
  type        = string
  default     = "1000m"
}

variable "memory_limit" {
  description = "Memory limit per container instance"
  type        = string
  default     = "512Mi"
}

# -----------------------------------------------------------------------------
# Environment & Secrets
# -----------------------------------------------------------------------------
variable "database_url_secret_name" {
  description = "Name of the Secret Manager secret containing DATABASE_URL"
  type        = string
  default     = "kalaakrut-database-url"
}

# -----------------------------------------------------------------------------
# Labels & Tags
# -----------------------------------------------------------------------------
variable "environment" {
  description = "Deployment environment identifier"
  type        = string
  default     = "production"

  validation {
    condition     = contains(["development", "staging", "production"], var.environment)
    error_message = "Environment must be one of: development, staging, production."
  }
}

variable "labels" {
  description = "Labels to apply to all resources"
  type        = map(string)
  default = {
    managed-by = "opentofu"
    project    = "kalaakrut-creative"
  }
}
```
####  `infra/main.tf` 
```hcl
# =============================================================================
# KalaKrut Creative - OpenTofu Main Configuration
# =============================================================================
# Production infrastructure on Google Cloud Platform
# =============================================================================

# -----------------------------------------------------------------------------
# Local Variables
# -----------------------------------------------------------------------------
locals {
  common_labels = merge(var.labels, {
    environment = var.environment
  })
}

# -----------------------------------------------------------------------------
# Enable Required GCP APIs
# -----------------------------------------------------------------------------
resource "google_project_service" "cloud_run_api" {
  project            = var.project_id
  service            = "run.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "secret_manager_api" {
  project            = var.project_id
  service            = "secretmanager.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "artifact_registry_api" {
  project            = var.project_id
  service            = "artifactregistry.googleapis.com"
  disable_on_destroy = false
}

# -----------------------------------------------------------------------------
# Artifact Registry Repository (Container Storage)
# -----------------------------------------------------------------------------
resource "google_artifact_registry_repository" "container_repo" {
  project       = var.project_id
  location      = var.region
  repository_id = "kalaakrut-containers"
  description   = "Container images for KalaKrut Creative application"
  format        = "DOCKER"
  labels        = local.common_labels

  depends_on = [google_project_service.artifact_registry_api]
}

# -----------------------------------------------------------------------------
# Service Account for Cloud Run
# -----------------------------------------------------------------------------
resource "google_service_account" "cloud_run_sa" {
  project      = var.project_id
  account_id   = "kalaakrut-cloud-run"
  display_name = "KalaKrut Cloud Run Service Account"
  description  = "Service account for KalaKrut Creative Cloud Run services"
}

# Grant Secret Manager access to the service account
resource "google_project_iam_member" "secret_accessor" {
  project = var.project_id
  role    = "roles/secretmanager.secretAccessor"
  member  = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# -----------------------------------------------------------------------------
# Backend Cloud Run Service
# -----------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "backend" {
  project  = var.project_id
  name     = var.backend_service_name
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"
  labels   = local.common_labels

  template {
    labels = local.common_labels

    # Service Account
    service_account = google_service_account.cloud_run_sa.email

    # Scaling Configuration - Scale to Zero
    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }

    # Container Configuration
    containers {
      name  = "backend"
      image = var.backend_container_image

      # Port Configuration
      ports {
        name           = "http1"
        container_port = var.backend_container_port
      }

      # Resource Limits
      resources {
        limits = {
          cpu    = var.cpu_limit
          memory = var.memory_limit
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      # Environment Variables
      env {
        name  = "NODE_ENV"
        value = var.environment
      }

      env {
        name  = "PORT"
        value = tostring(var.backend_container_port)
      }

      # Database URL from Secret Manager
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = var.database_url_secret_name
            version = "latest"
          }
        }
      }

      # Startup Probe
      startup_probe {
        http_get {
          path = "/health"
          port = var.backend_container_port
        }
        initial_delay_seconds = 10
        timeout_seconds       = 5
        period_seconds        = 10
        failure_threshold     = 3
      }

      # Liveness Probe
      liveness_probe {
        http_get {
          path = "/health"
          port = var.backend_container_port
        }
        initial_delay_seconds = 15
        timeout_seconds       = 5
        period_seconds        = 30
        failure_threshold     = 3
      }
    }

    # Request timeout
    timeout = "300s"

    # Maximum concurrent requests per instance
    max_instance_request_concurrency = 80
  }

  # Traffic routing - 100% to latest revision
  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [
    google_project_service.cloud_run_api,
    google_project_iam_member.secret_accessor
  ]

  lifecycle {
    ignore_changes = [
      client,
      client_version
    ]
  }
}

# -----------------------------------------------------------------------------
# Frontend Cloud Run Service
# -----------------------------------------------------------------------------
resource "google_cloud_run_v2_service" "frontend" {
  project  = var.project_id
  name     = var.frontend_service_name
  location = var.region
  ingress  = "INGRESS_TRAFFIC_ALL"
  labels   = local.common_labels

  template {
    labels = local.common_labels

    # Service Account
    service_account = google_service_account.cloud_run_sa.email

    # Scaling Configuration - Scale to Zero
    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }

    # Container Configuration
    containers {
      name  = "frontend"
      image = var.frontend_container_image

      # Port Configuration
      ports {
        name           = "http1"
        container_port = var.frontend_container_port
      }

      # Resource Limits
      resources {
        limits = {
          cpu    = var.cpu_limit
          memory = var.memory_limit
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      # Environment Variables
      env {
        name  = "REACT_APP_API_URL"
        value = google_cloud_run_v2_service.backend.uri
      }

      # Startup Probe
      startup_probe {
        http_get {
          path = "/"
          port = var.frontend_container_port
        }
        initial_delay_seconds = 5
        timeout_seconds       = 3
        period_seconds        = 5
        failure_threshold     = 3
      }

      # Liveness Probe
      liveness_probe {
        http_get {
          path = "/"
          port = var.frontend_container_port
        }
        initial_delay_seconds = 10
        timeout_seconds       = 3
        period_seconds        = 30
        failure_threshold     = 3
      }
    }

    # Request timeout
    timeout = "60s"

    # Maximum concurrent requests per instance
    max_instance_request_concurrency = 100
  }

  # Traffic routing - 100% to latest revision
  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [
    google_project_service.cloud_run_api,
    google_cloud_run_v2_service.backend
  ]

  lifecycle {
    ignore_changes = [
      client,
      client_version
    ]
  }
}

# -----------------------------------------------------------------------------
# IAM - Public Access for Backend Service
# -----------------------------------------------------------------------------
resource "google_cloud_run_v2_service_iam_member" "backend_public" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.backend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# -----------------------------------------------------------------------------
# IAM - Public Access for Frontend Service
# -----------------------------------------------------------------------------
resource "google_cloud_run_v2_service_iam_member" "frontend_public" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
```
### 5.3 GitOps Pipeline Configuration
#### `.github/workflows/digger.yml`
```yaml
# =============================================================================
# KalaKrut Creative - GitHub Actions + Digger GitOps Pipeline
# =============================================================================
# Automates OpenTofu plan/apply via Digger on PR and push events.
# Plans are posted as PR comments for mobile-friendly review and approval.
# =============================================================================

name: Digger OpenTofu GitOps

on:
  # ---------------------------------------------------------------------------
  # Trigger on Pull Requests targeting main that touch infra files
  # ---------------------------------------------------------------------------
  pull_request:
    branches:
      - main
    paths:
      - "infra/**"

  # ---------------------------------------------------------------------------
  # Trigger on direct pushes to main that touch infra files
  # ---------------------------------------------------------------------------
  push:
    branches:
      - main
    paths:
      - "infra/**"

  # ---------------------------------------------------------------------------
  # Allow PR comment commands: digger plan / digger apply
  # ---------------------------------------------------------------------------
  issue_comment:
    types:
      - created

jobs:
  digger:
    name: Digger Plan / Apply
    runs-on: ubuntu-latest

    # -------------------------------------------------------------------------
    # Permissions required for PR comment posting and OIDC token
    # -------------------------------------------------------------------------
    permissions:
      contents: read
      pull-requests: write
      issues: write
      id-token: write
      statuses: write

    steps:
      # -----------------------------------------------------------------------
      # Step 1: Checkout repository
      # -----------------------------------------------------------------------
      - name: Checkout Repository
        uses: actions/checkout@v4

      # -----------------------------------------------------------------------
      # Step 2: Authenticate to Google Cloud via Workload Identity Federation
      # -----------------------------------------------------------------------
      - name: Authenticate to Google Cloud
        uses: google-github-actions/auth@v2
        with:
          credentials_json: ${{ secrets.GOOGLE_CREDENTIALS }}

      # -----------------------------------------------------------------------
      # Step 3: Install OpenTofu (open-source Terraform fork)
      # -----------------------------------------------------------------------
      - name: Install OpenTofu
        uses: opentofu/setup-opentofu@v1
        with:
          tofu_version: "1.7.0"

      # -----------------------------------------------------------------------
      # Step 4: Run Digger - posts plan output as PR comment
      # -----------------------------------------------------------------------
      - name: Run Digger
        uses: diggerhq/digger@v0.5.0
        with:
          # Digger configuration file location
          digger-filename: infra/digger.yml

          # GitHub token for PR comment posting
          github-token: ${{ secrets.GITHUB_TOKEN }}

          # Setup mode: opentofu instead of terraform
          setup-opentofu: false   # already installed above
          setup-terraform: false

        env:
          # -------------------------------------------------------------------
          # GCP Project configuration (stored as GitHub Secrets)
          # -------------------------------------------------------------------
          GCP_PROJECT_ID: ${{ secrets.GCP_PROJECT_ID }}
          GCP_REGION: ${{ secrets.GCP_REGION }}
          GOOGLE_CREDENTIALS: ${{ secrets.GOOGLE_CREDENTIALS }}

          # -------------------------------------------------------------------
          # Container image URIs (set by a prior build/push job or manually)
          # Format: REGION-docker.pkg.dev/PROJECT/REPO/IMAGE:TAG
          # -------------------------------------------------------------------
          BACKEND_IMAGE: ${{ secrets.BACKEND_IMAGE }}
          FRONTEND_IMAGE: ${{ secrets.FRONTEND_IMAGE }}

          # -------------------------------------------------------------------
          # GitHub token (required by Digger for PR interactions)
          # -------------------------------------------------------------------
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```
---

### 5.4 Required GitHub Secrets
Configure the following secrets in your GitHub repository under **Settings → Secrets and variables → Actions**:

| Secret Name | Description | Example Value |
| ----- | ----- | ----- |
| `GOOGLE_CREDENTIALS`  | GCP Service Account JSON key with Cloud Run + Artifact Registry permissions | `{ "type": "service_account", ... }`  |
| `GCP_PROJECT_ID`  | Your Google Cloud project ID | `kalaakrut-prod-123456`  |
| `GCP_REGION`  | Deployment region | `asia-south1`  |
| `BACKEND_IMAGE`  | Full Artifact Registry URI for backend image | `asia-south1-docker.pkg.dev/PROJECT/kalaakrut-containers/backend:latest`  |
| `FRONTEND_IMAGE`  | Full Artifact Registry URI for frontend image | `asia-south1-docker.pkg.dev/PROJECT/kalaakrut-containers/frontend:latest`  |


