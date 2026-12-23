import type { Arg, Block, CallExpr, Expr, Program, Routine, Stmt, TypeNode } from './ast';
import { PascalError } from './errors';
import { parse } from './parser';

/**
 * Explains any Pascal program line by line in plain English.
 *
 * It walks the syntax tree, so it works on code the student wrote as well as on
 * lesson examples. Text uses the same small markup as lesson content (`code`, **bold**).
 */
export type LineNotes = Record<number, string>;

export type ExplainResult = { ok: true; notes: LineNotes } | { ok: false; line: number };

export function explainProgram(src: string): ExplainResult {
  let program: Program;
  try {
    program = parse(src).program;
  } catch (e) {
    if (e instanceof PascalError) return { ok: false, line: e.toData().line };
    throw e;
  }
  const w = new Explainer(program);
  w.run();
  for (const [line, text] of Object.entries(structureNotes(src))) w.fallback(Number(line), text);
  return { ok: true, notes: w.notes() };
}

// ---------------------------------------------------------------- printing expressions
const PREC: Record<string, number> = {
  '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1,
  '+': 2, '-': 2, or: 2, xor: 2,
  '*': 3, '/': 3, div: 3, mod: 3, and: 3,
};

/** Print an expression back as Pascal source. */
export function show(e: Expr, parent = 0): string {
  switch (e.kind) {
    case 'num':
      return e.isReal && Number.isInteger(e.value) ? e.value.toFixed(1) : String(e.value);
    case 'str':
      return `'${e.value.replace(/'/g, "''")}'`;
    case 'bool':
      return e.value ? 'true' : 'false';
    case 'var':
      return e.text;
    case 'index':
      return `${show(e.base, 9)}[${show(e.index)}]`;
    case 'call':
      return e.args.length ? `${e.text}(${e.args.map((a) => show(a.expr)).join(', ')})` : e.text;
    case 'unary':
      return e.op === 'not' ? `not ${show(e.operand, 9)}` : `${e.op}${show(e.operand, 9)}`;
    case 'binary': {
      const p = PREC[e.op] ?? 1;
      const s = `${show(e.left, p)} ${e.op} ${show(e.right, p + 1)}`;
      return p < parent ? `(${s})` : s;
    }
  }
}

