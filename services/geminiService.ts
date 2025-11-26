import { GoogleGenAI, Type, Modality } from "@google/genai";
import { StoryPage } from "../types";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment variables");
  }
  return new GoogleGenAI({ apiKey });
};

export const generateStoryStructure = async (prompt: string): Promise<{ title: string; pages: Omit<StoryPage, 'imageData' | 'isLoadingImage' | 'audioData' | 'isGeneratingAudio'>[] }> => {
  const ai = getClient();
  
  const systemInstruction = `
    You are a master anime storyteller and manga writer. 
    Your goal is to create a short, engaging visual story based on the user's input.
    
    Rules:
    1. Create a title for the story.
    2. Create exactly 5 scenes (pages).
    3. For each page, write a short narrative text (max 25 words) suitable for a picture book.
    4. For each page, provide a highly detailed image generation prompt. 
       - The image prompt MUST include keywords like "anime style", "high quality", "vibrant colors", "detailed background".
       - Describe the character appearance consistent across pages if possible (e.g., "a young girl with blue hair").
       - Describe the action and setting vividly.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          pages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pageNumber: { type: Type.INTEGER },
                text: { type: Type.STRING },
                imagePrompt: { type: Type.STRING }
              },
              required: ["pageNumber", "text", "imagePrompt"]
            }
          }
        },
        required: ["title", "pages"]
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");

  return JSON.parse(text);
};

export const generateSceneImage = async (imagePrompt: string): Promise<string> => {
  const ai = getClient();

  // Using gemini-2.5-flash-image for speed and standard availability
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: {
      parts: [{ text: imagePrompt }]
    },
    config: {
       // Standard image generation config
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
    }
  }

  throw new Error("No image generated");
};

export const generateSpeech = async (text: string): Promise<string> => {
  const ai = getClient();

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: {
      parts: [{ text: text }]
    },
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const audioPart = response.candidates?.[0]?.content?.parts?.[0];
  if (audioPart && audioPart.inlineData) {
     // Return base64 audio data
     return audioPart.inlineData.data;
  }

  throw new Error("No audio generated");
};