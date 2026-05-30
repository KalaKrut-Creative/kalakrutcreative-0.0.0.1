const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { GoogleGenAI } = require('@google/genai');

const prisma = new PrismaClient();
const router = express.Router();

const API_KEY = process.env.GEMINI_API_KEY;

// --- AI Lead Generation Service ---
const generateLeadsWithAI = async (prompt) => {
  if (!API_KEY) {
    console.error('❌ [LeadGen] GEMINI_API_KEY is not set.');
    throw new Error('GEMINI_API_KEY is not set in the environment variables.');
  }

  try {
    console.log('🔄 [LeadGen] Initializing GoogleGenAI for lead generation...');
    const genAI = new GoogleGenAI({ apiKey: API_KEY });
    
    console.log('🔄 [LeadGen] Calling generateContent with model: gemini-3.5-flash');
    const result = await genAI.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt, // Simplified: pass string directly
    });

    console.log('📦 [LeadGen] Received result from Gemini');

    // Extract text using the correct method for @google/genai v2.6.0
    let text;
    if (typeof result.text === 'function') {
      text = result.text();
    } else if (result.text && typeof result.text === 'string') {
      text = result.text;
    } else {
      console.error('❌ [LeadGen] Unexpected result structure:', JSON.stringify(result, null, 2));
      throw new Error('Could not extract text from Gemini response');
    }

    if (!text) {
      console.error('❌ [LeadGen] No text in Gemini response');
      throw new Error('Gemini returned empty response');
    }

    console.log('🔍 [LeadGen] Raw Gemini response (first 300 chars):', text.substring(0, 300));

    // Clean markdown code fences
    const cleanJson = text
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();

    console.log('🔍 [LeadGen] Cleaned JSON (first 300 chars):', cleanJson.substring(0, 300));

    // Parse JSON
    const parsed = JSON.parse(cleanJson);
    console.log('✅ [LeadGen] Successfully parsed JSON, count:', Array.isArray(parsed) ? parsed.length : 'not-array');

    return parsed;

  } catch (error) {
    console.error('💥 [LeadGen] Error in generateLeadsWithAI:', {
      message: error?.message,
      isJsonError: error instanceof SyntaxError,
      code: error?.code
    });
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
  // SAFE DEBUGGING: Log headers and body immediately.
  console.log('--- LeadGen Route Entry ---');
  console.log('Request Headers:', req.headers);
  console.log('Request Body (raw):', req.body);
  console.log('--- End LeadGen Route Entry ---');

  const { prompt } = req.body;

  console.log('📨 [LeadGen Route] Received request with prompt length:', prompt?.length || 0);

  if (!prompt) {
    return res.status(400).json({ 
      error: 'Prompt is required',
      details: 'Please provide a prompt in the request body'
    });
  }

  const aiPrompt = `Act as a music industry expert booking agent. Based on the following query, generate a list of exactly 3 potential leads. The leads can be venues, festivals, record labels, or artists. Return ONLY a valid JSON array with objects containing "id" (string), "name" (string), and "reason" (string) fields. Query: ${prompt}`;

  try {
    console.log('🔄 [LeadGen Route] Calling AI service...');
    const leads = await generateLeadsWithAI(aiPrompt);
    
    console.log('📊 [LeadGen Route] Received response, validating...');

    // Validate it's an array
    if (!Array.isArray(leads)) {
      console.error('❌ [LeadGen Route] Response is not an array:', typeof leads);
      return res.status(500).json({ 
        error: 'Invalid AI response format',
        details: `Expected array but got ${typeof leads}`
      });
    }

    // Validate array items
    const validLeads = leads.filter(lead => lead.id && lead.name && lead.reason);
    console.log('✅ [LeadGen Route] Valid leads:', validLeads.length, '/', leads.length);

    if (validLeads.length === 0) {
      console.warn('⚠️ [LeadGen Route] No valid leads in response');
      return res.status(500).json({ 
        error: 'No valid leads generated',
        details: 'The AI generated a response but no items had required fields'
      });
    }

    console.log('✨ [LeadGen Route] Returning', validLeads.length, 'leads');
    res.set('Content-Type', 'application/json');
    res.json(validLeads);

  } catch (error) {
    console.error('💥 [LeadGen Route] Error:', {
      message: error?.message,
      isJsonError: error instanceof SyntaxError,
      type: error?.constructor?.name
    });

    const statusCode = error instanceof SyntaxError ? 400 : 500;

    res.status(statusCode).json({ 
      error: 'Failed to generate or parse AI response from Gemini.',
      details: error?.message || 'Unknown error'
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
      include: { artistProfile: true },
      take: 20,
    });

    const leads = users.map(user => ({
      id: user.id,
      name: user.artistProfile?.artistName || user.name,
      reason: `Database match for "${user.name}"`
    }));

    res.json(leads);
  } catch (error) {
    console.error('[LeadGen] Database query error:', error);
    res.status(500).json({ 
      error: 'Database search failed',
      details: error?.message 
    });
  }
});

module.exports = router;