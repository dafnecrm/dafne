import { multiplyDecimal, optionalUuid, requiredUuid, translated } from './common.ts';
import { msg } from './messages/index.ts';

const UUID = '0193f1e2-7c4a-7b3d-9e8f-1a2b3c4d5e6f';
const error = msg('common.number.invalid');

describe('requiredUuid', () => {
  const schema = requiredUuid(error);

  it('takes a uuid, trimmed', () => {
    expect(schema.parse(` ${UUID} `)).toBe(UUID);
  });

  it('rejects a blank value, a number and text that is not a uuid', () => {
    for (const value of ['', '  ', 42, 'abc', UUID.slice(1), undefined, null]) {
      expect(schema.safeParse(value).success).toBe(false);
    }
  });
});

describe('optionalUuid', () => {
  const schema = optionalUuid(error);

  it('turns blank, null and missing into null', () => {
    for (const value of ['', '  ', null, undefined]) {
      expect(schema.parse(value)).toBeNull();
    }
  });

  it('takes a uuid and rejects anything else', () => {
    expect(schema.parse(UUID)).toBe(UUID);
    expect(schema.safeParse('abc').success).toBe(false);
  });
});

describe('multiplyDecimal', () => {
  it('multiplies a decimal and rounds it to the scale', () => {
    expect(multiplyDecimal(2.5, 12, 2)).toBe(30);
    expect(multiplyDecimal(12, 0.001, 6)).toBe(0.012);
    expect(multiplyDecimal(1.005, 1, 2)).toBe(1.01);
    expect(multiplyDecimal(-3.1, 2, 2)).toBe(-6.2);
  });
});

describe('translated', () => {
  const product = {
    name: 'Screw',
    description: 'Steel' as string | null,
    translations: [{ language: 'it', name: 'Vite', description: null }],
  };

  it('picks the translation of the language', () => {
    expect(translated(product, 'name', 'it')).toBe('Vite');
  });

  it("falls back to the record's own text", () => {
    expect(translated(product, 'name', 'en')).toBe('Screw');
    expect(translated(product, 'description', 'it')).toBe('Steel');
    const plain: { name: string; translations?: { language: string; name: string }[] } = { name: 'Screw' };
    expect(translated(plain, 'name', 'it')).toBe('Screw');
  });
});
