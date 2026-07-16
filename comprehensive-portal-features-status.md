# Comprehensive Portal Features & Status Analysis

**Date:** July 10, 2026  
**Branch analyzed:** `iac2` codebase snapshot available in this workspace  
**Repository focus:** React/Vite frontend, Express/Prisma backend, Solidity contracts, Cloud Build/OpenTofu/IaC assets

> **IMPORTANT DISCLAIMER:** This report is an AI-generated technical analysis based on the repository contents, schema, routes, frontend components, smart contracts, and deployment files present in the analyzed workspace. It is intended for strategic planning and engineering triage only. It is **not** a formal security audit, smart-contract audit, vulnerability assessment, financial review, tax opinion, or legal/regulatory compliance opinion. For binding assurances on financial, security, smart-contract, privacy, and legal matters, engage certified security professionals, independent smart-contract auditors, cloud/IAM specialists, tax advisors, and legal counsel specialized in technology, payments, and cryptocurrency.

---

## Executive Summary

The platform is no longer merely conceptual: it has meaningful scaffolding across onboarding, profiles, events, marketplace, forum, DAO, Web3 contracts, lead intelligence, notifications, and infrastructure. However, the implementation is uneven. Several features have a frontend, a Prisma model, and an Express route, but still lack production-grade business rules, payment settlement, validation, migrations alignment, moderation, audit logging, and end-to-end tests.

The most important correction to the earlier report is that several modules previously marked simply as “partially implemented / backend missing” now have backend routes and database models. They should be classified more precisely as **prototype**, **MVP scaffold**, or **schema/route mismatch requiring repair** rather than “missing.”

### Highest-priority engineering risks

1. **Schema/route drift in ticketing:** ticket routes reference fields/relations that are not present in the Prisma schema, including ticket redemption state, timestamps, optional token details, and an event-to-marketplace relation.
2. **Authentication inconsistency:** the server uses JWT authentication, but some sensitive or cost-bearing routes remain public or test-oriented.
3. **Payment flow gaps:** marketplace listings and ticket records exist, but paid purchase settlement, order ownership reconciliation, webhook validation, refunds, escrow, and ledger integration need hardening.
4. **Web3 contracts exist but are not a production launch:** token, NFT, ticket, escrow, treasury, governance, fractionalization, and service-agreement contracts are present, but require audit, deployment governance, indexing, operational monitoring, and legal review before real value is handled.
5. **Email status is misclassified in the prior report:** the current backend still requires SendGrid variables and utility code is SendGrid-oriented; Mailtrap migration is not complete in the inspected code.
6. **IaC is a strength, but not “done”:** Cloud Build and OpenTofu assets exist, but secrets, IAM least privilege, branch-specific environment separation, migration execution, and rollback/runbook coverage should be treated as ongoing work.

---

## Status Legend

| Status | Meaning |
|---|---|
| ✅ Working / MVP usable | Core route/UI/schema exists and appears usable for basic flows, though still needing tests and hardening. |
| 🟡 Implemented scaffold / prototype | Significant code exists, but important business logic, validations, security controls, or integrations are missing. |
| 🟠 In progress / blocked by mismatch | Code exists but has likely runtime/build/schema issues or incomplete integration. |
| ❌ Not production ready | Feature may have stubs/contracts/UI, but cannot safely be considered production-ready. |
| 🚨 Critical risk | Immediate security, compliance, data-integrity, or financial-risk concern. |

---

# Part 1: Core Platform & User Features

## 1.1 User onboarding, profiles, and authentication

