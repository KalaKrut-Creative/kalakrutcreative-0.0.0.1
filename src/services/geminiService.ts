import { API_BASE_URL } from '../config';

export const runAIGeneration = async (prompt: string): Promise<string> => {
  try {
    console.log('🚀 [AI Service] Starting AI generation request...');
    
    const response = await fetch(`${API_BASE_URL}/api/ai/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    });

    console.log('📊 [AI Service] Response status:', response.status, response.statusText);
    console.log('📋 [AI Service] Response headers:', {
      contentType: response.headers.get('content-type'),
      contentLength: response.headers.get('content-length'),
    });

    if (!response.ok) {
      console.error('❌ [AI Service] HTTP Error:', response.status);
      const errorText = await response.text(); // Read the body ONCE as text

      // Now, try to parse the text as JSON
      try {
        const errorData = JSON.parse(errorText);
        console.error('🔴 [AI Service] Backend error response (from JSON):', errorData);
        const errorMsg = errorData.error || errorData.message || `HTTP ${response.status}`;
        const details = errorData.details ? ` - ${errorData.details}` : '';
        throw new Error(`${errorMsg}${details}`);
      } catch (jsonParseErr) {
        // If JSON parsing fails, it means the error response was not JSON. Use the raw text.
        console.error('🔴 [AI Service] Backend error response (raw text):', errorText);
        throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
      }
    }

    // Response is OK - now parse it safely
    console.log('✅ [AI Service] Response OK, parsing content...');

    const responseText = await response.text(); // Read body ONCE
    let text: string = '';

    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
        try {
            const parsedData = JSON.parse(responseText);
            console.log('📦 [AI Service] Successfully parsed as JSON:', {
                hasText: !!parsedData?.text,
                textLength: parsedData?.text?.length || 0,
                dataType: typeof parsedData,
                dataKeys: Object.keys(parsedData || {})
            });

            if (parsedData && typeof parsedData === 'object' && 'text' in parsedData) {
                text = parsedData.text;
                console.log('✨ [AI Service] Extracted text from .text field:', text.substring(0, 100));
            } else if (typeof parsedData === 'string') {
                text = parsedData;
                console.log('✨ [AI Service] Response was direct string:', text.substring(0, 100));
            } else {
                console.warn('⚠️ [AI Service] Unexpected JSON structure:', parsedData);
                text = JSON.stringify(parsedData, null, 2);
            }
        } catch (jsonErr) {
            console.warn('⚠️ [AI Service] JSON parse failed, even though Content-Type is JSON:', jsonErr);
            // Fallback to using the raw text if parsing fails
            text = responseText;
        }
    } else {
        // If not JSON, use the response text directly
        console.log('📋 [AI Service] Response is not JSON, using as plain text.');
        text = responseText;
    }

    // Validate we got something
    if (!text || text.trim().length === 0) {
      console.error('❌ [AI Service] Received empty response');
      throw new Error('AI service returned empty content');
    }

    console.log('🎉 [AI Service] Successfully processed response. Length:', text.length);
    return text;

  } catch (error) {
    console.error('💥 [AI Service] Fatal error:', {
      message: error instanceof Error ? error.message : String(error),
      type: error instanceof Error ? error.constructor.name : typeof error,
      fullError: error
    });

    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Unknown error during AI generation: ${String(error)}`);
  }
};