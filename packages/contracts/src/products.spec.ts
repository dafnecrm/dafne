import { productBodySchema, listProductsQuerySchema } from './products.ts';

/** Paths of the fields that failed, e.g. ['name']. */
function failedFields(body: unknown) {
  const result = productBodySchema.safeParse(body);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.') || issue.code);
}

describe('productBodySchema', () => {
  it('trims values', () => {
    expect(
      productBodySchema.parse({ name: '  Acme  ', price: '1.00', uomId: ' pc ' }),
    ).toEqual({
      name: 'Acme',
      price: 1,
      description: null,
      uomId: 'pc',
      units: [],
      translations: [],
    });
  });

  it('reads the translations, trimmed, blank descriptions as null', () => {
    expect(
      productBodySchema.parse({
        name: 'Screw',
        price: '1.00',
        uomId: 'pc',
        translations: [{ language: 'it', name: ' Vite ', description: '' }],
      }).translations,
    ).toEqual([{ language: 'it', name: 'Vite', description: null }]);
  });

  it('rejects a translation in the default language, twice the same one or without a name', () => {
    const body = { name: 'Screw', price: '1.00', uomId: 'pc' };
    expect(failedFields({ ...body, translations: [{ language: 'en', name: 'Screw' }] })).toEqual([
      'translations.0.language',
    ]);
    expect(
      failedFields({
        ...body,
        translations: [
          { language: 'it', name: 'Vite' },
          { language: 'it', name: 'Bullone' },
        ],
      }),
    ).toEqual(['translations.1.language']);
    expect(
      failedFields({ ...body, translations: [{ language: 'it', name: ' ', description: 'Acciaio' }] }),
    ).toEqual(['translations.0.name']);
  });

  it('drops a translation left blank, as a form sends it', () => {
    expect(
      productBodySchema.parse({
        name: 'Screw',
        price: '1.00',
        uomId: 'pc',
        translations: [{ language: 'it', name: '', description: ' ' }],
      }).translations,
    ).toEqual([]);
  });

  it('reads the price as a number, from a number or a decimal as text', () => {
    expect(productBodySchema.parse({ name: 'Acme', price: 2.5, uomId: 'pc' }).price).toBe(2.5);
    expect(productBodySchema.parse({ name: 'Acme', price: ' 2.50 ', uomId: 'pc' }).price).toBe(2.5);
    expect(failedFields({ name: 'Acme', price: '2,50', uomId: 'pc' })).toEqual(['price']);
    expect(failedFields({ name: 'Acme', price: '', uomId: 'pc' })).toEqual(['price']);
  });

  it('rejects a blank name', () => {
    expect(failedFields({ name: '   ', price: '1.00', uomId: 'pc' })).toEqual(['name']);
  });

  it('requires the base unit', () => {
    expect(failedFields({ name: 'Acme', price: '1.00' })).toEqual(['uomId']);
  });

  it('reads the units, without factors', () => {
    expect(
      productBodySchema.parse({ name: 'Acme', price: '1.00', uomId: 'pc', units: [{ uomId: ' box ' }] }).units,
    ).toEqual([{ uomId: 'box' }]);
    expect(
      failedFields({ name: 'Acme', price: '1.00', uomId: 'pc', units: [{ uomId: 'box', factor: 12 }] }),
    ).toEqual(['units.0']);
  });

  it('rejects the base unit and a unit twice', () => {
    expect(
      failedFields({
        name: 'Acme',
        price: '1.00',
        uomId: 'pc',
        units: [{ uomId: 'pc' }, { uomId: 'pack' }, { uomId: 'pack' }],
      }),
    ).toEqual(['units.0.uomId', 'units.2.uomId']);
  });

  it('rejects unknown properties such as deletedAt', () => {
    expect(
      failedFields({ name: 'Acme', deletedAt: '2026-01-01', price: '1.00', uomId: 'pc' }),
    ).toEqual(['unrecognized_keys']);
  });
});

describe('listProductsQuerySchema', () => {
  it('turns limit and offset into numbers', () => {
    expect(
      listProductsQuerySchema.parse({ limit: '10', offset: '20' }),
    ).toEqual({ limit: 10, offset: 20 });
  });

  it('rejects an unknown sort field and a limit over 100', () => {
    const result = listProductsQuerySchema.safeParse({
      sortBy: 'password',
      limit: '500',
    });
    expect(result.success).toBe(false);
  });
});
