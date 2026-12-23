import { ArrowDown, ArrowUp, Code2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { explainProgram, type LineNotes } from '../../pascal';
import { inline } from '../ui/Rich';
import { CodeBlock } from './CodeBlock';

/** Reads the student's own program aloud, one line at a time, in plain words. */
export function ExplainView({ code, notes, onShowError }: { code: string; notes?: LineNotes; onShowError: (line: number) => void }) {
  const result = useMemo(() => explainProgram(code), [code]);
  const [line, setLine] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  // Keep the line and its explanation in sight in long programs.
  useEffect(() => {
    root.current?.querySelector('.explain-note')?.parentElement?.scrollIntoView({ block: 'nearest' });
  }, [line]);
  if (!result.ok) {
    return (
      <div className="callout callout-tip">
        <Code2 size={18} className="callout-icon" aria-hidden="true" />
        <div>
          <b className="callout-label">Fix one thing first</b>
          Pascal cannot read line {result.line} yet, so the lines cannot be explained. Fix that line, then try again.
          <button type="button" className="btn btn-sm explain-goto" onClick={() => onShowError(result.line)}>
            Go to line {result.line}
          </button>
        </div>
      </div>
    );
  }
  const all = { ...result.notes, ...notes };
  const lines = Object.keys(all).map(Number).sort((a, b) => a - b);
  const at = Math.max(0, lines.indexOf(line));
  const now = lines[at];
  return (
    <div
      ref={root}
      className="explain"
      onKeyDown={(e) => {
        const to = e.key === 'ArrowDown' ? lines[at + 1] : e.key === 'ArrowUp' ? lines[at - 1] : undefined;
        if (!to) return;
        e.preventDefault();
        setLine(to);
      }}
    >
      <CodeBlock
        code={code}
        marks={{ [now]: 'selected' }}
        onLineClick={(n) => all[n] && setLine(n)}
        after={{ [now]: <div key={now} className="explain-note" aria-live="polite">{inline(all[now])}</div> }}
      />
      <div className="explain-bar">
        <button type="button" className="btn btn-sm" onClick={() => setLine(lines[at - 1])} disabled={at === 0}>
          <ArrowUp size={16} /> Line above
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setLine(lines[at + 1])} disabled={at === lines.length - 1}>
          <ArrowDown size={16} /> Next line
        </button>
        <span className="subtle">Or press any line to see what it does.</span>
      </div>
    </div>
  );
}
