import { useEffect, useRef, useState } from 'react';

export const STREAMING_RENDER_COOLDOWN_MS = 50;
export const LARGE_STREAMING_RENDER_COOLDOWN_MS = 250;
export const MAX_STREAMING_MARKDOWN_LENGTH = 16_000;

export function getStreamingRenderCooldownMs(contentLength: number): number {
  return contentLength > MAX_STREAMING_MARKDOWN_LENGTH
    ? LARGE_STREAMING_RENDER_COOLDOWN_MS
    : STREAMING_RENDER_COOLDOWN_MS;
}

export function useThrottledStreamingText(
  content: string,
  enabled: boolean,
  cooldown: number | ((renderedText: string) => number) = STREAMING_RENDER_COOLDOWN_MS
): string {
  const [renderedText, setRenderedText] = useState(content);
  const renderedTextRef = useRef(content);
  const latestTextRef = useRef(content);
  // Kept apart from the timer: React runs every effect cleanup before any effect, so a
  // chunk committed together with a published update would otherwise see no cooldown.
  const isCoolingDownRef = useRef(false);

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
      renderedTextRef.current = content;
      setRenderedText(content);
    }
  }, [content, enabled]);

  useEffect(() => {
    if (!enabled) return;

    isCoolingDownRef.current = true;
    const cooldownMs = typeof cooldown === 'function' ? cooldown(renderedText) : cooldown;
    const cooldownTimer = window.setTimeout(() => {
      const latestText = latestTextRef.current;
      if (latestText === renderedTextRef.current) {
        isCoolingDownRef.current = false;
        return;
      }
      renderedTextRef.current = latestText;
      setRenderedText(latestText);
    }, cooldownMs);

    return () => window.clearTimeout(cooldownTimer);
  }, [cooldown, enabled, renderedText]);

  return enabled ? renderedText : content;
}
