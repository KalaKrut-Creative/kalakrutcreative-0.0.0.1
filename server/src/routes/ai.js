const { Router } = require('express');
const { GoogleGenAI } = require('@google/genai');

const router = Router();

/**
 * @swagger
 * /api/ai/generate-leads:
 *   post:
 *     summary: Generate a list of potential leads using AI
 *     tags: [AI]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *                 description: The user's request for lead generation.
 *     responses:
 *       200:
 *         description: A JSON array of AI-generated leads.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                   name:
 *                     type: string
 *                   reason:
 *                     type: string
 *       400:
 *         description: Invalid request (e.g., empty prompt).
 *       500:
 *         description: Internal server error or AI generation failed.
 */
router.post('/generate-leads', async (req, res) => {
  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'AI Backend configuration is incomplete.' });
  }
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'Invalid request: prompt is required and must be a non-empty string.' });
  }

  try {
    const genAI = new GoogleGenAI({ apiKey });
    const fullPrompt = `Based on the following request, generate a list of 5 potential leads in the music industry. For each lead, provide a name and a brief, one-sentence reason for their inclusion. The request is: \"${prompt}\". Format the output as a valid JSON array where each object has "id", "name", and "reason" keys. Do not include any text, backticks, or markdown before or after the JSON array itself.`;
    
    const result = await genAI.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: fullPrompt,
    });

    let text;
    if (typeof result.text === 'function') {
      text = result.text();
    } else if (result.text && typeof result.text === 'string') {
      text = result.text;
    } else {
      console.error('❌ [AI Route] Unexpected result structure from generate-leads:', JSON.stringify(result, null, 2));
      return res.status(500).json({
        error: 'AI model returned unexpected response structure',
        details: 'Could not extract text from response'
      });
    }

    const cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();

    try {
      const leads = JSON.parse(cleanedText);
      res.status(200).json(leads);
    } catch (parseError) {
      console.error('AI response was not valid JSON:', cleanedText);
      res.status(500).json({ message: 'Failed to parse AI response.', rawResponse: cleanedText });
    }

  } catch (error) {
    console.error('💥 [AI Route] Error during lead generation:', {
      message: error?.message,
      fullError: error?.toString()
    });
    res.status(500).json({ 
      error: 'Failed to generate leads from AI service.', 
      details: error?.message || 'Unknown error'
    });
  }
});


/**
 * @swagger
 * /api/ai/generate:
 *   post:
 *     summary: Generate text content using AI
 *     tags: [AI]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               prompt:
 *                 type: string
 *                 description: The prompt to send to the AI model.
 *     responses:
 *       200:
 *         description: The AI-generated text.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 text:
 *                   type: string
 *       400:
 *         description: Invalid request (e.g., empty prompt).
 *       500:
 *         description: Internal server error or AI generation failed.
 */
router.post('/generate', async (req, res) => {
  // SAFE DEBUGGING: Log headers and body immediately.
  console.log('--- AI Route Entry ---');
  console.log('Request Headers:', req.headers);
  console.log('Request Body (raw):', req.body);
  console.log('--- End AI Route Entry ---');

  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  console.log('📨 [AI Route] Received request with prompt length:', prompt?.length || 0);

  if (!apiKey) {
    console.error('❌ [AI Route] GEMINI_API_KEY is missing');
    return res.status(500).json({
      error: 'AI Backend configuration is incomplete.',
      details: 'GEMINI_API_KEY environment variable not set'
    });
  }

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    console.warn('⚠️ [AI Route] Invalid prompt received');
    return res.status(400).json({
      error: 'Invalid request: prompt must be a non-empty string.'
    });
  }

  try {
    console.log('🔄 [AI Route] Initializing GoogleGenAI...');
    const genAI = new GoogleGenAI({ apiKey });

    console.log('🔄 [AI Route] Calling generateContent with model: gemini-3.5-flash');
    const result = await genAI.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt, // Simplified: pass string directly
    });

    console.log('📦 [AI Route] Received result from Gemini:', {
      hasResult: !!result,
      resultType: typeof result
    });

    // Extract text using the correct method for @google/genai v2.6.0
    let text;
    if (typeof result.text === 'function') {
      text = result.text();
    } else if (result.text && typeof result.text === 'string') {
      text = result.text;
    } else {
      console.error('❌ [AI Route] Unexpected result structure:', JSON.stringify(result, null, 2));
      return res.status(500).json({
        error: 'AI model returned unexpected response structure',
        details: 'Could not extract text from response'
      });
    }

    if (!text || text.trim().length === 0) {
      console.error('❌ [AI Route] No text content in Gemini response');
      return res.status(500).json({
        error: 'AI model did not return any content',
        details: 'The Gemini API returned an empty response'
      });
    }

    console.log('✨ [AI Route] Extracted text, length:', text.length);
    res.set('Content-Type', 'application/json');
    res.json({ text });
    console.log('✅ [AI Route] Response sent successfully');

  } catch (error) {
    // --- SURGICAL, ADDITIVE FIX ---
    // This more robust catch block preserves the original console logs while ensuring
    // the server does not crash on malformed error objects from the AI service.

    // 1. Log the detailed error information, as requested. This is safe.
    console.error('💥 [AI Route] Error during generation:', {
      message: error?.message,
      code: error?.code,
      status: error?.status,
      fullError: error?.toString()
    });

    // 2. Safely determine the status code, ensuring it is a valid number.
    const statusCode = (error && typeof error.status === 'number') ? error.status : 500;

    // 3. Safely determine the error message, ensuring it is a string.
    const errorMessage = (error && typeof error.message === 'string')
      ? error.message
      : 'An unknown error occurred. See server logs for details.';

    // 4. Send a structured, safe response that will not crash the server.
    res.status(statusCode).json({
      error: 'Failed to generate content from AI service.',
      details: errorMessage,
      code: (error && error.code) ? String(error.code) : 'UNKNOWN'
    });
  }
});

module.exports = router;
