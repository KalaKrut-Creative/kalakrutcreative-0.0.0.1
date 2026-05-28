export const runAIGeneration = async (prompt: string): Promise<string> => {
  const response = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.details || 'AI generation failed');
  }

  const data = await response.json();
  return data.text;
};