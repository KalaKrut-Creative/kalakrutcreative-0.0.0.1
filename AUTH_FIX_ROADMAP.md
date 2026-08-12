
# Roadmap: Fixing Portal-Wide Authentication Issues

## 1. The Core Issue

The portal is currently experiencing several critical issues, including:
- **Data Leaks:** New users can see sensitive data belonging to the admin account (e.g., AI lead queries).
- **Profile Data Loss:** Artist profile information is being overwritten during the admin approval process.
- **API Failures:** Key features like PayPal payments and the BookingHub are failing with authentication-related errors.

The root cause of all these problems is a single, systemic issue: a fragile and insecure authentication mechanism. The application's main authentication middleware has a dangerous fallback that assigns a hardcoded admin user ID to any user who is not properly authenticated.

**Current Insecure Code (`server/src/index.js`):**
```javascript
//...
} else if (process.env.USE_HARDCODED_USER === 'true') {
    req.user = { id: 'cmslyva7w0000nxp5yci83rod' }; // Hardcoded admin user ID
    req.userId = 'cmslyva7w0000nxp5yci83rod';
    console.log('✅ [AUTH] Using hardcoded user for testing.');
}
next();
//...
```
This means any unauthenticated session automatically gains admin privileges, leading to the observed data leaks and instability.

## 2. The Solution: A Phased Approach

We will fix this with a three-phase plan that prioritizes security and stability without breaking existing functionality that depends on the hardcoded user for testing (specifically, AI Lead Generation).

---

### **Phase 1: Containment & Hardening**

**Goal:** Immediately stop the data leaks by isolating the hardcoded user and securing the main authentication flow.

*   **Step 1.1: Isolate the Hardcoded User for the AI Service**
    *   **Action:** We will remove the hardcoded fallback from the global `authenticateJWT` middleware. We will create a new, separate middleware called `authenticateAIService` that is applied *only* to the AI-related routes. This new middleware will use a dedicated API key (`AI_SERVICE_API_KEY`) to authenticate requests for the AI features, preserving their functionality.

    *   **Code Fix (`server/src/index.js`):**
        ```javascript
        // 1. Harden the main authentication middleware
        const authenticateJWT = async (req, res, next) => {
          const authHeader = req.headers.authorization;
          if (authHeader && authHeader.startsWith('Bearer ')) {
            // ... (JWT verification logic remains the same)
          }
          // The insecure "else if" block is REMOVED.
          next();
        };

        // 2. Create a new, isolated middleware for the AI service
        const authenticateAIService = (req, res, next) => {
          const apiKey = req.headers['x-api-key'];
          if (apiKey && apiKey === process.env.AI_SERVICE_API_KEY) {
            // AI service is authenticated, assign the service user ID
            req.user = { id: 'cmslyva7w0000nxp5yci83rod', role: 'SERVICE' };
            req.userId = 'cmslyva7w0000nxp5yci83rod';
            return next();
          }
          // If no valid API key, reject the request
          return res.status(401).json({ error: 'AI Service: Invalid or missing API Key.' });
        };

        // 3. Apply the middleware specifically
        app.use('/api/ai', authenticateAIService, aiRouter);
        ```

*   **Step 1.2: Secure the Lead Queries API**
    *   **Action:** Now that the main authentication is secure, we will fix the data leak in `lead-queries.js`. We will replace the function that hardcoded the admin ID with a proper authentication check that ensures users can only see their own queries.
    *   **Code Fix (`server/src/routes/lead-queries.js`):**
        ```javascript
        // 1. REMOVE the insecure getUserId function
        /*
        const getUserId = (req) => {
          return 'cmslyva7w0000nxp5yci83rod';
        };
        */

        // 2. ADD a proper authentication middleware
        const ensureAuthenticated = (req, res, next) => {
          if (!req.user || !req.user.id) {
            return res.status(401).json({ message: 'Unauthorized' });
          }
          req.userId = req.user.id;
          next();
        };

        // 3. APPLY the middleware to all routes in the file
        router.get('/', ensureAuthenticated, async (req, res) => {
          const queries = await prisma.leadQuery.findMany({
            where: { userId: req.userId }, // This now correctly uses the logged-in user's ID
            // ...
          });
          res.status(200).json(queries);
        });
        ```

---

### **Phase 2: Repair and Restore**

**Goal:** Fix the bugs that were caused by the faulty authentication system.

*   **Step 2.1: Fix Profile Data Loss on User Approval**
    *   **Action:** We will correct the logic in the admin approval workflow. Instead of merging new users with a mock profile, we will ensure that the data from the original `JoinRequest` is correctly transferred to the newly created `User` and `ArtistProfile`.
    *   **Location:** The fix will likely be in `src/oldApp.tsx` or a related admin component, changing the `onApprove` logic for a join request.

*   **Step 2.2: Stabilize Dependent APIs (PayPal, BookingHub)**
    *   **Action:** The authentication errors in these APIs are direct symptoms of the global authentication middleware failing. By completing Phase 1, these APIs will start receiving proper user context (or correctly failing for unauthenticated users), which will resolve the `Cannot read properties of undefined` and `Client Authentication failed` errors. No specific code changes are expected here; the fix is systemic.

---

### **Phase 3: Long-Term Health**

**Goal:** Remove technical debt and ensure the long-term security of the platform.

*   **Step 3.1: Refactor AI Lead Generation**
    *   **Action:** We will refactor the frontend components that use the AI lead generation feature to pass the `AI_SERVICE_API_KEY` in the request headers. This will complete the transition to a proper service account model.
*   **Step 3.2: Comprehensive Security Audit**
    *   **Action:** Once the system is stable, we will conduct a full review of all authenticated routes to ensure they have the correct `requireAuth` and `requireRole` middleware applied, eliminating any other potential security gaps.

