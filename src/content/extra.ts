import { pas } from './util';

/**
 * Pascal that is NOT in the Grade 11 tute or the exam. It is here because it makes the
 * syllabus ideas easier to understand, or answers a question students ask.
 * The Revision page always labels it "Beyond the syllabus". Every program is run by a test.
 */
export interface Extra {
  id: string;
  title: string;
  /** Which syllabus idea this grows out of. */
  builds: string;
  text: string;
  code?: string;
  inputs?: string[];
}

export const EXTRAS: Extra[] = [
  {
    id: 'strings', title: 'Take text apart', builds: 'datatypes',
    text: 'A `string` is a row of characters, a little like an array. `length` counts them, `upcase` makes one character a capital, and `copy(text, start, count)` cuts out a piece.',
    code: pas`
program TextTools;
var
  name : string;
begin
  name := 'nimali perera';
  writeln('Characters: ', length(name));
  writeln('First letter: ', name[1]);
  writeln('As a capital: ', upcase(name[1]));
  writeln('First name: ', copy(name, 1, 6));
end.
`,
  },
  {
    id: 'random', title: 'Let the computer pick a number', builds: 'programs',
    text: 'The number guessing game in the tute uses a fixed secret number and says a real version would use random. This is how: `randomize` once at the start, then `random(6)` gives 0 to 5. Add 1 to get 1 to 6. Run it a few times.',
    code: pas`
program Dice;
var
  dice, i : integer;
begin
  randomize;
  for i := 1 to 5 do
  begin
    dice := random(6) + 1;
    writeln('You rolled ', dice);
  end;
end.
`,
  },
  {
    id: 'search', title: 'Find a value in an array', builds: 'arrayloops',
    text: 'Look at each box in turn until you find the value. Programmers call this a **linear search**. It uses only things you know: an array, a loop, an `if` and a `boolean`.',
    code: pas`
program FindMark;
var
  marks : array[0..5] of integer;
  i, wanted : integer;
  found : boolean;
begin
  marks[0] := 45;
  marks[1] := 72;
  marks[2] := 38;
  marks[3] := 91;
  marks[4] := 60;
  marks[5] := 55;
  wanted := 91;
  found := false;
  for i := 0 to 5 do
    if marks[i] = wanted then
    begin
      found := true;
      writeln('Found ', wanted, ' in box ', i);
    end;
  if not found then
    writeln(wanted, ' is not in the array');
end.
`,
  },
  {
    id: 'sort', title: 'Put an array in order', builds: 'arrayloops',
    text: 'Compare each pair of neighbours and swap them when they are the wrong way round. Big numbers move to the end like bubbles, so this is called a **bubble sort**. Run it, then press **Show me what happened** to see the boxes swap.',
    code: pas`
program SortMarks;
var
  marks : array[0..4] of integer;
  i, pass, temp : integer;
begin
  marks[0] := 72;
  marks[1] := 45;
  marks[2] := 91;
  marks[3] := 38;
  marks[4] := 60;
  for pass := 1 to 4 do
    for i := 0 to 3 do
      if marks[i] > marks[i + 1] then
      begin
        temp := marks[i];
        marks[i] := marks[i + 1];
        marks[i + 1] := temp;
      end;
  for i := 0 to 4 do
    write(marks[i], ' ');
  writeln;
end.
`,
  },
  {
    id: 'rounding', title: 'Turn a decimal into a whole number', builds: 'arithmetic',
    text: 'You cannot store a `real` in an `integer`. These two functions change it into a whole number first. `round` goes to the nearest one. `trunc` cuts off everything after the point.',
    code: pas`
program WholeNumbers;
var
  average : real;
  marks : integer;
begin
  average := 200 / 3;
  writeln('Average: ', average:0:2);
  marks := round(average);
  writeln('round: ', marks);
  marks := trunc(average);
  writeln('trunc: ', marks);
end.
`,
  },
  {
    id: 'own-computer', title: 'Run Pascal on your own computer', builds: 'intro',
    text: 'PascalPath runs your programs inside the browser, so you need nothing else to learn. If you want Pascal on your own computer, look for **Free Pascal**. It is a free compiler. School computers may have Turbo Pascal or Dev-Pascal, which use the same language.\n\n1. Type your program and save it with a name that ends in `.pas`.\n2. Compile it. The compiler checks the whole program and lists any mistakes.\n3. Run the program it made.\n\nIf the window closes before you can read it, add `readln;` just before the last `end.` so the program waits for you to press Enter.',
  },
];
