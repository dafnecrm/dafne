import { parseEnv } from 'node:util';
import { formatEnvValue, readEnv, setEnv } from '../src/core/env-file.ts';

describe('readEnv', () => {
  it('reads the uncommented KEY=value lines, splitting on the first =', () => {
    expect(readEnv('A=1\n# B=2\nC="x y"\nD=ab==\n\nE=')).toEqual({ A: '1', C: 'x y', D: 'ab==', E: '' });
  });
});

describe('setEnv', () => {
  it('replaces the uncommented line and appends a key that is only commented', () => {
    expect(setEnv('# c\nA=1\n# B=old\nC=3\n', { A: '9', B: 'new' })).toBe('# c\nA=9\n# B=old\nC=3\nB=new\n');
  });

  it('adds a newline before appending to a file without one', () => {
    expect(setEnv('A=1', { B: '2' })).toBe('A=1\nB=2\n');
  });

  it('keeps CRLF line endings', () => {
    expect(setEnv('A=1\r\nB=2\r\n', { A: '3' })).toBe('A=3\r\nB=2\r\n');
  });
});

describe('formatEnvValue', () => {
  it('quotes values with spaces, # or quotes, and leaves URLs as they are', () => {
    expect(formatEnvValue('Dafne <a@b.it>')).toBe("'Dafne <a@b.it>'");
    expect(formatEnvValue('postgres://u:p%40@h:5432/d')).toBe('postgres://u:p%40@h:5432/d');
  });

  it('round-trips through setEnv and readEnv', () => {
    expect(readEnv(setEnv('', { K: 'a "b" #c' })).K).toBe('a "b" #c');
  });
});

describe('the apps read what setEnv writes', () => {
  it.each(['ad"min pw', "it's #1", 'back\\slash #', 'a "b" #c'])('%s reads back the same with Node', (value) => {
    expect(parseEnv(setEnv('', { K: value })).K).toBe(value);
  });

  it('reads inline comments and quoted values as Node does', () => {
    const text = "A=x # c\nB=pa#ss\nC='q' # c\nD=\"d\"  #c\n";
    expect(readEnv(text)).toEqual(parseEnv(text));
  });
});
