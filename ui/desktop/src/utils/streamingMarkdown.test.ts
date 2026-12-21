import { describe, expect, it } from 'vitest';
import { splitStreamingCode, splitStreamingMarkdown } from './streamingMarkdown';

const paragraph = `${'word '.repeat(500)}\n\n`;

describe('splitStreamingMarkdown', () => {
  it('splits long text between paragraphs without losing any of it', () => {
    const text = paragraph.repeat(5) + 'tail';
    const blocks = splitStreamingMarkdown(text);

    expect(blocks.length).toBeGreaterThan(3);
    expect(blocks.join('')).toBe(text);
  });

  it.each([
    ['a backtick fence', '```ts\n', '```\n'],
    ['a longer fence that contains a shorter one', '````md\n```\n', '````\n'],
    ['a tilde fence', '~~~\n', '~~~\n'],
    ['a fence that opens on a list item', '- ```ts\n', '  ```\n'],
    ['display math', '$$\n', '$$\n'],
  ])('does not split inside %s', (_name, open, close) => {
    const text = `${open}${paragraph.repeat(3)}${close}`;
    expect(splitStreamingMarkdown(text)).toEqual([text]);
  });

  it('does not split a list between its items', () => {
    const list = `1. ${paragraph}   ${paragraph}2. ${paragraph}`;
    expect(splitStreamingMarkdown(list)).toEqual([list]);
  });

  it('never changes a finished block when text is appended', () => {
    const text = `${paragraph}1. item\n\n${paragraph}\`\`\`\n${paragraph}\`\`\`\n\n${paragraph}- a\n\nend\n`;
    let finished: string[] = [];

    for (let length = 1; length <= text.length; length++) {
      const blocks = splitStreamingMarkdown(text.slice(0, length));
      expect(blocks.slice(0, finished.length)).toEqual(finished);
      finished = blocks.slice(0, -1);
    }
    expect(finished.length).toBeGreaterThan(1);
  });
});

describe('splitStreamingCode', () => {
  it('splits only after line ends and keeps finished parts when code is appended', () => {
    const code = 'const value = compute();\n'.repeat(400);
    const parts = splitStreamingCode(code);

    expect(parts.length).toBeGreaterThan(3);
    expect(parts.join('')).toBe(code);
    expect(parts.slice(0, -1).every((part) => part.endsWith('\n'))).toBe(true);
    expect(splitStreamingCode(`${code}more();`).slice(0, parts.length - 1)).toEqual(
      parts.slice(0, -1)
    );
  });
});
