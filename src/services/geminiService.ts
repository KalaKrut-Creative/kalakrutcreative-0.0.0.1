import { API_BASE_URL } from "../config";

// This is the client-side service for running the Gemini AI model.
// It sends the prompt to a secure backend endpoint for generation.

/**
 * Runs the AI generation with a given prompt by calling the backend service.
 * @param prompt - The prompt to send to the AI.
 * @returns The AI-generated text.
 */
export const runAIGeneration = async (prompt: string): Promise<string> => {
  try {
    // Call the secure backend endpoint to generate content.
    const response = await fetch(`${API_BASE_URL}/api/ai/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: `Server responded with status ${response.status}` }));
      return `Error from server: ${errorData.error}`;
    }

    const { text } = await response.json();
    return text;

  } catch (error) {
    console.error('Error running AI generation:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return `Error: Failed to communicate with the AI service. Details: ${errorMessage}`;
  }
};
