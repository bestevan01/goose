import { useEffect, useRef, useState } from 'react';

export const STREAMING_RENDER_COOLDOWN_MS = 50;
// Leaves the main thread at least twice the time the last update took to render.
const RENDER_TIME_COOLDOWN_FACTOR = 2;

export function useThrottledStreamingText(content: string, enabled: boolean): string {
  const [renderedText, setRenderedText] = useState(content);
  const renderedTextRef = useRef(content);
  const latestTextRef = useRef(content);
  // Kept apart from the timer: React runs every effect cleanup before any effect, so a
  // chunk committed together with a published update would otherwise see no cooldown.
  const isCoolingDownRef = useRef(false);
  const publishedAtRef = useRef<number | null>(null);

  latestTextRef.current = content;

  useEffect(() => {
    if (!enabled) {
      isCoolingDownRef.current = false;
      renderedTextRef.current = content;
      setRenderedText(content);
      return;
    }

    if (!isCoolingDownRef.current && content !== renderedTextRef.current) {
      isCoolingDownRef.current = true;
      publishedAtRef.current = window.performance.now();
      renderedTextRef.current = content;
      setRenderedText(content);
    }
  }, [content, enabled]);

  useEffect(() => {
    if (!enabled) return;

    isCoolingDownRef.current = true;
    const renderTimeMs =
      publishedAtRef.current === null ? 0 : window.performance.now() - publishedAtRef.current;
    publishedAtRef.current = null;
    const cooldownMs = Math.max(
      STREAMING_RENDER_COOLDOWN_MS,
      renderTimeMs * RENDER_TIME_COOLDOWN_FACTOR
    );
    const cooldownTimer = window.setTimeout(() => {
      const latestText = latestTextRef.current;
      if (latestText === renderedTextRef.current) {
        isCoolingDownRef.current = false;
        return;
      }
      publishedAtRef.current = window.performance.now();
      renderedTextRef.current = latestText;
      setRenderedText(latestText);
    }, cooldownMs);

    return () => window.clearTimeout(cooldownTimer);
  }, [enabled, renderedText]);

  return enabled ? renderedText : content;
}