const code = (s: string) => '`' + s.replace(/`/g, '') + '`';
const c = (e: Expr) => code(show(e));

function list(items: string[], word = 'and'): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${word} ${items[items.length - 1]}`;
}

const same = (a: Expr, b: Expr) => show(a).toLowerCase() === show(b).toLowerCase();
const isNum = (e: Expr, n?: number): boolean => e.kind === 'num' && (n === undefined || e.value === n);

/** Read a condition aloud: `marks >= 50` → "`marks` is 50 or more". */
function condition(e: Expr): string {
  if (e.kind === 'binary') {
    const { op, left, right } = e;
    if (op === 'and') return `${condition(left)} **and** ${condition(right)}`;
    if (op === 'or') return `${condition(left)} **or** ${condition(right)}`;
    if ((op === '=' || op === '<>') && left.kind === 'binary' && left.op === 'mod' && isNum(right)) {
      const even = isNum(left.right, 2);
      if (isNum(right, 0)) {
        if (op === '=') return even ? `${c(left.left)} is even (dividing by 2 leaves nothing over)` : `${c(left.left)} divides by ${c(left.right)} with nothing left over`;
        return even ? `${c(left.left)} is odd (dividing by 2 leaves 1 over)` : `${c(left.left)} does not divide exactly by ${c(left.right)}`;
      }
      if (op === '=') return `dividing ${c(left.left)} by ${c(left.right)} leaves ${c(right)} over`;
    }
    switch (op) {
      case '=':
        return `${c(left)} equals ${c(right)}`;
      case '<>':
        return `${c(left)} is not equal to ${c(right)}`;
      case '>':
        return `${c(left)} is greater than ${c(right)}`;
      case '<':
        return `${c(left)} is less than ${c(right)}`;
      case '>=':
        return isNum(right) ? `${c(left)} is ${c(right)} or more` : `${c(left)} is greater than or equal to ${c(right)}`;
      case '<=':
        return isNum(right) ? `${c(left)} is ${c(right)} or less` : `${c(left)} is less than or equal to ${c(right)}`;
    }
  }
  if (e.kind === 'unary' && e.op === 'not') return `it is **not** true that ${condition(e.operand)}`;
  if (e.kind === 'bool') return e.value ? 'TRUE (always)' : 'FALSE (always)';
  return `${c(e)} is TRUE`;
}

const TYPE_WORDS: Record<string, [one: string, many: string]> = {
  integer: ['a whole number', 'whole numbers'],
  longint: ['a whole number', 'whole numbers'],
  real: ['a decimal number', 'decimal numbers'],
  double: ['a decimal number', 'decimal numbers'],
  char: ['one character', 'single characters'],
  string: ['text', 'text'],
  boolean: ['TRUE or FALSE', 'TRUE or FALSE'],
};
function typeWords(t: TypeNode, many = false): string {
  if (t.kind === 'string') return 'text';
  if (t.kind === 'named') return TYPE_WORDS[t.name.toLowerCase()]?.[many ? 1 : 0] ?? `a ${code(t.name)}`;
  return 'a list of values';
}

function argWords(a: Arg): string {
  const e = a.expr;
  if (e.kind === 'str') return e.value.trim() === '' ? (e.value === '' ? 'nothing' : 'a space') : `the text ${code(e.value.trim())}`;
  const base = e.kind === 'var' || e.kind === 'index' ? `the value of ${c(e)}` : e.kind === 'num' || e.kind === 'bool' ? c(e) : `the answer to ${c(e)}`;
  if (a.decimals) return `${base} with ${c(a.decimals)} decimal place${isNum(a.decimals, 1) ? '' : 's'}`;
  if (a.width) return `${base} in a space ${c(a.width)} characters wide`;
  return base;
}

// ---------------------------------------------------------------- the walk
class Explainer {
  private out = new Map<number, string[]>();
  private routine: Routine | null = null;
  private routines = new Map<string, Routine>();

  constructor(private program: Program) {}

  run() {
    const p = this.program;
    this.add(p.line, `Names the program ${code(p.name)}. The name is only a label.`);
    this.block(p.block);
  }

  notes(): LineNotes {
    const r: LineNotes = {};
    for (const [line, parts] of [...this.out].sort((a, b) => a[0] - b[0])) r[line] = parts.join(' ');
    return r;
  }

  fallback(line: number, text: string) {
    if (!this.out.has(line)) this.out.set(line, [text]);
  }

  private add(line: number, text: string) {
    if (line < 1) return;
    const have = this.out.get(line);
    if (have) have.push(text);
    else this.out.set(line, [text]);
  }

  private block(b: Block) {
    for (const k of b.consts) this.add(k.pos.line, `${code(k.text)} is a constant. It is always ${c(k.expr)} and can never change.`);
    for (const v of b.vars) {
      const names = v.names.map((n) => code(n.text));
      const line = v.names[0].pos.line;
      if (v.type.kind === 'array') {
        const { lo, hi, of } = v.type;
        const size = lo.kind === 'num' && hi.kind === 'num' ? `${hi.value - lo.value + 1} boxes` : 'a row of boxes';
        this.add(line, `Makes ${size} called ${list(names)}, numbered ${c(lo)} to ${c(hi)}. Each one holds ${typeWords(of)}.`);
      } else if (names.length === 1) {
        this.add(line, `Makes a box in memory called ${names[0]}. It can hold ${typeWords(v.type)}.`);
      } else {
        this.add(line, `Makes ${names.length} boxes in memory: ${list(names)}. Each can hold ${typeWords(v.type)}.`);
      }
    }
    for (const r of b.routines) this.routines.set(r.name.toLowerCase(), r);
    for (const r of b.routines) this.routineDecl(r);
    b.body.body.forEach((s) => this.stmt(s));
  }

  private routineDecl(r: Routine) {
    const parts = [`Defines a ${r.kind} called ${code(r.text)}. Nothing runs until it is called.`];
    if (r.params.length) {
      const vals = r.params.filter((p) => !p.byRef).map((p) => code(p.text));
      const refs = r.params.filter((p) => p.byRef).map((p) => code(p.text));
      if (vals.length) parts.push(`It receives a copy of ${list(vals)}.`);
      if (refs.length) parts.push(`${list(refs)} ${refs.length > 1 ? 'are' : 'is'} linked to the caller's own variable${refs.length > 1 ? 's' : ''}, so changes go back out.`);
    }
    if (r.returnType) parts.push(`It gives back ${typeWords(r.returnType)}.`);
    this.add(r.pos.line, parts.join(' '));
    const outer = this.routine;
    this.routine = r;
    this.block(r.block);
    this.routine = outer;
  }

  private stmt(s: Stmt): void {
    switch (s.kind) {
      case 'empty':
        return;
      case 'compound':
        s.body.forEach((x) => this.stmt(x));
        return;
      case 'assign':
        return this.add(s.line, this.assign(s.target, s.value));
      case 'callStmt':
        return this.add(s.line, this.call(s.call));
      case 'if':
        this.add(s.line, `Asks a question: is it true that ${condition(s.cond)}? If yes, run the \`then\` part.${s.else ? '' : ' If no, skip it.'}`);
        this.stmt(s.then);
        if (s.else) {
          if (s.elseLine && s.elseLine !== s.else.line) this.add(s.elseLine, 'Otherwise (the answer was no), run this part instead.');
          else if (s.elseLine) this.add(s.elseLine, 'Otherwise:');
          this.stmt(s.else);
        }
        return;
      case 'case':
        this.add(s.line, `Looks at the value of ${c(s.expr)} and jumps to the matching line below.`);
        for (const b of s.branches) {
          const labels = b.labels.map((l) => (l.hi ? `${c(l.lo)} to ${c(l.hi)}` : c(l.lo)));
          this.add(b.line, `If it is ${list(labels, 'or')}:`);
          this.stmt(b.body);
        }
        if (s.elseBody) {
          if (s.elseLine) this.add(s.elseLine, 'If nothing above matched, run this part.');
          s.elseBody.forEach((x) => this.stmt(x));
        }
        return;
      case 'for': {
        const { from, to, down } = s;
        const v = code(s.variable.text);
        let count = '';
        if (from.kind === 'num' && to.kind === 'num') {
          const n = Math.max(0, down ? from.value - to.value + 1 : to.value - from.value + 1);
          count = ` That is ${n} round${n === 1 ? '' : 's'}.`;
        }
        this.add(s.line, `Repeats the next statement. ${v} starts at ${c(from)} and goes ${down ? 'down' : 'up'} by 1 each round until ${c(to)}.${count}`);
        return this.stmt(s.body);
      }
      case 'while':
        this.add(s.line, `Checks first: while ${condition(s.cond)}, keep repeating the next part. As soon as that is false, stop.`);
        return this.stmt(s.body);
      case 'repeat':
        this.add(s.line, 'Starts a loop. Everything down to `until` runs at least once.');
        s.body.forEach((x) => this.stmt(x));
        this.add(s.untilLine, `Checks at the end: if ${condition(s.cond)}, stop. If not, go back to \`repeat\`.`);
        return;
    }
  }

  private assign(target: Expr, value: Expr): string {
    const t = c(target);
    const isResult = target.kind === 'var' && this.routine?.kind === 'function' && target.name.toLowerCase() === this.routine.name.toLowerCase();
    if (isResult) return `Sets the function's answer to ${c(value)}. This is the value that goes back to the caller.`;
    if (value.kind === 'binary' && (value.op === '+' || value.op === '-' || value.op === '*') && same(value.left, target)) {
      const [verb, prep] = value.op === '+' ? ['add', 'to'] : value.op === '-' ? ['subtract', 'from'] : ['multiply it by', ''];
      if (value.op === '*') return `Takes the current value of ${t}, multiplies it by ${c(value.right)}, and stores the result back in ${t}.`;
      return `Takes the current value of ${t}, ${verb}s ${c(value.right)} ${prep} it, and stores the result back in ${t}.`;
    }
    if (value.kind === 'num' || value.kind === 'str' || value.kind === 'bool') return `Stores ${c(value)} in ${t}.`;
    if (value.kind === 'var' || value.kind === 'index') return `Copies the value of ${c(value)} into ${t}.`;
    if (value.kind === 'binary' && ['=', '<>', '<', '>', '<=', '>=', 'and', 'or'].includes(value.op)) return `Checks whether ${condition(value)}, and stores TRUE or FALSE in ${t}.`;
    if (value.kind === 'binary' && value.op === 'mod') return `Divides ${c(value.left)} by ${c(value.right)} and stores only the remainder in ${t}.`;
    if (value.kind === 'binary' && value.op === 'div') return `Divides ${c(value.left)} by ${c(value.right)}, drops the remainder, and stores the whole number in ${t}.`;
    if (value.kind === 'call' && this.routines.has(value.name.toLowerCase())) return `Calls the function ${code(value.text)}, waits for its answer, and stores it in ${t}.`;
    return `Works out ${c(value)} first, then stores the answer in ${t}.`;
  }

  private call(call: CallExpr): string {
    const n = call.name.toLowerCase();
    const args = call.args;
    if (n === 'writeln' || n === 'write') {
      if (!args.length) return n === 'writeln' ? 'Prints an empty line.' : 'Prints nothing.';
      const end = n === 'writeln' ? 'then moves to a new line.' : 'and stays on the same line.';
      return `Prints ${list(args.map(argWords), 'then')}, ${end}`;
    }
    if (n === 'readln' || n === 'read') {
      if (!args.length) return 'Waits for the user to press Enter.';
      const many = args.length > 1;
      return `Waits for the user to type ${many ? 'values' : 'something'} and press Enter, then stores ${many ? 'them' : 'it'} in ${list(args.map((a) => c(a.expr)))}.`;
    }
    if (n === 'inc' || n === 'dec') return `${n === 'inc' ? 'Adds' : 'Subtracts'} ${args[1] ? c(args[1].expr) : '`1`'} ${n === 'inc' ? 'to' : 'from'} ${args[0] ? c(args[0].expr) : 'the variable'}.`;
    if (n === 'break') return 'Leaves the loop immediately.';
    if (n === 'continue') return 'Skips to the next round of the loop.';
    if (n === 'exit') return 'Leaves this sub-program immediately.';
    if (n === 'halt') return 'Stops the whole program.';
    if (n === 'clrscr') return 'Clears the screen.';
    if (n === 'randomize') return 'Prepares the random number generator.';
    const given = args.length ? `, giving it ${list(args.map((a) => c(a.expr)))}` : '';
    return `Jumps to the procedure ${code(call.text)}${given}. When it finishes, the program carries on from here.`;
  }
}

