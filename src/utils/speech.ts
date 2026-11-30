import { UiLanguage } from '../types';

function resolveLocale(uiLanguage?: UiLanguage, detectedLanguage?: string): string {
  if (uiLanguage === 'मराठी') return 'mr-IN';
  if (uiLanguage === 'हिंदी') return 'hi-IN';
  if (uiLanguage === 'English') return 'en-IN';

  const lang = (detectedLanguage || '').toLowerCase();
  if (lang.includes('marathi') || lang.includes('mr')) return 'mr-IN';
  if (lang.includes('hindi') || lang.includes('hinglish') || lang.includes('hi')) return 'hi-IN';
  return 'en-IN';
}

export function speakConfirmationText(
  text: string,
  options?: {
    detectedLanguage?: string;
    uiLanguage?: UiLanguage;
    muted?: boolean;
  }
): void {
  if (options?.muted || !text.trim()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = resolveLocale(options?.uiLanguage, options?.detectedLanguage);
    utterance.lang = targetLang;
    utterance.rate = 0.98;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0])) ||
      voices.find((v) => v.lang.toLowerCase().includes('in'));

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in headless browsers
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
