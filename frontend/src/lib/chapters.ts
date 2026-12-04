export interface Chapter {
  id: number;
  startTime: number;
  endTime: number;
  timeFormatted: string;
  title: string;
}

/**
 * Converte string de timestamp "MM:SS" ou "HH:MM:SS" para segundos.
 */
export function parseTimestampToSeconds(timeStr: string): number | null {
  const parts = timeStr.trim().split(':');
  if (parts.length === 2) {
    const mins = parseInt(parts[0], 10);
    const secs = parseInt(parts[1], 10);
    if (!isNaN(mins) && !isNaN(secs)) {
      return mins * 60 + secs;
    }
  } else if (parts.length === 3) {
    const hours = parseInt(parts[0], 10);
    const mins = parseInt(parts[1], 10);
    const secs = parseInt(parts[2], 10);
    if (!isNaN(hours) && !isNaN(mins) && !isNaN(secs)) {
      return hours * 3600 + mins * 60 + secs;
    }
  }
  return null;
}

/**
 * Extrai capítulos da descrição de um vídeo do YouTube.
 * Exige pelo menos 2 capítulos com o primeiro iniciando em até 5 segundos.
 */
export function parseChapters(description: string | null | undefined, durationSec = 0): Chapter[] {
  return buildChapters(description, durationSec);
}

export function parseNotesChapters(notes: string | null | undefined, durationSec: number, startTitle: string): Chapter[] {
  return buildChapters(notes, durationSec, startTitle);
}

function buildChapters(text: string | null | undefined, durationSec: number, startTitle?: string): Chapter[] {
  if (!text) return [];

  // Regex para capturar timestamps no início da linha ou após quebra de linha:
  // Exemplos: "0:00 Intro", "[01:20] How it works", "0:22 - Mechanics"
  const regex = /^[ \t]*[\[(]?[ \t]*(\d{1,2}:\d{2}(?::\d{2})?)(?!\d|:\d)[ \t]*[\])]?[ \t]*[-–—:•|]?[ \t]*(.+)$/;

  const rawMatches: { time: number; timeFormatted: string; title: string }[] = [];
  for (const line of text.split('\n')) {
    const match = regex.exec(line.trim());
    if (!match) continue;
    const timeFormatted = match[1].trim();
    let rawTitle = match[2].trim();

    // Remove eventuais timestamps residuais no título (ex: "0:00 - 0:22 Title")
    rawTitle = rawTitle.replace(/^\d{1,2}:\d{2}(?::\d{2})?\s*[-–—:•|]?\s*/, '').trim();

    const timeSec = parseTimestampToSeconds(timeFormatted);
    if (startTitle !== undefined && (
      !/^(?:\d{1,2}:[0-5]\d:[0-5]\d|\d{1,2}:[0-5]\d)$/.test(timeFormatted) ||
      (timeSec !== null && durationSec > 0 && timeSec >= durationSec)
    )) continue;
    if (timeSec !== null && rawTitle && !/^[-–—:•|]$/.test(rawTitle)) {
      rawMatches.push({
        time: timeSec,
        timeFormatted,
        title: rawTitle
      });
    }
  }

  // Ordena cronologicamente
  rawMatches.sort((a, b) => a.time - b.time);

  // Remove timestamps duplicados
  const uniqueMatches = rawMatches.filter((match, index) => match.time !== rawMatches[index - 1]?.time);
  const first = uniqueMatches[0];
  if (!first) return [];
  if (startTitle === undefined && (uniqueMatches.length < 2 || first.time > 5)) return [];
  if (startTitle !== undefined && first.time > 0) {
    uniqueMatches.unshift({ time: 0, timeFormatted: '0:00', title: startTitle });
  }

  const chapters: Chapter[] = [];
  const maxDur = durationSec > 0 ? durationSec : uniqueMatches[uniqueMatches.length - 1].time + 60;

  for (let i = 0; i < uniqueMatches.length; i++) {
    const curr = uniqueMatches[i];
    const next = uniqueMatches[i + 1];
    const endTime = next ? next.time : startTitle === undefined ? Math.max(curr.time + 1, maxDur) : maxDur;

    chapters.push({
      id: i + 1,
      startTime: curr.time,
      endTime,
      timeFormatted: curr.timeFormatted,
      title: curr.title
    });
  }

  return chapters;
}

export interface NoteLinePart {
  type: 'text' | 'timestamp';
  content: string;
  timeSec?: number;
}

/**
 * Divide uma linha de texto identificando timestamps para torná-los interativos.
 */
export function parseNoteLine(line: string): NoteLinePart[] {
  const tsRegex = /(?:\[|\()?\b(\d{1,2}:\d{2}(?::\d{2})?)\b(?:\]|\))?/g;
  const parts: NoteLinePart[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tsRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        content: line.slice(lastIndex, match.index)
      });
    }
    const timeSec = parseTimestampToSeconds(match[1]);
    if (timeSec !== null) {
      parts.push({
        type: 'timestamp',
        content: match[0],
        timeSec
      });
    } else {
      parts.push({
        type: 'text',
        content: match[0]
      });
    }
    lastIndex = tsRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push({
      type: 'text',
      content: line.slice(lastIndex)
    });
  }

  return parts;
}
