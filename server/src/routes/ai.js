const { Router } = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const router = Router();

// This endpoint provides the public-facing API key for client-side AI generation.
router.get('/get-key', (req, res) => {
  console.log('[DIAGNOSTIC LOG] Request received for /api/ai/get-key');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'AI API key not found on the server.' });
  }
  // Return the key to the client.
  res.json({ key: apiKey });
});

// This endpoint receives a prompt and returns a response from the Gemini API.
// It is the central, secure point of access for all AI features.
router.post('/generate', async (req, res) => {
  const { prompt } = req.body;

  // 1. Get the API Key from server-side environment variables.
  const apiKey = process.env.GEMINI_API_KEY;

  // 2. Validate the API Key.
  if (!apiKey) {
    console.error('GEMINI_API_KEY not found in environment variables.');
    // Send a clear error back to the client.
    return res.status(500).json({ error: 'AI service is not configured on the server.' });
  }

  // 3. Validate the incoming prompt.
  if (!prompt) {
    return res.status(400).json({ error: 'No prompt provided.' });
  }

  try {
    // 4. Initialize the Gemini model.
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    // 5. Generate content and send it back to the client.
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    res.json({ text });

  } catch (error) {
    console.error('Error generating content with Gemini API:', error);
    res.status(500).json({ error: 'Failed to generate content from AI service.' });
  }
});

module.exports = router;
