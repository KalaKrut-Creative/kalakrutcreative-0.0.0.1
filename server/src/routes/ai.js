const { Router } = require('express');
const { GoogleGenAI } = require('@google/genai');

const router = Router();

router.post('/generate', async (req, res) => {
  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error('GEMINI_API_KEY environment variable is missing.');
    return res.status(500).json({ error: 'AI Backend configuration is incomplete.' });
  }
  if (!prompt) {
    return res.status(400).json({ error: 'No prompt string provided in request body.' });
  }

  try {
    const genAI = new GoogleGenAI({ apiKey });
    const result = await genAI.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const text = result.candidates[0].content.parts[0].text;

    return res.json({ text });

  } catch (error) {
    console.error('Gemini API call encountered an error:', error);
    return res.status(500).json({ error: 'Failed to process prompt via AI service.' });
  }
});

module.exports = router;