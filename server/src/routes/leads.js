const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// The flawed getUserId function has been REMOVED.
// We now securely extract the user ID from the authenticated request (`req.user.id`).

// Middleware to check for authenticated user
const ensureAuthenticated = (req, res, next) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized: You must be logged in to perform this action.' });
  }
  // Attach userId to the request for subsequent handlers
  req.userId = userId;
  next();
};

/**
 * GET /api/leads
 * Fetches leads for the authenticated user.
 */
router.get('/', ensureAuthenticated, async (req, res) => {
  try {
    const leads = await prisma.lead.findMany({
      where: { ownerId: req.userId },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(leads);
  } catch (error) {
    console.error('[Leads Route] Failed to fetch leads:', error);
    res.status(500).json({ message: 'An internal error occurred while fetching leads.' });
  }
});

/**
 * POST /api/leads
 * Creates a new lead (or batch of leads) for the authenticated user.
 */
router.post('/', ensureAuthenticated, async (req, res) => {
  const { prompt, results } = req.body;

  // Route to the correct handler based on the payload
  if (prompt && Array.isArray(results)) {
    return saveAiSearchResult(req, res, req.userId, prompt, results);
  } else {
    return saveSingleLead(req, res, req.userId, req.body);
  }
});

/**
 * Handles single lead creation. Now requires a valid userId.
 */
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
        results: [], // Correctly initialize the results array
        owner: { 
          connect: { id: userId } 
        }
      },
    });
    res.status(201).json(newLead);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists.` });
    }
    console.error('[Leads Route] Failed to create lead:', error);
    res.status(500).json({ message: 'Failed to create lead', error: error.message });
  }
}

/**
 * Handles batch creation of AI-generated leads. Now requires a valid userId.
 */
async function saveAiSearchResult(req, res, userId, prompt, results) {
  try {
    const transaction = await prisma.$transaction(async (tx) => {
      const leadQuery = await tx.leadQuery.create({
        data: { prompt, userId },
      });

      for (const result of results) {
        if (!result.name || typeof result.name !== 'string') continue;

        const leadName = result.name.trim();
        // SURGICAL FIX: The `create` block now includes the `status` and `results` fields.
        // This was a critical omission that has been corrected.
        await tx.lead.upsert({
          where: { ownerId_name: { ownerId: userId, name: leadName } },
          update: { 
            bio: result.reason, 
            updatedAt: new Date() 
          },
          create: {
            name: leadName,
            bio: result.reason || null,
            status: 'NEW', // RESTORED: The default status is critical.
            source: 'AI_GENERATED',
            query: prompt,
            results: [], // RESTORED: The results field must be initialized.
            owner: { 
              connect: { id: userId } 
            }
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

/**
 * PUT /api/leads/:id
 * Updates a lead owned by the authenticated user.
 */
router.put('/:id', ensureAuthenticated, async (req, res) => {
  const { id } = req.params;
  const { name, bio, status, email, phone, website } = req.body;

  try {
    const leadToUpdate = await prisma.lead.findFirst({
      where: { id: id, ownerId: req.userId },
    });

    if (!leadToUpdate) {
      return res.status(404).json({ message: 'Lead not found or you do not have permission to edit it.' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id: id },
      data: { 
        name: name.trim(), bio, status, email, phone, website, 
        updatedAt: new Date() 
      },
    });
    res.status(200).json(updatedLead);

  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists.` });
    }
    console.error(`[Leads Route] Failed to update lead ${id}:`, error);
    res.status(500).json({ message: 'Failed to update lead', error: error.message });
  }
});

/**
 * DELETE /api/leads/:id
 * Deletes a lead owned by the authenticated user.
 */
router.delete('/:id', ensureAuthenticated, async (req, res) => {
  const { id } = req.params;

  try {
    const leadToDelete = await prisma.lead.findFirst({
      where: { id: id, ownerId: req.userId },
    });

    if (!leadToDelete) {
      return res.status(404).json({ message: 'Lead not found or you do not have permission to delete it.' });
    }

    await prisma.lead.delete({ where: { id: id } });
    res.status(204).send();

  } catch (error) {
    console.error(`[Leads Route] Failed to delete lead ${id}:`, error);
    res.status(500).json({ message: 'Failed to delete lead', error: error.message });
  }
});

module.exports = router;