// ---------------------------------------------------------------- begin / end / var lines
/** Notes for lines that only hold structure words. */
function structureNotes(src: string): LineNotes {
  const notes: LineNotes = {};
  // Blank out comments and strings, keeping line breaks, so words inside them are ignored.
  const clean = src.replace(/\{[^}]*\}|\(\*[\s\S]*?\*\)|\/\/[^\n]*|'[^'\n]*'/g, (m) => m.replace(/[^\n]/g, ' '));
  const lines = clean.split('\n');
  const raw = src.split('\n');
  const stack: Array<{ word: string; line: number }> = [];
  lines.forEach((text, i) => {
    const line = i + 1;
    const t = text.trim().toLowerCase();
    const opened: string[] = [];
    let closed: { word: string; line: number } | undefined;
    for (const m of t.matchAll(/\b(begin|case|end)\b/g)) {
      if (m[1] === 'end') closed = stack.pop();
      else {
        stack.push({ word: m[1], line });
        opened.push(m[1]);
      }
    }
    if (!t) {
      if (/^\s*(\{|\(\*|\/\/)/.test(raw[i] ?? '')) notes[line] = 'A comment. Pascal ignores it; it is a note for people.';
      return;
    }
    if (/^var\b/.test(t)) notes[line] = 'Starts the list of variables: boxes whose values can change.';
    else if (/^const\b/.test(t)) notes[line] = 'Starts the list of constants: values that never change.';
    else if (/^end\s*\.$/.test(t)) notes[line] = 'The end of the program. This `end` has a full stop.';
    else if (/^else\b/.test(t)) notes[line] = 'Otherwise, run this part.';
    else if (/^end\b/.test(t)) notes[line] = closed ? `Closes the \`${closed.word}\` on line ${closed.line}.` : 'Closes a block.';
    else if (/^begin$/.test(t)) notes[line] = stack.length === 1 && !lines.slice(line).some((l) => /^begin\b/i.test(l)) ? 'The program starts running here.' : 'Starts a block. Everything until its `end` belongs together.';
  });
  return notes;
}
