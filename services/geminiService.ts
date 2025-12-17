import { GoogleGenAI, Modality } from "@google/genai";
import { NewsData, Source } from "../types";

const apiKey = process.env.API_KEY || '';

// Initialize the client
const ai = new GoogleGenAI({ apiKey });

// Helper to write string to DataView
const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

// Helper to add WAV header to raw PCM data
const addWavHeader = (base64Pcm: string): string => {
  const pcmData = atob(base64Pcm);
  const numChannels = 1;
  const sampleRate = 24000;
  const byteRate = sampleRate * numChannels * 2; // 16-bit
  const blockAlign = numChannels * 2;
  const dataSize = pcmData.length;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF chunk
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Write PCM data
  const uint8 = new Uint8Array(buffer);
  for (let i = 0; i < dataSize; i++) {
    uint8[44 + i] = pcmData.charCodeAt(i);
  }

  // Convert back to base64
  let binary = '';
  const len = uint8.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary);
};

export const fetchCryptoNews = async (): Promise<NewsData> => {
  if (!apiKey) {
    throw new Error("API Key not found. Please set process.env.API_KEY.");
  }

  try {
    const model = 'gemini-2.5-flash';
    
    // We request a structured text format that is easy to read and parse visually
    const prompt = `
      Search for the latest, most important cryptocurrency news from the last 24 hours.
      Select exactly 5 distinct top stories.
      
      For each story, provide:
      1. A catchy headline (with an emoji).
      2. A concise summary (2-3 sentences).
      
      Format the output clearly with Markdown headings (##) for titles.
      Do not include a preamble or concluding remarks, just the news stories.
    `;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || "No news found.";
    
    // Extract grounding chunks for sources
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    const sources: Source[] = groundingChunks
      .filter((chunk: any) => chunk.web && chunk.web.uri && chunk.web.title)
      .map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
      }));

    // Dedup sources based on URI
    const uniqueSources = Array.from(new Map(sources.map(s => [s.uri, s])).values());

    return {
      summary: text,
      sources: uniqueSources,
      timestamp: new Date().toLocaleTimeString(),
    };

  } catch (error) {
    console.error("Error fetching crypto news:", error);
    throw error;
  }
};

export const generateFullArticle = async (title: string, context: string): Promise<string> => {
  if (!apiKey) throw new Error("API Key not found");

  const prompt = `
    Write a comprehensive, engaging, and professional cryptocurrency news article about: "${title}".
    
    Context from summary: "${context}"
    
    The article should have:
    - An engaging introduction.
    - Detailed analysis of the event.
    - Potential market impact.
    - A conclusion.
    
    Use Markdown formatting (bolding, lists) to make it readable. Do not repeat the title as a header at the very top.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  return response.text || "Failed to generate article.";
};

export const generateConciseSummary = async (articleText: string): Promise<string> => {
  if (!apiKey) throw new Error("API Key not found");

  const prompt = `
    Create a concise, 3-sentence summary of the following article. 
    Make it sound like a news anchor reading a quick update.
    
    Article:
    ${articleText.substring(0, 2000)}
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  return response.text || "Summary unavailable.";
};

export const generateViralTitles = async (title: string, summary: string): Promise<string[]> => {
  if (!apiKey) throw new Error("API Key not found");

  const prompt = `
    Generate 5 viral, catchy, attention-grabbing titles for a crypto news video about: "${title}".
    Context: "${summary}"
    
    The titles should be short, punchy, and suitable for a YouTube thumbnail or TikTok hook.
    Return strictly a list of titles, one per line, no numbering, no bullet points.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  const text = response.text || "";
  return text.split('\n')
    .map(t => t.replace(/^["']|["']$/g, '').replace(/^\d+[\.\)]\s*/, '').trim())
    .filter(t => t.length > 0)
    .slice(0, 5);
};

export const generateNewsImages = async (prompt: string, count: number = 5, aspectRatio: string = "1:1"): Promise<string[]> => {
  if (!apiKey) throw new Error("API Key not found");

  const generateSingleImage = async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: `A high-quality, futuristic digital art illustration representing: ${prompt}. Cyberpunk crypto aesthetic, 4k, detailed, trending on artstation.` },
        ],
      },
      config: {
        imageConfig: {
            aspectRatio: aspectRatio
        }
      }
    });

    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  };

  // Run requests in parallel
  const promises = Array(count).fill(null).map(() => generateSingleImage());
  const results = await Promise.all(promises);
  
  return results.filter((img): img is string => img !== null);
};

export const generateAudioSummary = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  if (!text || text.trim().length === 0) throw new Error("Text is empty");
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text.substring(0, 5000) }] }], // Limit chars just in case
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    // Handle potential response structure variations
    const candidate = response.candidates?.[0];
    const inlineData = candidate?.content?.parts?.[0]?.inlineData;
    
    if (inlineData?.data) {
      // Convert Raw PCM to WAV
      return addWavHeader(inlineData.data);
    }

    throw new Error("No audio data found in response");
  } catch (error) {
    console.error("TTS Error:", error);
    throw error;
  }
};