const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

// UNIFIED FIX: The local, conflicting resolveUserContext middleware has been removed.
// All routes now rely on the global req.user object set by the main authentication middleware.

// ADDITIVE: Define a simple middleware to protect all routes in this file.
const requireAuth = (req, res, next) => {
  if (req.user && req.user.id) {
    return next();
  }
  res.status(401).json({ message: 'Unauthorized: A valid user session is required.' });
};
router.use(requireAuth); // Apply to all routes.

router.get('/', async (req, res) => {
  try {
    // CORRECTED: The whereClause now correctly uses the globally-provided req.user object.
    const whereClause = req.user.role === 'ADMIN' 
      ? {} 
      : { ownerId: req.user.id };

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
  // CORRECTED: The userId is now correctly and reliably sourced from req.user.id.
  if (prompt && Array.isArray(results)) {
    return saveAiSearchResult(req, res, req.user.id, prompt, results);
  } else {
    return saveSingleLead(req, res, req.user.id, req.body);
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

    // CORRECTED: Authorization logic now correctly uses the globally-provided req.user object.
    if (req.user.role !== 'ADMIN' && leadToUpdate.ownerId !== req.user.id) {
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

    // CORRECTED: Authorization logic now correctly uses the globally-provided req.user object.
    if (req.user.role !== 'ADMIN' && leadToDelete.ownerId !== req.user.id) {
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
