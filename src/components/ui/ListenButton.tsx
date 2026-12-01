'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from './Button';

function mapLangToSpeechLocale(lang?: string): string {
  switch (lang) {
    case 'hi':
      return 'hi-IN';
    case 'kn':
      return 'kn-IN';
    case 'mr':
      return 'mr-IN';
    case 'te':
      return 'te-IN';
    case 'ta':
      return 'ta-IN';
    default:
      return 'en-IN';
  }
}

const emptySubscribe = () => () => {};

function getSpeechSupportedSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window;
}

export function ListenButton({
  text,
  label = 'Listen',
  stopLabel = 'Stop',
  lang,
  size = 'md',
}: {
  text: string;
  label?: string;
  stopLabel?: string;
  lang?: string;
  size?: 'md' | 'lg';
}) {
  const [speaking, setSpeaking] = useState(false);
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupportedSnapshot,
    () => false,
  );

  if (!isSupported) {
    return null;
  }

  function handleToggle() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = mapLangToSpeechLocale(lang);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <Button
      type="button"
      variant={speaking ? 'secondary' : 'outline'}
      size={size}
      onClick={handleToggle}
      aria-pressed={speaking}
      aria-label={speaking ? 'Stop reading aloud' : `${label}: read aloud`}
    >
      {speaking ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0"
          fill="currentColor"
        >
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
      <span>{speaking ? stopLabel : label}</span>
    </Button>
  );
}
