import { createUserSource } from './users.controller.js';

describe('createUserSource', () => {
  it('reads the app, the origin and the language of the request', () => {
    expect(
      createUserSource({
        'x-dafne-app': 'hr',
        origin: 'https://hr-web.dafne.localhost',
        'accept-language': 'it',
      }),
    ).toEqual({ app: 'hr', origin: 'https://hr-web.dafne.localhost', acceptLanguage: 'it' });
  });

  it('ignores a missing or invalid app name', () => {
    expect(createUserSource({}).app).toBeUndefined();
    expect(createUserSource({ 'x-dafne-app': 'HR; drop' }).app).toBeUndefined();
    expect(createUserSource({ 'x-dafne-app': '' }).app).toBeUndefined();
  });
});
