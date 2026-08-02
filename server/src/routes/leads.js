const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// A. NEW: CONTEXT-AWARE AUTHENTICATION & AUTHORIZATION MIDDLEWARE
const resolveUserContext = async (req, res, next) => {
  // Case 1: A user is properly logged in via JWT.
  if (req.user && req.user.id) {
    req.userId = req.user.id;
    console.log(`[AUTH-LEAD] Authenticated as USER: ${req.userId}`);
    return next();
  }

  // Case 2: The AI service is making a request via API Key.
  const apiKey = req.headers['x-api-key'];
  if (apiKey && apiKey === process.env.GEMINI_API_KEY) {
    const adminUserId = 'cmrwzvvck0000xqtq8zi4osnt';
    req.userId = adminUserId;
    req.user = { id: adminUserId, role: 'ADMIN' }; // Use ADMIN role to grant full access
    console.log(`[AUTH-LEAD] Authenticated as AI SERVICE (ADMIN)`);
    return next();
  }

  // Case 3: No valid authentication method found.
  console.log('[AUTH-LEAD] Unauthorized. No valid JWT or API Key provided.');
  return res.status(401).json({ message: 'Unauthorized: A valid user session or API key is required.' });
};

// B. UPDATED: Apply the new middleware to all routes
router.use(resolveUserContext);

router.get('/', async (req, res) => {
  try {
    // C. NEW: Role-based data fetching
    const whereClause = req.user.role === 'ADMIN' 
      ? {} 
      : { ownerId: req.userId };

    const leads = await prisma.lead.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(leads);
  } catch (error) {
    console.error('[Leads Route] Failed to fetch leads:', error);
    res.status(500).json({ message: 'An internal error occurred while fetching leads.' });
  }
});

router.post('/', async (req, res) => {
  const { prompt, results } = req.body;
  // D. CORRECTED: userId is now reliably provided by resolveUserContext
  if (prompt && Array.isArray(results)) {
    return saveAiSearchResult(req, res, req.userId, prompt, results);
  } else {
    return saveSingleLead(req, res, req.userId, req.body);
  }
});

async function saveSingleLead(req, res, userId, leadData) {
  const { name, bio, status, email, phone, website, source, query } = leadData;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ message: 'Lead name is required.' });
  }

  try {
    const newLead = await prisma.lead.create({
      data: {
        name: name.trim(),
        bio: bio || null,
        status: status || 'NEW',
        email: email || null,
        phone: phone || null,
        website: website || null,
        source: source || 'MANUAL',
        query: query || null,
        results: {},
        owner: { connect: { id: userId } }
      },
    });
    res.status(201).json(newLead);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists for this user.` });
    }
    console.error('[Leads Route] Failed to create lead:', error);
    res.status(500).json({ message: 'Failed to create lead', error: error.message });
  }
}

async function saveAiSearchResult(req, res, userId, prompt, results) {
  try {
    const transaction = await prisma.$transaction(async (tx) => {
      const leadQuery = await tx.leadQuery.create({
        data: { prompt, userId },
      });

      for (const result of results) {
        if (!result.name || typeof result.name !== 'string') continue;

        const leadName = result.name.trim();
        await tx.lead.upsert({
          where: { ownerId_name: { ownerId: userId, name: leadName } },
          update: { bio: result.reason, updatedAt: new Date() },
          create: {
            name: leadName,
            bio: result.reason || null,
            status: 'NEW',
            source: 'AI_GENERATED',
            query: prompt,
            results: {},
            owner: { connect: { id: userId } }
          },
        });
      }
      
      return { queryId: leadQuery.id, leadCount: results.length };
    });

    res.status(201).json({
      message: `Successfully saved query and ${transaction.leadCount} results.`,
      queryId: transaction.queryId,
    });

  } catch (error) {
    console.error('[Leads Route] Failed to save AI search result:', error);
    res.status(500).json({ message: 'An internal server error occurred during AI lead saving', error: error.message });
  }
}

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, bio, status, email, phone, website } = req.body;

  try {
    const leadToUpdate = await prisma.lead.findUnique({ where: { id: id } });

    if (!leadToUpdate) {
      return res.status(404).json({ message: 'Lead not found.' });
    }

    // E. NEW: Role-based authorization for edits
    if (req.user.role !== 'ADMIN' && leadToUpdate.ownerId !== req.userId) {
      return res.status(403).json({ message: 'Permission denied. You can only edit your own leads.' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id: id },
      data: { name: name.trim(), bio, status, email, phone, website, updatedAt: new Date() },
    });
    res.status(200).json(updatedLead);

  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists for this user.` });
    }
    console.error(`[Leads Route] Failed to update lead ${id}:`, error);
    res.status(500).json({ message: 'Failed to update lead', error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const leadToDelete = await prisma.lead.findUnique({ where: { id: id } });

    if (!leadToDelete) {
      return res.status(404).json({ message: 'Lead not found.' });
    }

    // F. NEW: Role-based authorization for deletes
    if (req.user.role !== 'ADMIN' && leadToDelete.ownerId !== req.userId) {
      return res.status(403).json({ message: 'Permission denied. You can only delete your own leads.' });
    }

    await prisma.lead.delete({ where: { id: id } });
    res.status(204).send();

  } catch (error) {
    console.error(`[Leads Route] Failed to delete lead ${id}:`, error);
    res.status(500).json({ message: 'Failed to delete lead', error: error.message });
  }
});

module.exports = router;
