import { GoogleGenerativeAI } from "@google/generative-ai";
import { API_BASE_URL } from "../config";

// This is the client-side service for running the Gemini AI model.
// It fetches a temporary, rate-limited public API key from the server
// and then makes the call directly from the browser.

/**
 * Runs the AI generation with a given prompt.
 * @param prompt - The prompt to send to the AI.
 * @returns The AI-generated text.
 */
export const runAIGeneration = async (prompt: string): Promise<string> => {

  // 1. Fetch the public API key from our server's proxy endpoint.
  const response = await fetch(`${API_BASE_URL}/api/ai/get-key`);
  if (!response.ok) {
    return "Error: Could not retrieve the API key from the server.";
  }
  const { key: apiKey } = await response.json();
  if (!apiKey) {
    return "Error: Invalid API key received from the server.";
  }

  try {
    // 2. Initialize the generative AI model with the public key.
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.0-pro" }); // FIX: Use the stable "gemini-1.0-pro"

    // 3. Send the prompt to the model and get the result.
    const result = await model.generateContent(prompt);
    const geminiResponse = await result.response;
    const text = geminiResponse.text();
    return text;

  } catch (error) {
    // Provide a user-friendly error message that includes the original error.
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Error running AI generation:', error);
    return `Error: Failed to generate content from the AI service. Details: ${errorMessage}`;
  }
};