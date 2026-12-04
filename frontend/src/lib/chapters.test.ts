import { describe, expect, it } from 'vitest';
import { parseChapters, parseNotesChapters } from './chapters';

describe('chapters from notes', () => {
  it('adds an opening segment before the first saved marker, including hour timestamps', () => {
    const text = '0:57 Symbiosis\n1:09:24 [CHAPTER 3]';
    expect(parseChapters(text, 7200)).toEqual([]);
    expect(parseNotesChapters(text, 7200, 'Início')).toMatchObject([
      { startTime: 0, endTime: 57, title: 'Início' },
      { startTime: 57, endTime: 4164, title: 'Symbiosis' },
      { startTime: 4164, endTime: 7200, title: '[CHAPTER 3]' }
    ]);
  });

  it('keeps a saved opening chapter and ignores duplicate or unusable markers', () => {
    const text = '0:00 Opening\n0:00 Duplicate\n0:61 Invalid\n1:00:00\n1:01:00 Outside';
    expect(parseNotesChapters(text, 3660, 'Start')).toMatchObject([
      { startTime: 0, endTime: 3660, title: 'Opening' }
    ]);
  });

  it('keeps description chapters available when there are no usable notes', () => {
    expect(parseNotesChapters('Plain text', 90, 'Start')).toEqual([]);
    expect(parseChapters('0:00 Opening\n0:57 Song', 90)).toHaveLength(2);
  });
});
