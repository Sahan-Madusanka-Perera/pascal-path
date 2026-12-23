import { describe, expect, it } from 'vitest';
import { TOPICS } from '.';
import { EXAMPLES } from './examples';
import { EXTRAS } from './extra';
import { compile, explainProgram, runSync } from '../pascal';

describe('explanations', () => {
  it('has something to say about every line that does something', () => {
    for (const code of [...EXAMPLES.map((e) => e.code), ...EXTRAS.flatMap((e) => (e.code ? [e.code] : []))]) {
      const r = explainProgram(code);
      if (!r.ok) throw new Error(`does not compile, line ${r.line}: ${code}`);
      code.split('\n').forEach((line, i) => {
        if (line.trim()) expect(r.notes[i + 1], `no explanation for: ${line}`).toBeTruthy();
      });
    }
  });
});

describe('beyond the syllabus', () => {
  it.each(EXTRAS)('$id runs and grows out of a real topic', (e) => {
    expect(TOPICS[e.builds]).toBeDefined();
    if (!e.code) return;
    const c = compile(e.code);
    expect(c.ok ? '' : c.error.message).toBe('');
    const r = runSync(e.code, { inputs: e.inputs ?? [] });
    expect(r.error?.message ?? '').toBe('');
    expect(r.output.trim()).not.toBe('');
  });

  it('prints what the page says', () => {
    const out = (id: string) => runSync(EXTRAS.find((e) => e.id === id)!.code!, {}).output;
    expect(out('strings')).toContain('First name: nimali');
    expect(out('search')).toContain('Found 91 in box 3');
    expect(out('sort').trim()).toBe('38 45 60 72 91');
    expect(out('rounding')).toContain('round: 67');
    expect(out('rounding')).toContain('trunc: 66');
  });
});
