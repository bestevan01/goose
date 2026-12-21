import { useState, useEffect } from 'react';
import MarkdownContent from './MarkdownContent';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import Expand from './ui/Expand';
import { AppEvents } from '../constants/events';
import {
  getStreamingRenderCooldownMs,
  useThrottledStreamingText,
} from '../hooks/useThrottledStreamingText';
import { splitStreamingMarkdown } from '../utils/streamingMarkdown';
import type { ShowThinking } from '../utils/settings';

interface ThinkingContentProps {
  content: string;
  isStreaming: boolean;
}

// Only the last block is parsed again, so only its length makes a render slow.
function getThinkingCooldownMs(renderedText: string): number {
  const lastBlock = splitStreamingMarkdown(renderedText).at(-1) ?? '';
  return getStreamingRenderCooldownMs(lastBlock.length);
}

// Mounted only while the block is expanded, so a collapsed block parses nothing.
function ThinkingMarkdown({ content, isStreaming }: ThinkingContentProps) {
  const markdownText = useThrottledStreamingText(content, isStreaming, getThinkingCooldownMs);

  return <MarkdownContent content={markdownText} isStreaming={isStreaming} />;
}

export default function ThinkingContent({ content, isStreaming }: ThinkingContentProps) {
  const [showThinking, setShowThinking] = useState<ShowThinking | null>(null);
  const [manualToggle, setManualToggle] = useState<boolean | null>(null);

  useEffect(() => {
    const loadShowThinking = () => {
      window.electron.getSetting('showThinking').then(setShowThinking);
    };

    loadShowThinking();
    window.addEventListener(AppEvents.SHOW_THINKING_CHANGED, loadShowThinking);

    return () => {
      window.removeEventListener(AppEvents.SHOW_THINKING_CHANGED, loadShowThinking);
    };
  }, []);

  // Wait for the setting so 'never' and 'always' do not flash a collapsed block.
  if (showThinking === null || showThinking === 'never') {
    return null;
  }

  const expanded = manualToggle !== null ? manualToggle : showThinking === 'always';

  return (
    <Collapsible open={expanded} onOpenChange={(open) => setManualToggle(open)} className="mb-2">
      <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors cursor-pointer">
        <Expand size={3} isExpanded={expanded} />
        <span className="italic">Thinking</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-1 ml-[18px] text-xs text-text-secondary italic">
          <ThinkingMarkdown content={content} isStreaming={isStreaming} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
