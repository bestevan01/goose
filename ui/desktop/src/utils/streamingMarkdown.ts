const MIN_BLOCK_LENGTH = 2_000;
const CONTINUES_PREVIOUS_BLOCK = /^(?:\s|$|[-*+](?:\s|$)|\d+[.)](?:\s|$))/;
const FENCE = /^(?:[\s>]|[-*+]\s|\d+[.)]\s)*(`{3,}|~{3,}|\${2,})(.*)$/;

function nextOpenFence(openFence: string | null, line: string): string | null {
  const match = FENCE.exec(line);
  if (!match) return openFence;

  const [, marker, rest] = match;
  if (openFence === null) {
    // "```x```" and "$$x$$" open and close on one line.
    return marker[0] !== '~' && rest.includes(marker[0]) ? null : marker;
  }
  const closes = marker[0] === openFence[0] && marker.length >= openFence.length && !rest.trim();
  return closes ? null : openFence;
}

/**
 * Splits growing markdown so that only the last block has to be parsed again.
 *
 * Every block except the last stays the same as text is appended. That is why a block
 * never ends before an unfinished line: "1" could still become the list item "1. ".
 */
export function splitStreamingMarkdown(text: string): string[] {
  const blocks: string[] = [];
  let blockStart = 0;
  let lineStart = 0;
  let isAfterBlankLine = false;
  let openFence: string | null = null;

  for (
    let lineEnd = text.indexOf('\n');
    lineEnd !== -1;
    lineStart = lineEnd + 1, lineEnd = text.indexOf('\n', lineStart)
  ) {
    const line = text.slice(lineStart, lineEnd);
    if (
      openFence === null &&
      isAfterBlankLine &&
      lineStart - blockStart >= MIN_BLOCK_LENGTH &&
      !CONTINUES_PREVIOUS_BLOCK.test(line)
    ) {
      blocks.push(text.slice(blockStart, lineStart));
      blockStart = lineStart;
    }
    isAfterBlankLine = line.trim() === '';
    openFence = nextOpenFence(openFence, line);
  }

  blocks.push(text.slice(blockStart));
  return blocks;
}

/**
 * Splits growing code at line ends so that only the last part has to be highlighted again.
 * A comment or string that spans two parts gets its final colors when the text is complete.
 */
export function splitStreamingCode(code: string): string[] {
  const parts: string[] = [];
  let partStart = 0;

  for (
    let lineEnd = code.indexOf('\n', MIN_BLOCK_LENGTH);
    lineEnd !== -1;
    lineEnd = code.indexOf('\n', partStart + MIN_BLOCK_LENGTH)
  ) {
    parts.push(code.slice(partStart, lineEnd + 1));
    partStart = lineEnd + 1;
  }

  parts.push(code.slice(partStart));
  return parts;
}
