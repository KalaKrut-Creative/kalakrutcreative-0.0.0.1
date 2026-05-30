const { Router } = require('express');
// Correct import based on user instruction for the installed @google/genai package
const { GoogleGenAI } = require('@google/genai');

const router = Router();

router.post('/generate', async (req, res) => {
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
    // Correct initialization for @google/genai
    const genAI = new GoogleGenAI({ apiKey });

    console.log('🔄 [AI Route] Calling generateContent with model: gemini-3.5-flash');
    // Correct API call for @google/genai with the correct model name
    const result = await genAI.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    console.log('📦 [AI Route] Received result from Gemini:', {
      hasResult: !!result,
      candidatesCount: result?.candidates?.length || 0,
      hasText: !!result?.candidates?.[0]?.content?.parts?.[0]?.text
    });

    const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.error('❌ [AI Route] No text content in Gemini response. Full result:', JSON.stringify(result, null, 2));
      return res.status(500).json({
        error: 'AI model did not return any content',
        details: 'The Gemini API returned an empty response structure'
      });
    }

    console.log('✨ [AI Route] Extracted text, length:', text.length);

    res.set('Content-Type', 'application/json');
    res.json({ text });
    console.log('✅ [AI Route] Response sent successfully');

  } catch (error) {
    console.error('💥 [AI Route] Error during generation:', {
      message: error?.message,
      code: error?.code,
      status: error?.status,
      fullError: error?.toString()
    });

    const statusCode = error?.status || 500;
    const errorMessage = error?.message || 'Unknown error from Gemini API';

    res.status(statusCode).json({
      error: 'Failed to generate content from AI service.',
      details: errorMessage,
      code: error?.code || 'UNKNOWN'
    });
  }
});

module.exports = router;