- **Features reviewed:** ArtistForm, VenueForm, OrganizerForm, SponsorForm, RevellerForm, ServiceProviderForm, join requests, profile models, email/password login, GitHub OAuth callback, SIWE wallet login.
- **Corrected status:** 🟡 **Implemented scaffold / MVP usable for basic onboarding; not fully production-hardened.**
- **Evidence in codebase:**
  - Profile models exist for artists, venues, sponsors, organizers, service providers, revellers, DAO members, and HR.
    - JoinRequest and OnboardingRequest models exist.
      - Auth routes include email/password behavior, GitHub OAuth flow, and SIWE wallet challenge/verify endpoints.
        - Password hashing uses `bcryptjs`.

        ### What is working or substantially present

        - Role-specific frontend forms and profile components are present.
        - Prisma models represent major role profiles and onboarding request data.
        - SIWE-style wallet login is implemented with nonce generation and signature verification flow.
        - JWT tokens are issued for authenticated sessions.

        ### Missing / needs correction

        - **Nonce model verification:** the auth route references a `nonce` Prisma model. If the schema does not define this model in the active branch, wallet auth will fail at runtime. Confirm migrations and generated Prisma client match the route code.
        - **JWT secret naming:** JWT verification/signing uses `IPFS_JWT`, which is semantically confusing because it is acting as the application auth secret. Rename in a future approved code change to a dedicated `JWT_SECRET`/`AUTH_JWT_SECRET` and rotate secrets.
        - **Session security:** define token expiry, refresh flow, logout invalidation, account lockout, password reset rate limits, and secure cookie/session strategy if browser cookies are used.
        - **Input validation:** add server-side Zod/Joi-style validation for all profile and join-request payloads.
        - **Privacy compliance:** add consent tracking, privacy policy versioning, data export/delete workflows, and explicit lawful basis for processing.

        ### Vulnerabilities / analysis

        - **Security:** risk of privilege escalation if role changes are accepted from client payloads without strict server-side checks.
        - **Security:** CORS and rate limiting exist, but authentication and authorization must be consistently enforced route-by-route.
        - **Compliance:** GDPR/CCPA obligations apply to profile, location, contact, wallet, and behavioral data.

        ---

        ## 1.2 Events, ticketing, QR validation, and roster

        - **Features reviewed:** event creation/management, event-ticket table/route, public roster components, event marketplace tie-in.
        - **Corrected status:** 🟠 **In progress / prototype with likely schema-route mismatches.**

        ### What is implemented

        - Event model exists with name, description, date, location, venueName, organizedBy, ticket inventory, ticket price, currency, and NFT/fractional flags.
        - Event route supports list, detail, create, update, and delete operations.
        - Event creation attempts to create a corresponding marketplace item.
        - EventTicket route includes owner/admin listing, manual admin ticket creation, a free-ticket `buy` endpoint, and a validate/redeem endpoint.
        - Frontend event and ticket pages/tables/components exist.

        ### Missing / incorrect in prior report

        The previous report said backend logic was missing. That is no longer accurate. Backend logic exists, but it is not complete and may not run correctly without schema changes.

        ### Critical gaps / missing features

        - 🚨 **Schema mismatch:** ticket route uses fields that are absent from the inspected EventTicket schema:
          - `createdAt` ordering is used, but EventTicket has no `createdAt`.
            - `status === 'REDEEMED'` is checked/updated, but EventTicket has no `status` field.
              - ticket creation in `/buy` omits `tokenId` and `contractAddress`, but schema currently requires both.
              - 🚨 **Event-marketplace relation mismatch:** event ticket purchase code references `event.marketplaceItem`, but the inspected schema does not define a relation from Event to MarketplaceItem.
              - **QR generation is not implemented:** no clear signed QR token, QR payload model, anti-copy validation, or rotating/redeem-once ticket credential exists.
              - **Paid ticketing is blocked:** `/buy` intentionally rejects paid events with `402 PaymentRequired` instead of integrating PayPal/crypto settlement.
              - **Inventory model is coarse:** only `totalTickets` is decremented; ticket tiers, reservations, holds, refunds, transfers, comps, discount codes, and oversell protection are missing.
              - **Roster API needs explicit ownership and publication rules:** artist roster components exist, but public/private fields, verification, search ranking, and booking contact controls should be specified.

              ### Recommended next features

              1. Add EventTicket fields: `status`, `createdAt`, `updatedAt`, `qrCodeHash` or `redeemCodeHash`, `redeemedAt`, `redeemedById`, `purchaseReferenceId`, and nullable on-chain fields where appropriate.
              2. Add a proper purchase state machine: `RESERVED`, `PAYMENT_PENDING`, `PAID`, `ISSUED`, `REDEEMED`, `REFUNDED`, `CANCELLED`.
              3. Use signed, short, non-guessable QR payloads with server-side redemption checks.
              4. Integrate PayPal order capture and crypto payment verification before issuing paid tickets.
              5. Add organizer-only validation scoped to the event’s organizer, not all organizers globally.

              ### Vulnerabilities / analysis

              - **Fraud:** paid-ticket issuance without settlement verification would create direct revenue loss.
              - **Counterfeit risk:** static QR codes can be copied unless validation is server-side, one-time, and signed/hashed.
              - **Race conditions:** concurrent ticket purchases require database transactions and constraints that prevent overselling.

              ---

              ## 1.3 Marketplace

              - **Features reviewed:** Marketplace UI, MarketplaceItem model, marketplace route, approval/rejection notification hooks.
              - **Corrected status:** 🟡 **Implemented scaffold / MVP listing flow; commerce backend incomplete.**

              ### What is implemented

              - MarketplaceItem model exists with seller, price, currency, type, image, status, timestamps, and moderation state.
              - Public route lists only approved items.
              - Authenticated users can create marketplace items.
              - Sellers can update owned items, which resets status to pending.
              - Sellers or admins can delete items.
              - Admin approval and rejection routes exist.
              - Notification hooks exist for submission/approval/rejection.

              ### Missing features

              - **No order model:** product listing exists, but order/cart/checkout/fulfillment/refund/dispute models are not complete.
              - **No payment settlement linkage:** PayPal and wallet infrastructure exist elsewhere, but marketplace purchase settlement is not end-to-end.
              - **No inventory / variants / shipping:** quantity, SKU, delivery method, service scheduling, fulfillment status, tax handling, and digital delivery are missing.
              - **No escrow/dispute integration:** marketplace should connect to escrow or dispute workflows for services/high-value items.
              - **No seller dashboard depth:** basic seller ownership exists, but sales analytics, payout status, cancellation/refund workflows, and tax exports are missing.

              ### Vulnerabilities / analysis

              - **Fraud:** item approval does not equal seller verification or fulfillment assurance.
              - **Consumer protection:** refund policy, cancellation policy, tax invoices, and dispute workflow are required for production commerce.
              - **Moderation:** listing content requires spam/scam detection, prohibited item policy, and image/content review.

              ---

              ## 1.4 Forum and community moderation

              - **Features reviewed:** Forum component, ForumThread model, forum route, moderation service file.
              - **Corrected status:** 🟡 **Implemented scaffold / basic threads; moderation and reply model incomplete.**

              ### What is implemented

              - ForumThread model exists with title, category, content, views, replies count, pin flag, timestamps, and author.
              - Public thread listing exists.
              - Authenticated users can create threads.
              - Authors and admins can delete threads.
              - Frontend forum component exists.

              ### Missing features

              - **No reply/comment model:** `replies` is only a counter in the inspected schema; actual reply records are needed.
              - **No edit route:** users cannot safely correct posts while preserving audit history.
              - **No report/moderation queue:** spam, phishing, hate/harassment, copyright takedowns, and impersonation workflows are missing.
              - **No rate limits per action:** global rate limiting exists, but forum-specific anti-spam controls are needed.
              - **No role-based moderation tooling beyond delete:** admins need pin/unpin, lock, hide, restore, warn, suspend, and audit trail.

              ### Vulnerabilities / analysis

              - **Abuse risk:** public forums attract spam/phishing. Implement link controls, rate limits, reputation gating, user reporting, and moderation queues.
              - **Legal/compliance:** define terms of use, content policy, DMCA/takedown policy, and jurisdiction-specific obligations.

              ---

              # Part 2: Web3, Tokenomics, and On-chain Systems

              ## 2.1 NFT minting and NFT marketplace

              - **Features reviewed:** KalaKrutNFT contract, NFT model, NFT route, blockchain service, contract addresses/ABIs.
              - **Corrected status:** 🟡 **Prototype exists; not production-ready.**

              ### What is implemented

              - Solidity NFT contract exists.
              - NFT Prisma model exists with owner, tokenId, contractAddress, metadataUrl, and fractionalization relation.
              - NFT route exists for CRUD-like backend tracking.
              - Frontend and blockchain service files exist.

              ### Missing features

              - Independent smart-contract audit.
              - Deployment scripts and verified contract-address management per chain/environment.
              - Metadata pinning strategy, IPFS gateway fallback, metadata immutability policy, and content takedown handling.
              - Marketplace order book, bid/ask listings, royalties, fees, settlement, and indexing.
              - Wallet transaction monitoring and reconciliation.

              ### Vulnerabilities / analysis

              - **Extreme smart-contract risk:** NFTs and marketplaces can lose user assets if approvals, transfers, royalties, or marketplace settlement are flawed.
              - **Metadata risk:** centralized or mutable metadata undermines asset integrity.
              - **Compliance:** NFT sales can implicate consumer protection, tax, sanctions/AML, and securities questions depending on marketing and economic rights.

              ---

              ## 2.2 Fractionalization

              - **Features reviewed:** Fractionalizer contract, Fractionalize and FractionalTokenOwner models.
              - **Corrected status:** ❌ **Prototype only; do not launch without legal and audit clearance.**

              ### What is implemented

              - Solidity fractionalization contract exists.
              - Database models exist for fractionalized NFT records and owners.

              ### Missing features

              - Lock/release lifecycle, buyout process, redemption rights, transfer restrictions, investor eligibility, disclosures, cap table/holder reporting, and sanctions checks.
              - Indexer and reconciliation between on-chain token balances and database records.
              - Legal classification and jurisdiction-specific compliance framework.

              ### Vulnerabilities / analysis

              - 🚨 **Securities risk:** fractionalized ownership of valuable assets is likely to be regulated as a security or investment product in many jurisdictions.
              - 🚨 **Asset-loss risk:** a faulty fractionalization lock can permanently trap or misallocate the underlying NFT.

              ---

              ## 2.3 KALA token

              - **Features reviewed:** KalaKrutToken contract, membership/subscription UI references, TokenExchange component, KALA token docs.
              - **Corrected status:** 🟡 **Contract/documentation scaffold; tokenomics and legal approval incomplete.**

              ### What is implemented

              - ERC-20-like Solidity contract exists.
              - Frontend token exchange/membership concepts exist.
              - Token documentation exists.

              ### Missing features

              - Final tokenomics: supply, allocation, vesting, emissions, utility boundaries, treasury policy, governance rights, fee capture, and burn/mint permissions.
              - Legal memo on utility-vs-security design.
              - Market manipulation, insider allocation, lockup, and disclosure policy.
              - Exchange/listing and custody risk controls.

              ### Vulnerabilities / analysis

              - 🚨 **Regulatory risk:** marketing KALA as an investment or profit-sharing instrument can trigger securities laws.
              - **Key risk:** mint/admin/treasury roles must be multisig-controlled and auditable.

              ---

              ## 2.4 Airdrops and incentives

              - **Features reviewed:** token and membership concepts, user/profile/wallet linkage.
              - **Corrected status:** ❌ **Not production-ready; anti-Sybil design missing.**

              ### Missing features

              - Claim contract or off-chain distribution ledger.
              - Eligibility rules, snapshot logic, vesting, clawback policy, and abuse detection.
              - Anti-Sybil mechanism tied to verified accounts, proof-of-personhood, reputation, or payment history.
              - Tax and reporting treatment.

              ### Vulnerabilities / analysis

              - **Sybil attack:** one actor can create many accounts/wallets unless claims are bound to stronger eligibility.
              - **Compliance:** airdrops can have tax, sanctions, consumer-promotion, and securities implications.

              ---

              # Part 3: DAO & Governance

              ## 3.1 DAO governance and proposals

              - **Features reviewed:** DAOProposal/Vote models, DaoGovernance component, KalaKrutGovernor contract, DAO governor/member API files.
              - **Corrected status:** 🟡 **Governance scaffold exists; production governance incomplete.**

              ### What is implemented

              - DAOProposal and Vote database models exist.
              - DAO-related frontend pages and tables exist.
              - Governance smart contract exists.
              - Proposal/vote routes exist in the backend.

              ### Missing features

              - Clear mapping between off-chain proposal records and on-chain governance proposals.
              - Voting power snapshotting, delegation, quorum, timelock, proposal thresholds, veto/emergency process, and execution queue.
              - Treasury spend policy and multisig/timelock controls.
              - Governance attack simulations and monitoring.

              ### Vulnerabilities / analysis

              - **Governance attack:** token concentration, flash-loan style voting, bribery, or compromised admin keys can drain treasury or alter protocol rules.
              - **Data integrity:** off-chain vote records must not be treated as binding on-chain governance unless cryptographically linked.

              ---

              ## 3.2 Specialized contracts: urgent bookings, services, escrow, treasury

              - **Features reviewed:** UrgentBooking model/routes/UI, ServiceAgreement, Escrow, Treasury contracts, Contract/CollabProposal/EscrowContract models.
              - **Corrected status:** 🟡 **Multiple contract and backend scaffolds exist; settlement/legal lifecycle incomplete.**

              ### What is implemented

              - UrgentBooking model and route exist.
              - Contract and CollabProposal models exist.
              - EscrowContract model exists.
              - Solidity contracts for escrow, service agreements, and treasury exist.
              - Frontend components for bookings/contracts/treasury exist.

              ### Missing features

              - Legally enforceable contract template/versioning, signatures, identity verification, cancellation, dispute, arbitration, and refund workflows.
              - Escrow funding/release/refund reconciliation between chain, fiat payments, and database.
              - Treasury role governance and spend execution safeguards.
              - Event-driven notification and audit trail for contract state changes.

              ### Vulnerabilities / analysis

              - **Financial risk:** escrow state in the database must never be trusted unless reconciled with payment processor/on-chain events.
              - **Legal risk:** automatically generated service agreements need jurisdiction-specific review.

              ---

              # Part 4: AI, Lead Intelligence, and Advanced Data

              ## 4.1 Lead generation and LeadGeniusAI

              - **Features reviewed:** Lead, LeadQuery, LeadResult, LeadCollection, LeadFeedback, LeadSyncJob models; leads and lead-query routes; AI routes; ServicesHub LeadGeniusAI UI; MusicBrainz service.
              - **Corrected status:** 🟡 **Partially implemented scaffold; AI route is test-oriented and not production-ready.**

              ### What is implemented

              - Lead intelligence database models exist for leads, queries, results, collections, feedback, and sync jobs.
              - `/api/leads` and `/api/lead-queries` routes exist.
              - AI generate and generate-leads routes exist.
              - ServicesHub includes LeadGeniusAI-related UI.
              - MusicBrainz service exists on the frontend side.

              ### Missing / risky items

              - 🚨 **Public AI endpoints:** AI routes are explicitly marked public for testing and removed auth. Cost-bearing AI endpoints should require authentication, quota, subscription checks, and abuse monitoring before production.
              - **Model dependency mismatch:** the backend route imports `@google/genai`, but the listed root package dependencies do not include it in the inspected package manifest. Confirm server package dependencies or add the dependency in an approved code change.
              - **Lead scoring pipeline incomplete:** LeadResult model exists, but ranking/scoring, feedback learning, scheduled sync execution, and collection workflows need full integration.
              - **MusicBrainz integration:** needs license/attribution compliance, rate limiting, normalization, and backend storage path if generated leads are saved.
              - **Subscription enforcement:** UI references paid access, but backend quota/access checks should enforce it.

              ### Vulnerabilities / analysis

              - **Prompt injection / data leakage:** AI-generated suggestions should not expose private user data or secrets.
              - **Cost abuse:** public AI endpoints can be exploited to run up API bills.
              - **Privacy:** user-generated prompts and lead results may contain personal data; retention, consent, deletion, and lawful basis must be defined.

              ---

              ## 4.2 Knowledge graph services

              - **Features reviewed:** knowledge graph schema/service files, system diagram/documentation references.
              - **Corrected status:** 🟡 **Conceptual/frontend service scaffold; no clear production graph database integration.**

              ### What is implemented

              - Knowledge graph schema/service files exist in the frontend source tree.
              - Documentation references graph-powered insights.

              ### Missing features

              - Graph database selection and provisioning, likely Neo4j, Neptune, or PostgreSQL graph extension strategy.
              - ETL pipeline from Prisma/Postgres into graph representation.
              - Privacy boundaries and tenant-level access controls.
              - Query APIs, caching, observability, and data lineage.

              ### Vulnerabilities / analysis

              - **Data exfiltration risk:** a graph database can reveal sensitive relationships even when individual records appear harmless.
              - **Inference risk:** recommendations and network visualization can expose private associations unless permission-scoped.

              ---

              # Part 5: Core Infrastructure, Database, Email, and Security

              ## 5.1 Cloud Build and IaC

              - **Features reviewed:** `cloudbuild.yaml`, OpenTofu/install scripts, IaC docs, Docker/Firebase/GitHub workflow files.
              - **Corrected status:** 🟡 **Strong foundation, but not “complete.”**

              ### What is implemented

              - Cloud Build configuration exists.
              - OpenTofu/IaC-related documentation and scripts exist.
              - Docker, Firebase, and workflow files exist.

              ### Missing / recommended hardening

              - Branch/environment matrix for dev/staging/prod with explicit secret sets and deployment targets.
              - Automated Prisma migration execution with rollback/runbook safeguards.
              - Least-privilege service account audit for Cloud Build, deploy, runtime, secrets, and database access.
              - Artifact provenance/SBOM/signing policy.
              - Separate sandbox vs production PayPal and wallet/network configuration.

              ### Vulnerabilities / analysis

              - **Supply chain:** dependency installation and build steps should use pinned versions, lockfile enforcement, vulnerability scanning, and artifact attestation.
              - **IAM:** build service accounts often become over-privileged; review roles regularly.

              ---

              ## 5.2 Database and persistence

              - **Features reviewed:** Prisma schema, generated client, Postgres datasource, seed file.
              - **Corrected status:** 🟡 **Substantial schema exists; migration and code alignment need verification.**

              ### What is implemented

              - PostgreSQL Prisma datasource exists.
              - Models cover users, profiles, onboarding, gigs, contracts, DAO, events, tickets, NFTs, fractionalization, escrow, fiat transactions, marketplace, forum, email templates/logs, and lead intelligence.
              - Seed data includes notification/email templates.

              ### Missing / needed

              - Confirm actual migration history matches schema and generated client.
              - Add indexes/constraints for common filters, ownership checks, event ticket lookup, order references, and moderation queues.
              - Add backups, point-in-time recovery, disaster-recovery testing, and data retention policies.
              - Resolve schema-route drift before relying on event ticketing and wallet auth.

              ### Vulnerabilities / analysis

              - **Crown-jewel asset:** database should be private-networked, least-privileged, encrypted, backed up, monitored, and audited.
              - **Data integrity:** financial and ticket records need append-only ledger/audit history instead of only mutable state.

              ---

              ## 5.3 Email services

              - **Features reviewed:** server environment checks, email utility, notification service, email templates/logs.
              - **Corrected status:** 🟠 **SendGrid-oriented implementation; Mailtrap migration not complete in inspected code.**

              ### Correction to prior report

              The prior report said the system was executing a planned migration from SendGrid to Mailtrap. In the inspected backend, critical environment variables still include `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL`, and email/notification code remains SendGrid-oriented. Therefore the accurate status is: **SendGrid currently appears to be the configured provider; Mailtrap migration is either not started in this branch or incomplete.**

              ### What is implemented

              - EmailTemplate and EmailLog models exist.
              - Notification service and email utility files exist.
              - Seeded email templates include onboarding, LeadGeniusAI subscription, roster, DAO membership, PayPal, wallet, event, NFT, contract, and marketplace events.

              ### Missing features

              - Provider abstraction so SendGrid/Mailtrap can be swapped by configuration.
              - Bounce/complaint webhook handling.
              - Retry queue, dead-letter queue, deliverability monitoring, and rate limits.
              - Secret-manager backed API keys instead of build-time/plain env management.

              ### Vulnerabilities / analysis

              - **Reputation damage:** leaked mail API keys can send phishing/spam from the project identity.
              - **Privacy:** email logs should avoid storing sensitive body content unless necessary and retention-controlled.

              ---

              ## 5.4 Secrets management and infrastructure security

              - **Features reviewed:** environment variable usage, `.env.example`, Cloud Build substitutions, auth/AI/IPFS/payment variables.
              - **Corrected status:** 🟡 **Environment-variable based setup exists; formal secrets management still needed.**

              ### What is implemented

              - Runtime checks fail fast if key environment variables are missing.
              - Configuration uses environment variables for secrets and external services.

              ### Missing features

              - Google Secret Manager or equivalent as the source of truth.
              - Rotation schedule and emergency revocation runbook.
              - Secret scanning in CI and pre-commit.
              - Separate secrets for local/dev/staging/prod.
              - Avoid semantically overloaded secrets such as `IPFS_JWT` for auth tokens.

              ### Vulnerabilities / analysis

              - 🚨 **Never commit secrets.** The repository contains files with names suggesting API keys or captured responses. These must be inspected by maintainers and removed/rotated if they contain real secrets or sensitive payloads.
              - **Least privilege:** each service should have only the secrets and IAM permissions it actually needs.

              ---

              # Part 6: Cross-cutting Required Improvements

              ## 6.1 Testing and quality gates

              ### Current picture

              - Frontend build and lint scripts exist.
              - Hardhat test script exists.
              - Deployment-related test files exist.
              - Many feature areas lack clear end-to-end integration tests.

              ### Required additions

              1. API tests for auth, onboarding, events, ticket purchase, marketplace moderation, forum posting, leads, and notifications.
              2. Contract tests for token, NFT, ticket, escrow, treasury, governor, service agreement, and fractionalizer behavior.
              3. E2E tests for login, profile creation, event creation, ticket purchase/validation, marketplace listing approval, lead generation, and admin flows.
              4. Database migration tests against a clean Postgres instance.
              5. Security tests for authorization boundaries and forbidden role changes.

              ## 6.2 Observability

              Add structured logs, request IDs, audit logs, metrics, tracing, and dashboards for:

              - Auth failures and suspicious wallet login attempts.
              - Payment order creation/capture/refund/webhook events.
              - Ticket inventory and redemption anomalies.
              - Marketplace moderation queues.
              - AI route usage/cost/quota.
              - Email send failures/bounces.
              - Smart-contract event indexing and reconciliation drift.

              ## 6.3 Compliance and policy artifacts

              Before production launch, prepare:

              - Privacy policy and terms of service.
              - Cookie policy and consent handling if tracking is added.
              - Refund/cancellation policy.
              - Marketplace seller policy and prohibited items/services policy.
              - Community guidelines and moderation policy.
              - DMCA/takedown workflow.
              - KYC/AML/sanctions policy for crypto, NFT, DAO, token, escrow, and marketplace flows where applicable.
              - Token/NFT/fractionalization legal memoranda.

              ---

              # Part 7: Prioritized Roadmap

              ## Phase 0: Stabilize branch before adding new features

              1. Resolve Prisma schema-route mismatches for EventTicket, Event-Marketplace relationship, Nonce, and any generated client drift.
              2. Run clean install/build/lint/test against a fresh environment.
              3. Remove or quarantine any files that may contain secrets or sensitive captured responses; rotate exposed keys if real.
              4. Restore CSRF strategy or explicitly document bearer-token-only threat model.
              5. Require auth/subscription/quota on AI endpoints.

              ## Phase 1: MVP production readiness

              1. Complete paid ticketing with PayPal capture verification and crypto payment reconciliation.
              2. Implement signed QR ticket generation and redemption.
              3. Add marketplace orders, payments, refunds, and disputes.
              4. Add forum replies, reporting, moderation queue, and anti-spam rate limits.
              5. Add email provider abstraction and complete SendGrid/Mailtrap decision.
              6. Add test coverage for critical user journeys.

              ## Phase 2: Web3 beta with safeguards

              1. Audit and deploy contracts to testnet only.
              2. Add event indexing and database reconciliation.
              3. Add multisig/timelock controls for privileged roles.
              4. Keep KALA, fractionalization, and DAO execution disabled for real value until legal/audit approval.

              ## Phase 3: Advanced intelligence and graph features

              1. Move LeadGeniusAI behind authenticated subscriptions and quotas.
              2. Implement lead scoring, feedback loops, and scheduled sync jobs.
              3. Add data-source attribution/license tracking.
              4. Build graph ETL and permission-scoped graph APIs.

              ---

              # Corrected Feature Matrix

              | Area | Previous status | Corrected status | Key reason |
              |---|---:|---:|---|
              | Onboarding & profiles | ✅ Working | 🟡 MVP scaffold | Forms/models/auth exist; validation, privacy, session hardening still needed. |
              | Dual login | ✅ Working | 🟡 Implemented scaffold | Email/password and wallet routes exist; nonce/schema/session hardening must be verified. |
              | Events | ❌ Backend missing | 🟠 In progress | Event CRUD exists; ticket/payment/schema gaps remain. |
              | Ticketing | ❌ Backend missing | 🟠 In progress / mismatch | Ticket route exists but references missing schema fields. |
              | QR validation | ❌ Missing | ❌ Not ready | Validate endpoint exists but no QR credential model/generation. |
              | Marketplace | ❌ Partially implemented | 🟡 Listing MVP | Listing/moderation routes exist; orders/payments/inventory missing. |
              | Forum | ❌ Partially implemented | 🟡 Basic threads | Thread route/model exists; replies/moderation incomplete. |
              | NFT minting | ❌ Partially implemented | 🟡 Prototype | Contract/model/route exist; audit/indexing/marketplace incomplete. |
              | Fractionalization | ❌ Partially implemented | ❌ Prototype only | Contract/model exist; legal/audit/compliance major blocker. |
              | KALA token | ❌ Partially implemented | 🟡 Contract scaffold | Contract exists; tokenomics/legal/control model incomplete. |
              | Airdrops | ❌ Partially implemented | ❌ Not ready | Anti-Sybil and claim/distribution system missing. |
              | DAO governance | ❌ Partially implemented | 🟡 Scaffold | DB/routes/UI/contracts exist; on/off-chain governance not complete. |
              | LeadGeniusAI | ❌ Partially implemented | 🟡 Scaffold | Models/routes/UI/AI route exist; public test route and pipeline gaps remain. |
              | Knowledge graph | ❌ Partially implemented | 🟡 Conceptual scaffold | Schema/service files exist; no production graph DB/pipeline. |
              | Cloud Build & IaC | ✅ Working | 🟡 Strong foundation | IaC exists; least privilege, secrets, migration, rollback still needed. |
              | Database | ✅ Working | 🟡 Substantial schema | Schema broad, but migration/runtime alignment must be verified. |
              | Email | ⌛ Mailtrap migration | 🟠 SendGrid-oriented | Current backend still requires SendGrid env vars. |
              | Secrets management | ✅ Working | 🟡 Env-based only | Needs secret manager, scanning, rotation, and environment separation. |

              ---

              ## Final Recommendation

              Treat the branch as a broad **platform scaffold with several MVP-ready slices**, not as a production-complete portal. The immediate next work should not be more feature expansion; it should be stabilization: reconcile schema and routes, lock down public/cost-bearing endpoints, complete payment/ticket issuance correctness, add moderation and order models, formalize secrets/IAM, and add automated tests. Once those foundations pass cleanly, Web3, DAO, token, NFT, and fractionalization features should proceed only through testnet, audit, and legal gates.
              