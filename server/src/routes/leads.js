const { Router } = require('express');
const { getPrisma } = require('../db.js');

const router = Router();
const prisma = getPrisma();

const getUserId = (req) => {
  return 'clv0ts89q0000827m5g6e8b2b';
};

router.get('/', async (req, res) => {
  const userId = getUserId(req);
  try {
    const leads = await prisma.lead.findMany({
      where: { userId: userId },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json(leads);
  } catch (error) {
    console.error('Failed to fetch leads:', error);
    res.status(500).json({ message: 'Failed to fetch leads' });
  }
});

/**
 * POST /api/leads
 * THE DEFINITIVE FIX: This router now correctly distinguishes between a batch
 * AI result save and a single lead save. This resolves the "Argument 'result' is missing" error.
 */
router.post('/', async (req, res) => {
  const { prompt, results } = req.body;
  const userId = getUserId(req);

  // This correctly routes the initial AI search, which includes a `results` array.
  if (prompt && Array.isArray(results)) {
    return saveAiSearchResult(req, res, userId, prompt, results);
  }
  
  // All other POSTs are for a single lead (Manual, Add from AI, Add from MusicBrainz).
  // This path does not require or look for a `results` array, fixing the error.
  return saveSingleLead(req, res, userId, req.body);
});

/**
 * Handles saving a single lead. Fixes the 'query is missing' error as a preventative measure.
 */
async function saveSingleLead(req, res, userId, leadData) {
  const { name, bio, status, email, phone, website, source, query } = leadData;

  if (!name) {
    return res.status(400).json({ message: 'Lead name is required.' });
  }

  try {
    const newLead = await prisma.lead.create({
      data: {
        name,
        bio: bio || null,
        status: status || 'NEW',
        email,
        phone,
        website,
        source: source || 'MANUAL', // Provide default to satisfy schema
        query: query || 'N/A',      // Provide default to satisfy schema
        userId: userId,
      },
    });
    res.status(201).json(newLead);
  } catch (error) {
    console.error('Failed to create lead:', error);
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists.` });
    }
    res.status(500).json({ message: 'Failed to create lead' });
  }
}

/**
 * UNCHANGED: This function for saving a batch of AI results is correct for its
 * purpose and is now correctly routed to ONLY run for initial AI searches.
 */
async function saveAiSearchResult(req, res, userId, prompt, results) {
  try {
    const transaction = await prisma.$transaction(async (tx) => {
      const leadQuery = await tx.leadQuery.create({
        data: { prompt, userId },
      });

      const savedLeads = [];
      for (const result of results) {
        if (!result.name) continue;
        const lead = await tx.lead.upsert({
          where: { userId_name: { userId: userId, name: result.name } },
          update: { bio: result.reason, updatedAt: new Date() },
          create: {
            name: result.name,
            bio: result.reason,
            status: 'NEW',
            source: 'AI_GENERATED',
            query: prompt,
            userId: userId,
          },
        });
        savedLeads.push(lead);
      }
      return { leadQuery, leadCount: savedLeads.length };
    });

    res.status(201).json({
      message: `Successfully saved query and ${transaction.leadCount} results.`,
      queryId: transaction.leadQuery.id,
    });
  } catch (error) {
    console.error('Failed to save AI search result:', error);
    res.status(500).json({ message: 'An internal server error occurred during AI result saving.' });
  }
}

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = getUserId(req);
  const { name, bio, status, email, phone, website } = req.body;

  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    const leadToUpdate = await prisma.lead.findFirst({
      where: { id: id, userId: userId },
    });

    if (!leadToUpdate) {
      return res.status(404).json({ message: 'Lead not found or permission denied.' });
    }

    const updatedLead = await prisma.lead.update({
      where: { id: id },
      data: { name, bio, status, email, phone, website, updatedAt: new Date() },
    });
    res.status(200).json(updatedLead);
  } catch (error) {
    console.error(`Failed to update lead with id ${id}:`, error);
    if (error.code === 'P2002') {
      return res.status(409).json({ message: `A lead with the name "${name}" already exists.` });
    }
    res.status(500).json({ message: 'Failed to update lead' });
  }
});

router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  const userId = getUserId(req);

  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    const leadToDelete = await prisma.lead.findFirst({
      where: { id: id, userId: userId },
    });

    if (!leadToDelete) {
      return res.status(404).json({ message: 'Lead not found or permission denied.' });
    }

    await prisma.lead.delete({ where: { id: id } });
    res.status(204).send(); // No Content
  } catch (error) {
    console.error(`Failed to delete lead with id ${id}:`, error);
    res.status(500).json({ message: 'Failed to delete lead' });
  }
});

module.exports = router;
