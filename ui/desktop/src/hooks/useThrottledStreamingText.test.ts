import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STREAMING_RENDER_COOLDOWN_MS,
  useThrottledStreamingText,
} from './useThrottledStreamingText';

describe('useThrottledStreamingText', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('coalesces updates received during the cooldown', () => {
    const { result, rerender } = renderHook(
      ({ content }) => useThrottledStreamingText(content, true),
      { initialProps: { content: 'first' } }
    );

    rerender({ content: 'first second' });
    rerender({ content: 'first second third' });

    expect(result.current).toBe('first');

    act(() => vi.advanceTimersByTime(STREAMING_RENDER_COOLDOWN_MS));

    expect(result.current).toBe('first second third');
  });

  it('publishes immediately when the previous cooldown has elapsed', () => {
    const { result, rerender } = renderHook(
      ({ content }) => useThrottledStreamingText(content, true),
      { initialProps: { content: 'first' } }
    );

    act(() => vi.advanceTimersByTime(STREAMING_RENDER_COOLDOWN_MS));
    rerender({ content: 'first second' });

    expect(result.current).toBe('first second');
  });

  it('keeps the cooldown when a chunk arrives in the same commit as a published update', () => {
    const { result, rerender } = renderHook(
      ({ content }) => useThrottledStreamingText(content, true),
      { initialProps: { content: 'one' } }
    );
    rerender({ content: 'one two' });

    act(() => {
      vi.advanceTimersByTime(STREAMING_RENDER_COOLDOWN_MS);
      rerender({ content: 'one two three' });
    });
    expect(result.current).toBe('one two');

    act(() => vi.advanceTimersByTime(STREAMING_RENDER_COOLDOWN_MS));
    expect(result.current).toBe('one two three');
  });

  it('waits longer after an update that was slow to render', () => {
    const slowRenderMs = 100;
    const { result, rerender } = renderHook(
      ({ content }) => useThrottledStreamingText(content, true),
      { initialProps: { content: 'first' } }
    );
    act(() => vi.advanceTimersByTime(STREAMING_RENDER_COOLDOWN_MS));
    const now = vi.spyOn(window.performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(100);
    rerender({ content: 'slow' });
    now.mockRestore();

    rerender({ content: 'slow next' });
    act(() => vi.advanceTimersByTime(slowRenderMs * 2 - 1));
    expect(result.current).toBe('slow');

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('slow next');
  });

  it('returns the latest content immediately when throttling is disabled', () => {
    const { result, rerender } = renderHook(
      ({ content, enabled }) => useThrottledStreamingText(content, enabled),
      { initialProps: { content: 'first', enabled: true } }
    );

    rerender({ content: 'first second', enabled: true });
    expect(result.current).toBe('first');

    rerender({ content: 'first second', enabled: false });
    expect(result.current).toBe('first second');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels the cooldown on unmount', () => {
    const { unmount } = renderHook(() => useThrottledStreamingText('first', true));

    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
