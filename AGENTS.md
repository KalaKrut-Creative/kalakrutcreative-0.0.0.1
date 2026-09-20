# KalaKrut AI Coding Agent Guidelines

This file contains persistent guidelines and regulations that every AI agent MUST strictly adhere to when modifying this repository.

## Critical Constraints & Directives

### 1. Git & Commits
- **DO NOT** commit or push any changes to Git without the prior explicit approval of the user.

### 2. Database & ORM (Prisma)
- Every time you generate a new Prisma client, you **MUST** copy the generated client from `server/node_modules/@prisma/client` to `server/src/generated` immediately.

### 3. Documentation Reference Limits
- **DO NOT** use instructions or documentation patterns from files within the `root/docs` directory unless they are explicitly verified as relevant to the present state of the project. Most files under `root/docs` are outdated.

### 4. Chat History Preservation
- **NEVER** delete, modify, or truncate user prompts or system summaries from the chat history.

### 5. File Safety & Preservation
- **DO NOT** delete any files from this project without the prior explicit approval of the user.
- **DO NOT** delete, modify, or alter the environment configuration files under:
  - `root/.env` (or `/KalaKrutCreativeV0.0.1-0.0.10/.env`)
  - `server/.env` (or `/KalaKrutCreativeV0.0.1-0.0.10/server/.env`)

### 6. Interactive Approvals & Configuration Safety
- **ALWAYS** output an interactive file operation command (which renders as CTA buttons for Review and Update/Create in the file explorer UI) for all file modifications. Never perform destructive or large code updates completely silently without preparing proper diff views.
- **DO NOT** modify any files related to project build configuration or deployment frameworks (such as root or nested `package.json`, `cloudbuild.yaml`, `Dockerfile`, etc.) without explicit prior user approval.

## Active Project & Wallet configuration
- **Reown WalletConnect (AppKit) Configuration**:
  - The URL configured in `@reown/appkit` MUST be a solid, persistent absolute domain like `https://kalakrutcreativekg1-3047-4bbf8.web.app/` rather than `window.location.origin` inside sandboxed/null origin iframes. This resolves "Invalid configuration" errors in the modal and ensures seamless mobile app redirects.

## Updates 
**DO NOT** modify or delete DAO related logic when updating CollabProposal or Simply Proposal related updates.Also,do not touch, modify or delete any other irrelevant parts of any file for a given update requested from you. Do not use any automated update commands that doesnt provide a proper review of diff file in the file editor. 
**ALWAYS** read all the relevant files from the codebase before preparing for the updates. Always provide interactive write_file command with two interactive buttons "Review" button(for reviewing the diff for the update) and Update File / Create button for approval of the update. 