import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { admin } from 'better-auth/plugins';
import { adminPluginOptions, authOptions } from '@dafne/auth-options';
import { trustDeviceToken } from './complete.js';
import { twoFactorPlugins } from './plugins.js';

/*
 * The sign-in with a second factor, through Better Auth's handler, on its
 * memory adapter: the same plugins as createAuth.
 */

const BASE = 'http://localhost:3000';
const SECRET = 'a-test-secret-that-is-long-enough-1234';

type Row = Record<string, unknown>;

function setup() {
  const db: Record<string, Row[]> = { user: [], session: [], account: [], verification: [], twoFactor: [], passkey: [] };
  const sent: { userId: string; code: string; minutes: number }[] = [];
  let ttl = 10;
  const auth = betterAuth({
    ...authOptions,
    secret: SECRET,
    baseURL: BASE,
    database: memoryAdapter(db),
    emailAndPassword: { enabled: true },
    plugins: [
      admin(adminPluginOptions),
      ...twoFactorPlugins({
        rpID: 'localhost',
        codeTtlMinutes: async () => ttl,
        sendCode: async ({ user, code, minutes }) => {
          sent.push({ userId: user.id, code, minutes });
        },
      }),
    ],
  });

  /** A browser: keeps the cookies the server sets. */
  const jar = new Map<string, string>();
  async function call(path: string, { method = 'POST', body }: { method?: string; body?: unknown } = {}) {
    const response = await auth.handler(
      new Request(`${BASE}/api/auth${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          origin: BASE,
          cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
        },
        body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [pair, ...attributes] = cookie.split(';');
      const [name, ...value] = pair.split('=');
      const expired = attributes.some((a) => /max-age=0\b/i.test(a.trim()));
      if (expired || value.join('=') === '') {
        jar.delete(name);
      } else {
        jar.set(name, value.join('='));
      }
    }
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as Record<string, any> };
  }

  async function createUser(fields: Row = {}) {
    await auth.api.signUpEmail({
      body: { email: 'ada@example.com', password: 'Str0ng!pass', name: 'Ada Lovelace', firstname: 'Ada', lastname: 'Lovelace' },
    });
    const user = db.user[0];
    Object.assign(user, { twoFactorEnabled: true, ...fields });
    // Signing up signed them in: start signed out.
    db.session.length = 0;
    return user;
  }

  const signIn = () => call('/sign-in/email', { body: { email: 'ada@example.com', password: 'Str0ng!pass' } });
  const hasSession = () => [...jar.keys()].some((name) => name.endsWith('dafne.session_token'));

  return { auth, db, sent, jar, call, createUser, signIn, hasSession, setTtl: (minutes: number) => (ttl = minutes) };
}

describe('sign-in with a second factor', () => {
  it('signs in without a second factor when 2FA is off', async () => {
    const t = setup();
    await t.createUser({ twoFactorEnabled: false });

    const { body } = await t.signIn();

    expect(body.twoFactorRedirect).toBeUndefined();
    expect(t.hasSession()).toBe(true);
  });

  it('asks for an emailed code valid for the minutes admins set, and signs in with it', async () => {
    const t = setup();
    const user = await t.createUser();
    t.setTtl(7);

    const signIn = await t.signIn();
    expect(signIn.body).toMatchObject({ twoFactorRedirect: true });
    expect(t.hasSession()).toBe(false);

    const challenge = await t.call('/two-factor/challenge', { method: 'GET' });
    expect(challenge.body).toEqual({
      channels: [{ id: 'email', destination: 'a***@example.com' }],
      trustDeviceAllowed: false,
      codeTtlMinutes: 7,
    });

    expect((await t.call('/two-factor/send-otp')).status).toBe(200);
    expect(t.sent).toEqual([{ userId: user.id, code: expect.stringMatching(/^\d{6}$/), minutes: 7 }]);
    const stored = t.db.verification.find((row) => String(row.identifier).startsWith('2fa-otp-'))!;
    const minutesLeft = (new Date(stored.expiresAt as string).getTime() - Date.now()) / 60_000;
    expect(minutesLeft).toBeGreaterThan(6.9);
    expect(minutesLeft).toBeLessThanOrEqual(7);
    // Stored hashed, never as sent.
    expect(String(stored.value)).not.toContain(t.sent[0].code);

    const wrong = await t.call('/two-factor/verify-otp', { body: { code: '000000' === t.sent[0].code ? '111111' : '000000' } });
    expect(wrong.status).toBe(401);

    // Trust isn't allowed for this user: asked for, not granted.
    const right = await t.call('/two-factor/verify-otp', { body: { code: t.sent[0].code, trustDevice: true } });
    expect(right.status).toBe(200);
    expect(t.hasSession()).toBe(true);
    expect([...t.jar.keys()].some((name) => name.endsWith('trust_device'))).toBe(false);
  });

  it('refuses an expired code', async () => {
    const t = setup();
    await t.createUser();
    await t.signIn();
    await t.call('/two-factor/send-otp');
    const stored = t.db.verification.find((row) => String(row.identifier).startsWith('2fa-otp-'))!;
    stored.expiresAt = new Date(Date.now() - 1000);

    const { status, body } = await t.call('/two-factor/verify-otp', { body: { code: t.sent[0].code } });

    expect(status).toBe(400);
    expect(body.code).toBe('OTP_HAS_EXPIRED');
    expect(t.hasSession()).toBe(false);
  });

  it('trusts the device when allowed: the next sign-in asks nothing', async () => {
    const t = setup();
    const user = await t.createUser({ twoFactorTrustDevice: true });
    await t.signIn();
    expect((await t.call('/two-factor/challenge', { method: 'GET' })).body.trustDeviceAllowed).toBe(true);
    await t.call('/two-factor/send-otp');
    await t.call('/two-factor/verify-otp', { body: { code: t.sent[0].code, trustDevice: true } });

    const trust = [...t.jar].find(([name]) => name.endsWith('trust_device'));
    expect(trust).toBeDefined();
    // The plugin's token is the one completeSignIn makes for passkeys.
    const [token, identifier] = decodeURIComponent(trust![1]).split('.')[0].split('!');
    expect(trustDeviceToken(SECRET, String(user.id), identifier)).toBe(token);

    await t.call('/sign-out');
    const again = await t.signIn();
    expect(again.body.twoFactorRedirect).toBeUndefined();
    expect(t.hasSession()).toBe(true);
  });

  it('offers email as the fallback while passkey is the only channel and none is enrolled', async () => {
    const t = setup();
    const user = await t.createUser({ twoFactorChannels: 'passkey' });
    await t.signIn();

    expect((await t.call('/two-factor/challenge', { method: 'GET' })).body.channels).toEqual([
      { id: 'email', destination: 'a***@example.com' },
    ]);

    t.db.passkey.push({ id: 'p1', userId: user.id, credentialID: 'cred-1', publicKey: 'AA==', counter: 0, deviceType: 'singleDevice', backedUp: false });
    expect((await t.call('/two-factor/challenge', { method: 'GET' })).body.channels).toEqual([{ id: 'passkey' }]);
    const send = await t.call('/two-factor/send-otp');
    expect(send.status).toBe(403);
    expect(send.body.code).toBe('TWO_FACTOR_CHANNEL_NOT_ALLOWED');
  });

  it('gives a passkey challenge over the user’s passkeys, and counts failed answers', async () => {
    const t = setup();
    const user = await t.createUser({ twoFactorChannels: 'email,passkey' });
    t.db.passkey.push({ id: 'p1', userId: user.id, credentialID: 'cred-1', publicKey: 'AA==', counter: 0, deviceType: 'singleDevice', backedUp: false, transports: 'internal' });
    await t.signIn();

    expect((await t.call('/two-factor/challenge', { method: 'GET' })).body.channels).toEqual([
      { id: 'passkey' },
      { id: 'email', destination: 'a***@example.com' },
    ]);

    for (let attempt = 0; attempt < 5; attempt++) {
      const options = await t.call('/two-factor/passkey/options');
      expect(options.body).toMatchObject({ rpId: 'localhost', allowCredentials: [{ id: 'cred-1' }] });
      const answer = await t.call('/two-factor/passkey/verify', {
        body: { response: { id: 'cred-1', rawId: 'cred-1', type: 'public-key', response: {} } },
      });
      expect(answer.status).toBe(401);
      expect(answer.body.code).toBe('PASSKEY_VERIFICATION_FAILED');
    }
    await t.call('/two-factor/passkey/options');
    const blocked = await t.call('/two-factor/passkey/verify', { body: { response: { id: 'cred-1' } } });
    expect(blocked.body.code).toBe('TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE');
    // The pending sign-in is gone: the password again.
    expect((await t.call('/two-factor/challenge', { method: 'GET' })).status).toBe(401);
    expect(t.hasSession()).toBe(false);
  });

  it('answers 401 to the second step without a pending sign-in', async () => {
    const t = setup();
    await t.createUser();

    expect((await t.call('/two-factor/challenge', { method: 'GET' })).status).toBe(401);
    expect((await t.call('/two-factor/passkey/options')).status).toBe(401);
    expect((await t.call('/two-factor/send-otp')).status).toBe(401);
  });
});

describe('what users may not do', () => {
  it('turn 2FA on or off themselves, or turn it on through the OTP endpoints', async () => {
    const t = setup();
    await t.createUser({ twoFactorEnabled: false });
    await t.signIn();

    for (const path of ['/two-factor/enable', '/two-factor/disable']) {
      const { status, body } = await t.call(path, { body: { password: 'Str0ng!pass' } });
      expect(status).toBe(403);
      expect(body.code).toBe('TWO_FACTOR_ADMIN_MANAGED');
    }
    // With a session, send-otp then verify-otp would turn it on.
    expect((await t.call('/two-factor/send-otp')).status).toBe(403);
    expect(t.db.user[0].twoFactorEnabled).toBe(false);
  });

  it('sign in with a passkey alone', async () => {
    const t = setup();
    expect((await t.call('/passkey/generate-authenticate-options', { method: 'GET' })).status).toBe(403);
    expect((await t.call('/passkey/verify-authentication', { body: { response: {} } })).status).toBe(403);
  });

  it('enroll a passkey unless allowed to use one', async () => {
    const t = setup();
    await t.createUser({ twoFactorEnabled: false, twoFactorChannels: 'email' });
    await t.signIn();
    const refused = await t.call('/passkey/generate-register-options', { method: 'GET' });
    expect(refused.status).toBe(403);

    t.db.user[0].twoFactorChannels = 'email,passkey';
    // The session caches the user: sign in again to read the change.
    await t.call('/sign-out');
    await t.signIn();
    const allowed = await t.call('/passkey/generate-register-options', { method: 'GET' });
    expect(allowed.status).toBe(200);
    expect(allowed.body.rp).toEqual({ id: 'localhost', name: 'Dafne' });
  });
});
