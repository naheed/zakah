import type { Page } from '@playwright/test';

export const USER_ID = '00000000-0000-4000-8000-000000000001';

/** Signs a test person in. The page must already be open, and reads the session when it loads next. */
export async function signIn(page: Page, id = USER_ID, email = 'test@example.com') {
    await page.evaluate(({ userId, email }) => {
        const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '');
        const expires = Math.floor(Date.now() / 1000) + 3600;
        const user = { id: userId, aud: 'authenticated', email, app_metadata: {}, user_metadata: {} };
        localStorage.setItem('sb-pcwdpsoheoiiavkeyeyx-auth-token', JSON.stringify({
            access_token: `${encode({ alg: 'HS256' })}.${encode({ sub: userId, exp: expires })}.x`,
            refresh_token: 'test',
            token_type: 'bearer',
            expires_in: 3600,
            expires_at: expires,
            user,
        }));
    }, { userId: id, email });
}
