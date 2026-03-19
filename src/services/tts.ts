import { GoogleGenAI, Modality } from "@google/genai";

let audioContext: AudioContext | null = null;
const audioCache = new Map<string, AudioBuffer>();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

/**
 * Primary TTS using Browser's native Web Speech API (Free, No Quota, Instant)
 */
function playNativeTTS(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!window.speechSynthesis) {
      resolve(false);
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR'; // Korean
    utterance.rate = 0.9;     // Slightly slower for better learning
    
    utterance.onstart = () => {
      // Some browsers require a user gesture to start, but since this is called from a click, it should be fine
    };
    
    utterance.onend = () => resolve(true);
    utterance.onerror = (e) => {
      console.warn("Native TTS Error:", e);
      resolve(false);
    };

    window.speechSynthesis.speak(utterance);
  });
}

function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

export async function preloadKoreanTTS(text: string) {
  // We don't need to preload for native TTS as it's instant and local
  // We keep the function signature for compatibility but skip the API call to save quota
}

export async function playKoreanTTS(text: string) {
  // 1. Try Native Browser TTS first (Fastest, Free, No Quota)
  const success = await playNativeTTS(text);
  if (success) return;

  // 2. Fallback to Gemini AI TTS if native fails (e.g., voice not installed)
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (audioCache.has(text)) {
      playBuffer(audioCache.get(text)!);
      return;
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say in Korean: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const binaryString = window.atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const sampleRate = 24000;
      const pcmData = new Int16Array(bytes.buffer);
      const floatData = new Float32Array(pcmData.length);
      for (let i = 0; i < pcmData.length; i++) {
        floatData[i] = pcmData[i] / 32768.0;
      }

      const audioBuffer = ctx.createBuffer(1, floatData.length, sampleRate);
      audioBuffer.getChannelData(0).set(floatData);
      audioCache.set(text, audioBuffer);
      
      playBuffer(audioBuffer);
    }
  } catch (error) {
    console.error("TTS Fallback Error:", error);
  }
}

function playBuffer(buffer: AudioBuffer) {
  if (!audioContext) return;
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext.destination);
  source.start();
}
