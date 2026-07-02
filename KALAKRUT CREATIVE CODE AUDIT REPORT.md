KALAKRUT CREATIVE CODE AUDIT REPORT
Date: 2026-07-02
Repository: /workspace/KalaKrutCreativeV0.0.10
Scope: Static code audit of frontend React/Vite app, Express/Prisma backend, payment/AI integrations, and Solidity contracts.
Change Policy Followed: No code changes made. No commit. No push. No PR.

============================================================
1. EXECUTIVE SUMMARY
============================================================

Overall assessment:
- The project contains a broad full-stack creative marketplace / booking / DAO / ticketing / payments platform.
- The frontend is React + Vite with demo/live data modes, wallet login, role-based UI navigation, onboarding, marketplace, proposals, events, support, analytics, and tables.
- The backend is Express + Prisma with routes for users, auth, leads, join requests, proposals, marketplace, fiat transactions, events, tickets, AI, notifications, forums, contracts, wallets, venues, and more.
- Solidity contracts exist for KALA/KKT token, treasury, NFTs, governance, ticketing, escrow, service agreements, and fractionalization.

High-risk findings:
1. Authentication and authorization are inconsistent.
   - Many backend routes allow create/update/delete/read operations without enforcing authenticated users or roles.
      - The global JWT middleware silently falls through as guest on invalid tokens.
         - Different secrets are used for different login flows.
            - A temporary admin token endpoint exists.
            2. Wallet login is not cryptographically verified.
               - The backend accepts a wallet address and logs a user in if an account record exists; there is no nonce/signature verification.
               3. Sensitive demo/test credentials and admin data are present in frontend source.
               4. Client-side localStorage is used as a source of truth for auth/demo users in several places.
               5. Payment and ticket flows trust client-provided amounts, user IDs, and order IDs too much.
               6. Public API responses may expose user/profile data broadly.
               7. Smart contracts are simple and readable, but several need stronger production hardening before real funds are used.

               Priority remediation:
               - Add centralized requireAuth and requireRole middleware and apply it route-by-route.
               - Remove temporary/admin bypass endpoints and hardcoded credentials.
               - Replace wallet-address login with nonce + signed message verification.
               - Use one JWT secret, short expiry, refresh strategy, and token revocation approach.
               - Enforce server-side ownership checks for userId, sellerId, ownerId, reviewerId, and payment references.
               - Validate all request bodies using schemas consistently.
               - Reduce request body size limits and add upload-specific storage policies.
               - Run dependency audit, secret scanning, and contract security tests before production.

               ============================================================
               2. ARCHITECTURE AND APPLICATION MAP
               ============================================================

               Frontend:
               - React 18 + Vite app.
               - Primary frontend scripts include dev, build, lint, preview, contract compile, Hardhat tests, Prisma, and data generation. ​:codex-file-citation[codex-file-citation]{line_range_start=6 line_range_end=19 path=package.json git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/package.json#L6-L19"}​
               - Frontend dependencies include wallet libraries, PayPal React SDK, Prisma client, ethers v6, React Router, zod, MUI, Framer Motion, and OpenZeppelin contracts. ​:codex-file-citation[codex-file-citation]{line_range_start=21 line_range_end=51 path=package.json git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/package.json#L21-L51"}​
               - The main app imports feature modules such as Home, Dashboard, Announcements, ChatOverlay, SearchResults, Sitemap, WhitePaper, TokenExchange, BookingHub, DAO Governance, Marketplace, ServicesHub, Analytics, ArtistProfile, Roster, JoinForm, AdminLead tools, Treasury, HR, Forum, CreativeStudio, MembershipPlans, Network, Contracts, Tables, Support, Onboarding, and Event pages. ​:codex-file-citation[codex-file-citation]{line_range_start=1 line_range_end=70 path=src/App.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/App.tsx#L1-L70"}​

               Backend:
               - Express server loads environment variables, imports CORS, Helmet, rate limiting, JWT, Prisma, and many API routers. ​:codex-file-citation[codex-file-citation]{line_range_start=1 line_range_end=53 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L1-L53"}​
               - Backend routes are mounted for leads, lead queries, smart contracts, join requests, gigs, contracts, proposals, votes, events, event tickets, NFTs, escrows, users, fiat transactions, auth, DAO governors, urgent bookings, marketplace, forums, profile, roster-member, wallet, venues, AI, and notifications. ​:codex-file-citation[codex-file-citation]{line_range_start=112 line_range_end=137 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L112-L137"}​
               - Backend package uses Express, Prisma, SendGrid, bcrypt, CORS, rate limiting, Helmet, JWT, Google GenAI, ethers v5, zod, and Firebase functions. ​:codex-file-citation[codex-file-citation]{line_range_start=12 line_range_end=29 path=server/package.json git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/package.json#L12-L29"}​

               Smart contracts:
               - Token contract uses OpenZeppelin ERC20, Ownable, ERC20Permit, and ERC20Votes. ​:codex-file-citation[codex-file-citation]{line_range_start=4 line_range_end=10 path=contracts/KalaKrutToken.sol git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/contracts/KalaKrutToken.sol#L4-L10"}​
               - Treasury contract accepts ETH and allows owner-only withdrawals. ​:codex-file-citation[codex-file-citation]{line_range_start=9 line_range_end=39 path=contracts/Treasury.sol git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/contracts/Treasury.sol#L9-L39"}​

               ============================================================
               3. FEATUREWISE AUDIT
               ============================================================

               ------------------------------------------------------------
               3.1 Environment Configuration
               ------------------------------------------------------------

               What it does:
               - Frontend config reads Vite environment variables for API base URL, PayPal client ID, platform fee, platform wallet, and bank account placeholders.
               - Backend validates critical environment variables before startup.

               Observed issues:
               - Backend uses IPFS_JWT as a JWT verification secret in the global middleware, while password login signs with JWT_SECRET. This can make valid password-login tokens fail global authentication. ​:codex-file-citation[codex-file-citation]{line_range_start=96 line_range_end=109 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L96-L109"}​​:codex-file-citation[codex-file-citation]{line_range_start=193 line_range_end=197 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L193-L197"}​
               - Backend requires IPFS_JWT for auth even though the variable name suggests IPFS, not auth. ​:codex-file-citation[codex-file-citation]{line_range_start=12 line_range_end=18 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L12-L18"}​
               - Frontend logs API base URL at runtime, which is usually low severity but may disclose deployment details in browser consoles.
               - Frontend has placeholder platform wallet and bank account values, which can create false confidence in payment settlement if not configured.

               Security/vulnerability assessment:
               - Severity: High for inconsistent JWT secret handling.
               - Risk: Auth bypass/failure, broken protected APIs, user confusion, and incorrect production configuration.

               Remedy:
               - Standardize on JWT_SECRET for authentication and keep IPFS_JWT only for IPFS if needed.
               - Fail startup if JWT_SECRET is missing.
               - Remove unnecessary config logging in production.
               - Treat all financial settlement variables as mandatory in production.

               ------------------------------------------------------------
               3.2 CORS, Helmet, Rate Limiting, Request Size
               ------------------------------------------------------------

               What it does:
               - Backend applies dynamic CORS, rate limiting, Helmet, JSON body parsing, and URL-encoded body parsing.
               - CORS allows localhost, cloudworkstations.dev, and configured FRONTEND_URL. ​:codex-file-citation[codex-file-citation]{line_range_start=62 line_range_end=85 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L62-L85"}​
               - Global rate limit is 500 requests per 15 minutes. ​:codex-file-citation[codex-file-citation]{line_range_start=88 line_range_end=94 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L88-L94"}​

               Observed issues:
               - Requests without an Origin header are allowed. This may be acceptable for server-to-server tools, but broad API access should still rely on authentication. ​:codex-file-citation[codex-file-citation]{line_range_start=62 line_range_end=65 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L62-L65"}​
               - JSON and URL-encoded limits are 50mb globally. This increases DoS exposure on every endpoint. ​:codex-file-citation[codex-file-citation]{line_range_start=90 line_range_end=94 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L90-L94"}​
               - Rate limit is broad and not tighter for sensitive endpoints such as login, password reset, payment capture, AI generation, and admin approvals.

               Security/vulnerability assessment:
               - Severity: Medium to High.
               - Risk: Brute force, credential stuffing, AI/payment abuse, and large-body DoS.

               Remedy:
               - Reduce default body size globally, then add endpoint-specific upload limits.
               - Add stricter rate limits for auth, password reset, AI generation, payment, and admin routes.
               - Keep Origin-less requests only if required, and rely on strong auth for all sensitive routes.

               ------------------------------------------------------------
               3.3 Global Authentication Middleware
               ------------------------------------------------------------

               What it does:
               - Parses Bearer tokens, verifies JWT, loads the user, and attaches req.user / req.userId if valid. ​:codex-file-citation[codex-file-citation]{line_range_start=96 line_range_end=109 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L96-L109"}​

               Observed issues:
               - Invalid or expired JWTs are silently ignored and request continues as guest. ​:codex-file-citation[codex-file-citation]{line_range_start=101 line_range_end=108 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L101-L108"}​
               - The middleware does not enforce authentication; every route must separately check req.user.
               - Many routes do not check req.user or req.userId at all.

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Protected operations can be exposed if a route forgets explicit enforcement.

               Remedy:
               - Split middleware into optionalUser, requireAuth, and requireRole.
               - Make sensitive routes fail with 401 if token is missing/invalid.
               - Audit every route and apply explicit auth/role policies.

               ------------------------------------------------------------
               3.4 Wallet Login / Web3 Login
               ------------------------------------------------------------

               What it does:
               - Frontend calls /api/login with walletAddress when a wallet is connected. ​:codex-file-citation[codex-file-citation]{line_range_start=80 line_range_end=101 path=src/contexts/AuthContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/AuthContext.tsx#L80-L101"}​
               - Backend looks up an Ethereum account by wallet address and returns a JWT/user if found. ​:codex-file-citation[codex-file-citation]{line_range_start=142 line_range_end=153 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L142-L153"}​

               Observed issues:
               - No nonce/signature challenge exists. Anyone who knows a wallet address can attempt login as that wallet if the account exists.
               - The returned token from /api/login is signed with IPFS_JWT, while password auth uses JWT_SECRET. ​:codex-file-citation[codex-file-citation]{line_range_start=151 line_range_end=153 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L151-L153"}​​:codex-file-citation[codex-file-citation]{line_range_start=193 line_range_end=197 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L193-L197"}​
               - Frontend stores returned user object in localStorage and may treat that as current auth state. ​:codex-file-citation[codex-file-citation]{line_range_start=67 line_range_end=78 path=src/contexts/AuthContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/AuthContext.tsx#L67-L78"}​​:codex-file-citation[codex-file-citation]{line_range_start=97 line_range_end=101 path=src/contexts/AuthContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/AuthContext.tsx#L97-L101"}​

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Account takeover for wallet-linked accounts.

               Remedy:
               - Implement SIWE-style nonce + signed message verification.
               - Store only validated session state; do not trust wallet address alone.
               - Use one JWT signing secret and validate tokens consistently.

               ------------------------------------------------------------
               3.5 Password Authentication
               ------------------------------------------------------------

               What it does:
               - Backend supports set password, login, forgot password, and reset password.
               - Passwords are hashed with bcrypt. ​:codex-file-citation[codex-file-citation]{line_range_start=139 line_range_end=145 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L139-L145"}​​:codex-file-citation[codex-file-citation]{line_range_start=279 line_range_end=285 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L279-L285"}​
               - Reset tokens are random, hashed with SHA-256, stored with expiry, and deleted after use. ​:codex-file-citation[codex-file-citation]{line_range_start=225 line_range_end=238 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L225-L238"}​​:codex-file-citation[codex-file-citation]{line_range_start=265 line_range_end=290 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L265-L290"}​

               Observed issues:
               - No auth-specific rate limiting is visible on login/reset routes.
               - Password complexity/length validation is not visible.
               - Password login signs with JWT_SECRET, but global middleware verifies IPFS_JWT. ​:codex-file-citation[codex-file-citation]{line_range_start=193 line_range_end=197 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L193-L197"}​​:codex-file-citation[codex-file-citation]{line_range_start=101 line_range_end=108 path=server/src/index.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/index.js#L101-L108"}​
               - Error handling logs authentication errors server-side; ensure logs do not leak sensitive reset details.

               Security/vulnerability assessment:
               - Severity: High.
               - Risk: Brute force, broken sessions, weak passwords, and inconsistent auth behavior.

               Remedy:
               - Add login/password-reset rate limits and lockout/backoff.
               - Enforce password complexity and minimum length.
               - Use one JWT secret and one token verification path.
               - Add security event logging without sensitive token/password data.

               ------------------------------------------------------------
               3.6 Temporary Admin Token / Admin Bypass
               ------------------------------------------------------------

               What it does:
               - Auth router contains a temporary endpoint to generate an admin token for testing. ​:codex-file-citation[codex-file-citation]{line_range_start=299 line_range_end=331 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L299-L331"}​

               Observed issues:
               - This is extremely dangerous in deployed environments.
               - If exposed, an attacker can obtain admin access if an admin user exists.
               - It signs with JWT_SECRET while the global middleware verifies IPFS_JWT, creating inconsistent behavior but still dangerous if consumed directly by clients/admin tools. ​:codex-file-citation[codex-file-citation]{line_range_start=315 line_range_end=324 path=server/src/routes/auth.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/auth.js#L315-L324"}​

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Full admin compromise.

               Remedy:
               - Remove this route entirely before any shared/staging/production deployment.
               - If test utilities are needed, gate them by NODE_ENV=test and bind to local-only test harnesses.

               ------------------------------------------------------------
               3.7 Frontend Demo Mode, Hardcoded Admin Credentials, LocalStorage Auth
               ------------------------------------------------------------

               What it does:
               - DataProvider includes system admin and super admin demo/live-like objects.
               - Super admin object includes email, phone, wallet, and plaintext password. ​:codex-file-citation[codex-file-citation]{line_range_start=117 line_range_end=132 path=src/contexts/DataContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/DataContext.tsx#L117-L132"}​
               - App has a hardcoded credential bypass for a specific email/password. ​:codex-file-citation[codex-file-citation]{line_range_start=417 line_range_end=424 path=src/App.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/App.tsx#L417-L424"}​
               - AuthContext restores current user from localStorage. ​:codex-file-citation[codex-file-citation]{line_range_start=67 line_range_end=78 path=src/contexts/AuthContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/AuthContext.tsx#L67-L78"}​

               Observed issues:
               - Plaintext credentials in frontend source are exposed to anyone with the bundle/repo.
               - Client-side bypass can grant local admin-like UI access.
               - localStorage can be manipulated by users and is vulnerable to XSS token/user theft.
               - Demo mode persists data in localStorage and can blur mock/live behavior. ​:codex-file-citation[codex-file-citation]{line_range_start=141 line_range_end=177 path=src/contexts/DataContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/DataContext.tsx#L141-L177"}​

               Security/vulnerability assessment:
               - Severity: Critical for hardcoded credentials; High for localStorage auth.
               - Risk: Admin impersonation in UI, accidental production exposure, and account/session theft.

               Remedy:
               - Remove all hardcoded credentials and bypasses from frontend.
               - Use backend-issued httpOnly, Secure, SameSite cookies or validated bearer tokens.
               - Make demo mode compile-time or environment-gated and visually isolated from production.

               ------------------------------------------------------------
               3.8 Frontend Route Guarding and Role UI
               ------------------------------------------------------------

               What it does:
               - App redirects unauthenticated users away from protected routes based on currentUser state. ​:codex-file-citation[codex-file-citation]{line_range_start=292 line_range_end=309 path=src/App.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/App.tsx#L292-L309"}​
               - Admin onboarding fetch occurs only if currentUser role is ADMIN or SYSTEM_ADMIN_LIVE. ​:codex-file-citation[codex-file-citation]{line_range_start=311 line_range_end=390 path=src/App.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/App.tsx#L311-L390"}​

               Observed issues:
               - Client-side guards are useful UX but not security.
               - Since currentUser can come from localStorage/demo state, role checks can be spoofed in the browser.
               - Admin data fetching calls /api/join-requests/admin/all, but backend route needs server-side admin enforcement.

               Security/vulnerability assessment:
               - Severity: High if backend lacks equivalent checks.
               - Risk: Unauthorized admin data access if API endpoints are public.

               Remedy:
               - Keep frontend guards for UX only.
               - Enforce all role checks on backend.
               - Ensure admin endpoints require requireRole('ADMIN').

               ------------------------------------------------------------
               3.9 User Management
               ------------------------------------------------------------

               What it does:
               - User routes can list users, filter by role/wallet, get users, create users, update role-specific profiles, and delete users.
               - The router contains create/update/delete operations without visible requireAuth/requireRole enforcement in route excerpts. User route summary showed public CRUD methods.

               Observed issues:
               - User listing may expose user data to unauthenticated users.
               - Create/update/delete operations appear callable without server-side authorization.
               - Route comments acknowledge password handling concerns in create user flow.

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Unauthorized user creation, modification, deletion, and PII exposure.

               Remedy:
               - Require admin role for user create/delete and broad listing.
               - Require self-or-admin checks for profile updates.
               - Redact sensitive fields in all user responses.

               ------------------------------------------------------------
               3.10 Profile Management
               ------------------------------------------------------------

               What it does:
               - Authenticated profile update route updates base User fields and role-specific profile tables in one transaction. ​:codex-file-citation[codex-file-citation]{line_range_start=24 line_range_end=128 path=server/src/routes/profile.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/profile.js#L24-L128"}​

               Observed issues:
               - It uses isAuthenticated middleware, which is good.
               - Input validation is limited; many fields are taken directly from req.body.
               - Wallet address parsing only trims strings; it does not validate Ethereum address format. ​:codex-file-citation[codex-file-citation]{line_range_start=8 line_range_end=14 path=server/src/routes/profile.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/profile.js#L8-L14"}​
               - Role-specific updates use update rather than upsert; users missing profile rows may fail. ​:codex-file-citation[codex-file-citation]{line_range_start=42 line_range_end=120 path=server/src/routes/profile.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/profile.js#L42-L120"}​

               Security/vulnerability assessment:
               - Severity: Medium.
               - Risk: Data integrity errors, invalid wallet addresses, profile update failures, stored unsafe content depending on rendering.

               Remedy:
               - Add zod schemas per role.
               - Validate wallet addresses with ethers/isAddress.
               - Use upsert or ensure profile rows are created at onboarding.
               - Sanitize text intended for HTML/email rendering.

               ------------------------------------------------------------
               3.11 Onboarding / Join Requests
               ------------------------------------------------------------

               What it does:
               - Public users submit join requests.
               - Admin endpoints list, approve, deny, and delete join requests.
               - Approval creates users, account links, password reset tokens, transactions, and sends emails.

               Observed issues:
               - Admin routes were identified in route scanning as /admin/all, /admin/approve/:id, /admin/deny/:id, and delete admin route, but explicit auth/role middleware was not visible in the route summary.
               - Approval can create user accounts and trigger token/email workflows, so missing admin enforcement is critical.
               - Approval flow may delete existing users by email before recreating them, which is dangerous if abused.

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Unauthorized account approvals, denial/deletion, account overwrite, spam emails, and token generation.

               Remedy:
               - Require ADMIN for all /admin join-request routes.
               - Never delete an existing user during approval without strict admin confirmation and audit trail.
               - Add idempotency and detailed approval audit logs.

               ------------------------------------------------------------
               3.12 Leads and AI Lead Generation
               ------------------------------------------------------------

               What it does:
               - Leads routes include an ensureAuthenticated middleware and scope lead reads/updates/deletes to ownerId.
               - AI routes generate leads/content using GEMINI_API_KEY.

               Observed issues:
               - Leads route appears stronger than many others because it checks req.userId and ownerId.
               - AI generation endpoints require careful auth/rate limits/cost controls; route scan did not show role enforcement.
               - AI prompts/results may contain sensitive or untrusted content and should be validated/sanitized before storage or rendering.

               Security/vulnerability assessment:
               - Severity: Medium to High.
               - Risk: API cost abuse, prompt abuse, stored unsafe content, unauthorized AI usage.

               Remedy:
               - Require auth and per-user quotas for AI endpoints.
               - Add prompt length limits and content moderation where appropriate.
               - Store provenance and sanitize/display AI output safely.

               ------------------------------------------------------------
               3.13 Marketplace
               ------------------------------------------------------------

               What it does:
               - Lists marketplace items with sellers.
               - Creates marketplace items from title, description, price, currency, type, image, and sellerId.
               - Approve/reject routes use reviewerId in body to check reviewer role. ​:codex-file-citation[codex-file-citation]{line_range_start=8 line_range_end=18 path=server/src/routes/marketplace.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/marketplace.js#L8-L18"}​​:codex-file-citation[codex-file-citation]{line_range_start=21 line_range_end=56 path=server/src/routes/marketplace.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/marketplace.js#L21-L56"}​​:codex-file-citation[codex-file-citation]{line_range_start=58 line_range_end=110 path=server/src/routes/marketplace.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/marketplace.js#L58-L110"}​

               Observed issues:
               - Create item trusts sellerId from request body instead of authenticated user.
               - Approve/reject trust reviewerId from request body instead of req.user.
               - Listing includes seller object, which may expose fields beyond what public marketplace needs. ​:codex-file-citation[codex-file-citation]{line_range_start=8 line_range_end=14 path=server/src/routes/marketplace.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/marketplace.js#L8-L14"}​

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Users can impersonate sellers or admins by submitting another user's ID.

               Remedy:
               - Require auth for item creation and set sellerId from req.user.id.
               - Require ADMIN role for approval/rejection and use req.user.id as reviewer.
               - Return only public seller fields.

               ------------------------------------------------------------
               3.14 Event Creation and Event Marketplace Sync
               ------------------------------------------------------------

               What it does:
               - Event routes list, fetch, create, update, and delete events.
               - New events also create corresponding marketplace items according to the route scan.

               Observed issues:
               - Route scan did not show auth/role enforcement on event create/update/delete.
               - Marketplace item creation after event creation may not be fully atomic; the route comment suggested optional cleanup if marketplace creation fails.
               - Event inputs such as ticket counts/prices/venue/organizer fields need strict validation.

               Security/vulnerability assessment:
               - Severity: High.
               - Risk: Unauthorized event manipulation and inconsistent event/marketplace state.

               Remedy:
               - Require organizer/admin roles for event writes.
               - Wrap event + marketplace item creation in one database transaction.
               - Validate price, ticket counts, dates, organizerId, and venueId server-side.

               ------------------------------------------------------------
               3.15 Event Tickets / Ticket Purchase
               ------------------------------------------------------------

               What it does:
               - Ticket routes list all tickets, fetch by ID, create tickets, buy tickets, and delete tickets.
               - Buy endpoint decrements event.totalTickets and creates ticket rows in a Prisma transaction. ​:codex-file-citation[codex-file-citation]{line_range_start=56 line_range_end=117 path=server/src/routes/eventTicket.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/eventTicket.js#L56-L117"}​

               Observed issues:
               - Ticket create, buy, delete routes do not show authentication enforcement.
               - Buy endpoint trusts userId and quantity from body. ​:codex-file-citation[codex-file-citation]{line_range_start=57 line_range_end=62 path=server/src/routes/eventTicket.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/eventTicket.js#L57-L62"}​
               - Quantity validation only checks presence; negative or non-integer values may behave incorrectly.
               - Ticket purchase does not appear tied to verified payment before decrementing inventory. ​:codex-file-citation[codex-file-citation]{line_range_start=64 line_range_end=99 path=server/src/routes/eventTicket.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/eventTicket.js#L64-L99"}​
               - Public listing includes owner data. ​:codex-file-citation[codex-file-citation]{line_range_start=7 line_range_end=16 path=server/src/routes/eventTicket.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/eventTicket.js#L7-L16"}​

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: Free ticket creation/purchase, inventory manipulation, user impersonation, and privacy leakage.

               Remedy:
               - Require auth and set buyer from req.user.id.
               - Validate quantity as positive integer with upper bound.
               - Only issue/decrement tickets after verified payment or confirmed on-chain event.
               - Restrict ticket listing to owner/admin/event organizer.

               ------------------------------------------------------------
               3.16 Fiat Transactions and PayPal
               ------------------------------------------------------------

               What it does:
               - Fetches and creates fiat transactions.
               - Creates PayPal orders using server-side PayPal token.
               - Captures PayPal orders and stores completed fiat transactions.
               - Emails users about success/failure. ​:codex-file-citation[codex-file-citation]{line_range_start=21 line_range_end=47 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L21-L47"}​​:codex-file-citation[codex-file-citation]{line_range_start=77 line_range_end=136 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L77-L136"}​​:codex-file-citation[codex-file-citation]{line_range_start=138 line_range_end=285 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L138-L285"}​

               Observed issues:
               - GET all transactions is unauthenticated in visible code. ​:codex-file-citation[codex-file-citation]{line_range_start=77 line_range_end=89 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L77-L89"}​
               - POST transaction accepts amount, status, referenceId, notes, and userId from body. ​:codex-file-citation[codex-file-citation]{line_range_start=123 line_range_end=135 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L123-L135"}​
               - Create-order trusts client-provided amount, currency, description, and userId. ​:codex-file-citation[codex-file-citation]{line_range_start=138 line_range_end=183 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L138-L183"}​
               - Capture-order trusts client-provided orderId, description, and userId; it records userId from request rather than deriving ownership from a server-created order record. ​:codex-file-citation[codex-file-citation]{line_range_start=215 line_range_end=259 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L215-L259"}​
               - Settlement details include placeholder bank/wallet fields if environment variables are missing. ​:codex-file-citation[codex-file-citation]{line_range_start=9 line_range_end=14 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L9-L14"}​
               - PayPal API error responses are logged; ensure sensitive PayPal details are not logged in production. ​:codex-file-citation[codex-file-citation]{line_range_start=39 line_range_end=43 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L39-L43"}​​:codex-file-citation[codex-file-citation]{line_range_start=237 line_range_end=240 path=server/src/routes/transactions.js git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/server/src/routes/transactions.js#L237-L240"}​

               Security/vulnerability assessment:
               - Severity: Critical.
               - Risk: PII/financial data exposure, forged transaction records, incorrect user attribution, payment amount tampering, and accounting errors.

               Remedy:
               - Require auth for all transaction endpoints.
               - Limit transaction listing to self/admin.
               - Create a server-side pending order record and validate capture against stored order amount/user/item.
               - Never accept final transaction status or referenceId from client.
               - Make settlement configuration mandatory in production.

               ------------------------------------------------------------
               3.17 Proposals, DAO Proposals, Urgent Bookings
               ------------------------------------------------------------

               What it does:
               - Proposal routes combine DAO proposals and collaboration proposals.
               - Collab proposals may create urgent bookings and escrow contracts.
               - Admin/status endpoints update proposal statuses and trigger notifications.
               - Urgent booking routes create and update status.

               Observed issues:
               - Route scan did not show auth/role enforcement on proposal creation/status/deletion.
               - Status-update endpoints should be admin/organizer-only but appear to accept direct PUT requests.
               - Proposal creation likely trusts proposer/artist IDs from request body.
               - Notification side effects can be triggered by unauthorized callers if routes are open.

               Security/vulnerability assessment:
               - Severity: High.
               - Risk: Fake proposals, unauthorized approvals/rejections, unwanted emails, fake bookings, and escrow/accounting inconsistency.

               Remedy:
               - Require auth for creation and derive proposerId from req.user.
               - Require admin/owner/participant roles for status changes.
               - Add schema validation and audit logs for all status transitions.

               ------------------------------------------------------------
               3.18 Contracts, Gigs, Escrow, NFT, Votes, Smart Contract Metadata
               ------------------------------------------------------------

               What it does:
               - CRUD-style routes exist for contracts, gigs, escrow records, NFTs, votes, contract factories, and smart contract metadata.

               Observed issues:
               - Route scan showed many create/update/delete handlers without visible requireAuth/requireRole.
               - NFT create maps ownerId from walletAddress and creates NFT rows; ownership should be verified against chain data.
               - Vote creation should ensure authenticated DAO member, one vote per proposal, voting window, and voting power.
               - Smart contract metadata/factory routes should be admin-only.

               Security/vulnerability assessment:
               - Severity: High to Critical depending on deployment.
               - Risk: Fake NFTs, forged votes, manipulated escrow metadata, unauthorized contract factory records.

               Remedy:
               - Add route-level auth/role policies.
               - Validate all blockchain claims against on-chain state or signed messages.
               - Enforce DAO voting rules server-side and/or on-chain.
               - Restrict smart contract/factory mutation to admins.

               ------------------------------------------------------------
               3.19 Notifications and Email Logs
               ------------------------------------------------------------

               What it does:
               - Notification routes expose email logs and allow resending emails.
               - Comments state that real auth should verify JWT/session and admin role.
               - Route scan indicates middleware comments but endpoints not clearly applying admin middleware.

               Observed issues:
               - Email logs can contain PII, recipient emails, subjects, status, and potentially error details.
               - Resend endpoints can be abused for spam if not admin-protected.
               - Comments explicitly indicate auth is incomplete.

               Security/vulnerability assessment:
               - Severity: High.
               - Risk: PII exposure and email abuse.

               Remedy:
               - Require ADMIN for logs and resend.
               - Redact sensitive email body/error fields unless needed.
               - Add resend throttling and audit trail.

               ------------------------------------------------------------
               3.20 Forum / Public Content
               ------------------------------------------------------------

               What it does:
               - Forum routes list, create, and delete forum threads.

               Observed issues:
               - Route scan showed create/delete without visible auth enforcement.
               - User-generated content should be validated, length-limited, moderated, and escaped on render.

               Security/vulnerability assessment:
               - Severity: Medium to High.
               - Risk: Spam, content abuse, stored XSS if rendered unsafely elsewhere.

               Remedy:
               - Require auth for posting and owner/admin for deletion.
               - Add moderation and content length limits.
               - Render user content as escaped text, not raw HTML.

               ------------------------------------------------------------
               3.21 Data Loading and Mock/Live Mode
               ------------------------------------------------------------

               What it does:
               - DataContext initializes demo mode by default and loads users, leads, notifications, market items, and proposals from localStorage or mock data. ​:codex-file-citation[codex-file-citation]{line_range_start=134 line_range_end=177 path=src/contexts/DataContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/DataContext.tsx#L134-L177"}​
               - Live mode fetches backend data. ​:codex-file-citation[codex-file-citation]{line_range_start=177 line_range_end=220 path=src/contexts/DataContext.tsx git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/src/contexts/DataContext.tsx#L177-L220"}​

               Observed issues:
               - Demo mode defaults to true, which may hide backend problems in testing.
               - Some live fetch paths use relative endpoints like /api/users, /api/leads, /api/market, while other parts use API_BASE_URL.
               - /api/market appears inconsistent with backend route /api/marketplace-items.

               Security/vulnerability assessment:
               - Severity: Medium.
               - Risk: Production/demo confusion, broken live data, and inconsistent environment behavior.

               Remedy:
               - Make demo mode explicit and disabled in production.
               - Normalize all API calls through one API client using API_BASE_URL.
               - Align frontend endpoint names with backend route mounts.

               ------------------------------------------------------------
               3.22 AI Integration
               ------------------------------------------------------------

               What it does:
               - Server routes call Google GenAI using GEMINI_API_KEY.
               - AI supports lead generation and general generation based on route scan.

               Observed issues:
               - AI endpoints need authentication, quota, prompt limits, and output moderation.
               - Missing or loose controls can create high API bills and abuse.
               - Generated data may be stored/displayed without proper sanitization.

               Security/vulnerability assessment:
               - Severity: High for cost/abuse; Medium for content integrity.
               - Risk: Prompt abuse, data leakage through prompts, stored unsafe content, cost spikes.

               Remedy:
               - Require auth, per-user quotas, and admin-configurable AI limits.
               - Cap prompt length and response size.
               - Moderate and sanitize generated output before persistence/display.

               ------------------------------------------------------------
               3.23 Smart Contracts: Token
               ------------------------------------------------------------

               What it does:
               - KalaKrutToken/KKT is ERC20 + Ownable + Permit + Votes.
               - Owner can mint unlimited tokens. ​:codex-file-citation[codex-file-citation]{line_range_start=10 line_range_end=20 path=contracts/KalaKrutToken.sol git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/contracts/KalaKrutToken.sol#L10-L20"}​

               Observed issues:
               - Unlimited owner minting is a centralization and governance risk.
               - No cap, minter role separation, timelock, or event beyond ERC20 default Transfer.
               - Symbol/name mismatch may matter if product expects KALA but contract says KKT. ​:codex-file-citation[codex-file-citation]{line_range_start=13 line_range_end=16 path=contracts/KalaKrutToken.sol git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/contracts/KalaKrutToken.sol#L13-L16"}​

               Security/vulnerability assessment:
               - Severity: Medium to High depending on token economics.
               - Risk: Supply inflation, governance capture, trust issues.

               Remedy:
               - Add token cap or governance/timelock-controlled minting.
               - Clearly document symbol/name and economic model.
               - Transfer ownership to a timelock/governor for production.

               ------------------------------------------------------------
               3.24 Smart Contracts: Treasury
               ------------------------------------------------------------

               What it does:
               - Receives ETH and allows owner to withdraw to any payable address. ​:codex-file-citation[codex-file-citation]{line_range_start=20 line_range_end=39 path=contracts/Treasury.sol git_url="https://github.com/conceptminers1/KalaKrutCreativeV0.0.10/blob/iac2/contracts/Treasury.sol#L20-L39"}​

               Observed issues:
               - Treasury uses raw call, but state changes are minimal and no reentrancy-sensitive state follows.
               - Owner is a single address set in constructor and cannot be changed.
               - No emergency pause, no two-step ownership, no timelock enforcement inside contract.
               - No zero-address validation for owner or withdrawal recipient.
               - No ERC20 rescue/withdraw support visible.

               Security/vulnerability assessment:
               - Severity: Medium.
               - Risk: Misconfigured owner locks funds, governance cannot migrate, recipient mistakes, no operational controls.

               Remedy:
               - Validate nonzero owner and recipient.
               - Use Ownable2Step or AccessControl and transfer ownership to governor/timelock.
               - Add ERC20 withdrawal if treasury receives tokens.
               - Consider ReentrancyGuard and Pausable for production hardening.

               ============================================================
               4. CROSS-CUTTING SECURITY FINDINGS
               ============================================================

               Critical:
               1. Wallet login lacks signature verification.
               2. Temporary admin token endpoint exists.
               3. Hardcoded frontend admin credentials and bypass logic exist.
               4. Marketplace admin/seller identity is accepted from request body.
               5. Ticket purchase trusts userId and does not require verified payment.
               6. Fiat transaction endpoints expose/create financial records without visible auth.
               7. Many CRUD routes lack explicit backend auth/role enforcement.

               High:
               1. JWT secret mismatch between IPFS_JWT and JWT_SECRET.
               2. Client localStorage is used as auth source of truth.
               3. Admin/onboarding/status endpoints need strict role checks.
               4. AI endpoints need auth, quotas, and rate limits.
               5. User listing/profile data may expose PII.

               Medium:
               1. Large 50mb global request body limit.
               2. Demo mode defaults can mask live-mode failures.
               3. Input validation is inconsistent.
               4. Route naming and API base URL usage are inconsistent.
               5. Smart contracts need production hardening.

               Low:
               1. Console logging of API base URL.
               2. Placeholder settlement values may confuse testing if not caught by environment validation.

               ============================================================
               5. FEATUREWISE REMEDIATION SUMMARY
               ============================================================

               Auth:
               - Use JWT_SECRET consistently and enforce requireAuth on protected routes.
               - Add SIWE nonce/signature login for wallets.
               - Remove temporary admin token route and frontend credential bypass.

               Users/Profile:
               - Require self-or-admin checks.
               - Redact sensitive fields in responses.
               - Validate wallet addresses and role-specific profile fields.

               Onboarding:
               - Require ADMIN for admin list/approve/deny/delete.
               - Add audit logs and remove destructive user deletion from approval flow.

               Marketplace:
               - Derive sellerId from req.user.
               - Derive reviewer/admin identity from req.user.
               - Return public seller projection only.

               Tickets/Events:
               - Require auth for purchases.
               - Validate quantity and tie ticket issuance to verified payment.
               - Restrict event writes to organizer/admin.

               Payments:
               - Store server-side pending orders.
               - Capture only known orders with matching amount/user/item.
               - Never accept transaction status/referenceId from client.
               - Restrict transaction listing.

               AI:
               - Add auth, quotas, per-route rate limits, prompt length limits, and output moderation.

               Notifications:
               - Require ADMIN for logs/resend.
               - Redact sensitive log fields.
               - Add resend throttles.

               Smart contracts:
               - Add token mint controls/caps/timelocks.
               - Harden treasury ownership, recipient validation, and token withdrawal support.
               - Run Hardhat tests, Slither, and external review before mainnet.

               ============================================================
               6. RECOMMENDED IMPLEMENTATION ORDER
               ============================================================

               Phase 1 - Stop critical exposure:
               1. Remove frontend hardcoded credentials and test bypass.
               2. Remove /api/auth/temp-admin-token.
               3. Unify JWT_SECRET and fix auth middleware.
               4. Add requireAuth/requireRole and protect admin/payment/marketplace/ticket/user routes.

               Phase 2 - Fix identity and ownership:
               1. Implement wallet signature login.
               2. Replace client-provided sellerId/reviewerId/userId with req.user.id.
               3. Add self-or-admin authorization checks.

               Phase 3 - Validate and stabilize:
               1. Add zod schemas to all write endpoints.
               2. Add route-specific rate limits.
               3. Normalize API client and endpoint paths.
               4. Add tests for auth, authorization, payment, ticketing, and onboarding.

               Phase 4 - Production hardening:
               1. Run dependency audit and secret scan.
               2. Add security headers/CSP review.
               3. Add contract static analysis and tests.
               4. Add logging/audit trails without leaking secrets or PII.

               ============================================================
               7. AUDIT LIMITATIONS
               ============================================================

               - This was a static source audit, not a live penetration test.
               - I did not run destructive commands or modify source.
               - I did not inspect every generated file or node_modules package.
               - I did not perform dependency CVE verification against live databases.
               - I did not deploy, exercise the UI manually, or run end-to-end flows.
               - Findings should be confirmed with tests after approval to modify code.

               ============================================================
               8. COMMANDS USED
               ============================================================

               - pwd && rg --files ...
               - find .. -name AGENTS.md -print
               - rg --files -g '!node_modules' -g '!server/node_modules'
               - cat package.json
               - cat server/package.json
               - sed / nl source excerpts for App, AuthContext, DataContext, server index, auth, profile, marketplace, eventTicket, transactions, and contracts
               - rg route/security patterns across server/src/routes
               - git status --short

               No code changes were made.
               No git commit was created.
               No PR was created.