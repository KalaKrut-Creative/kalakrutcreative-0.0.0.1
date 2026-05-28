const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { GoogleGenAI } = require('@google/genai');

const prisma = new PrismaClient();
const router = express.Router();

// --- Gemini AI Configuration ---
const API_KEY = process.env.GEMINI_API_KEY;

// --- AI Lead Generation Service ---
const generateLeadsWithAI = async (prompt) => {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY is not set in the environment variables.');
  }
  try {
    const genAI = new GoogleGenAI({ apiKey: API_KEY });
    const result = await genAI.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const text = result.candidates[0].content.parts[0].text;

    const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanJson);

  } catch (error) {
    console.error('AI Generation Error (Gemini) in generateLeadsWithAI:', error);
    throw error;
  }
};

/**
 * @swagger
 * /api/leadgen/generate-ai-leads:
 *   post:
 *     summary: Generate new leads using AI (Gemini) based on a prompt
 *     tags: [LeadIntelligence]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *                 description: The user's query for the AI to generate leads.
 *                 example: "Find me three up-and-coming indie rock bands in the Brooklyn area."
 *     responses:
 *       200:
 *         description: A list of AI-generated leads.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Lead'
 *       500:
 *         description: Internal server error or AI generation failed.
 */
router.post('/generate-ai-leads', async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  const aiPrompt = `Act as a music industry expert booking agent. Based on the following query, generate a list of 3 potential leads. The leads can be venues, festivals, record labels, or other artists.\nQuery: "${prompt}"\nFor each lead, provide an id, name, and a brief 1-2 sentence 'reason' of why they are a good fit. The 'reason' should be compelling and concise.\nReturn the data as a valid JSON array of objects with the keys: id, name, reason. The id should be a short, URL-friendly slug (e.g., 'venue-the-fillmore'). Do not include any other text, markdown, or explanations outside of the JSON itself.`;

  try {
    const leads = await generateLeadsWithAI(aiPrompt);
    res.json(leads);
  } catch (error) {
    console.error('AI lead generation failed:', error);
    res.status(500).json({ 
      error: 'Failed to generate leads from AI.',
    });
  }
});

router.post('/query', async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { name: { contains: prompt, mode: 'insensitive' } },
          { email: { contains: prompt, mode: 'insensitive' } },
          { artistProfile: { artistName: { contains: prompt, mode: 'insensitive' } } },
        ],
      },
      include: {
        artistProfile: true,
      },
      take: 20,
    });

    const leads = users.map(user => ({
      id: user.id,
      name: user.artistProfile?.artistName || user.name,
      summary: `Internal database match for user "${user.name}".`
    }));

    res.json(leads);
  } catch (error) {
    console.error('Database lead query failed:', error);
    res.status(500).json({ error: 'Internal server error during database search' });
  }
});

module.exports = router;
