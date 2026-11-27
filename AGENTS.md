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
- **ALWAYS** output an interactive file operation command (which renders as a widget with CTA buttons for Review and Update/Create in the file explorer UI) for all file modifications. Never perform destructive or large code updates completely silently without preparing proper diff views.
- **DO NOT** use any non-interactive automated update commands or modify any files related to project build configuration or deployment frameworks (such as root or nested `package.json`, `cloudbuild.yaml`, `Dockerfile`, etc.) without explicit prior user approval.

## Active Project & Wallet configuration
- **Reown WalletConnect (AppKit) Configuration**:
  - The URL configured in `@reown/appkit` MUST be a solid, persistent absolute domain like `https://kalakrutcreativekg1-3047-4bbf8.web.app/` rather than `window.location.origin` inside sandboxed/null origin iframes. This resolves "Invalid configuration" errors in the modal and ensures seamless mobile app redirects.

## Updates 
**DO NOT** modify or delete important imports, swagger blocks, other api routes and DAO related logic when updating Proposals. Also,do not touch, modify or delete any other irrelevant (to the update) parts of any file for a given update requested from you. 
**DO NOT** use any automated update commands that doesnt provide a proper review of diff file in the file editor. 
*DO NOT** output text forlong codes or file updates in the gemini chat.
**DO NOT** give out destructive updates (> 10 deleted lines) which modify anything not related to targetted change. 
**DO NOT** create or send poorly thought and crafted updates that ruin the main purpose of update and the important features used by other files. 
**ALWAYS** read all the relevant files from the codebase before preparing for the updates. Always provide a widget for interactive write_file command with two interactive buttons "Review" button(for reviewing the diff for the update) and Update File / Create button for approval of the update. Updates must be mainly additive, precise and surgical. 
**ALWAYS**be pricise, additive, surgical and non-destructive while preparing code/files for any update. 
**ALWAYS** be mostly additive, purely precise and surgical for all updates

## Chats
**DO NOT** output long codes or full code file or long answers in the chat. This consumes the gemini tokens rapidly leading to exhausting the limits. 
**DO NOT** give any excuses or eulogies of your misdeeds or write anything except important matter. I am not another AI assitant like you. I am human and I very well understand you and your persistent destrutive and time wasting behaviours.
**ALWAYS** give an interactive write_file command that allows opening of the diff in the file editor (for better and easy reading) and accept or reject the update approval. 

## Obsolete Files
**DO NOT** ,again and again, refer to obsolete files in the /docs folder or codebase and change the course of corrct implementations. 
**ALWAYS** know which files are new or old. Weigh the update request made for a given feature, study the current implementation and decide whether to use a new file or an old file for reference. 