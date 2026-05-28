export const runAIGeneration = async (prompt: string): Promise<string> => {
  const response = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ details: 'AI generation failed with a non-JSON response' }));
    throw new Error(errorData.details || 'AI generation failed');
  }

  // Implement the robust parsing strategy to handle markdown-wrapped JSON.
  const rawText = await response.text();
  console.log("RAW GEMINI RESPONSE:", rawText);

  // Clean the text by removing markdown code fences
  const cleanedText = rawText
    .replace(/^```json\n?/, '')
    .replace(/\n?```$/, '')
    .trim();

  try {
    // The backend service for general AI generation returns an object like { "text": "..." }.
    const parsedData = JSON.parse(cleanedText);
    return parsedData.text;
  } catch (err) {
    console.error("JSON PARSE FAILED for cleaned text:", cleanedText);
    // If parsing fails, it could be that the AI returned a plain string instead of JSON.
    // In this fallback case, the cleanedText is the direct response.
    return cleanedText;
  }
};