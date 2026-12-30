import { test, expect, Locator, Page } from '@playwright/test';

/**
 * The backend module the extension adds for administrators.
 *
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

const BE_USER = process.env.TYPO3_ADMIN_USER || 'admin';
const BE_PASSWORD = process.env.TYPO3_BACKEND_PASSWORD || process.env.TYPO3_ADMIN_PASS || 'Joh316!!';

// TYPO3 derives a module's route from its identifier, not from its parent:
// ModuleFactory turns `nr_passkeys_fe` into /module/nr/passkeys/fe unless the
// registration sets an explicit `path`, and Configuration/Backend/Modules.php
// sets none. A wrong URL does not fail loudly — TYPO3 redirects to the user's
// start module, and every assertion then runs against the Dashboard.
const MODULE_URL = '/typo3/module/nr/passkeys/fe';

async function loginToBackend(page: Page): Promise<boolean> {
    await page.goto('/typo3/login');
    await page.waitForLoadState('networkidle');

    const username = page.locator('input[name="username"]');
    if (!await username.isVisible({ timeout: 5000 }).catch(() => false)) {
        return false;
    }

    await username.fill(BE_USER);
    await page.locator('input[name="p_field"]').fill(BE_PASSWORD);
    await page.locator('#t3-login-submit').click();
    await page.waitForLoadState('networkidle');

    return !page.url().includes('/login');
}

async function confirmSudo(page: Page): Promise<void> {
    const password = page.locator('typo3-backend-security-sudo-mode-form input[name="password"]');
    await expect(password).toBeVisible();
    await password.fill(BE_PASSWORD);
    await password.press('Enter');
}

async function openE2eGroup(page: Page): Promise<Locator> {
    await page.goto(MODULE_URL);
    await page.waitForLoadState('networkidle');

    return (page.frame('list_frame') ?? page).locator('#passkey-fe-groups-table tbody tr', { hasText: 'E2E group' });
}

async function saveGroup(page: Page, row: Locator): Promise<unknown> {
    const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/nr-passkeys-fe/admin/update-enforcement') && r.status() !== 422),
        row.locator('button[type="submit"]').click(),
        confirmSudo(page),
    ]);
    expect(response.status(), 'the save has to succeed').toBe(200);

    return response.json();
}

// Put the seed back even when an assertion failed: the seed runs once per
// provisioned instance, and a Playwright retry would otherwise start from the
// saved level and fail its first assertion. Group uid 1 is the "E2E group"
// e2e_provision_seed inserts.
async function restoreE2eGroup(page: Page): Promise<void> {
    await page.goto(MODULE_URL);
    await page.waitForLoadState('networkidle');
    const status = await (page.frame('list_frame') ?? page).evaluate(async () => {
        const url = (window as unknown as { TYPO3: { settings: { ajaxUrls: Record<string, string> } } })
            .TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_update_enforcement;
        const body = new URLSearchParams({ groupUid: '1', enforcement: 'off', gracePeriodDays: '0' });
        return (await fetch(url, { method: 'POST', body })).status;
    });
    expect(status, 'restoring the seeded level has to succeed').toBe(200);
}

test.describe('Backend module', () => {
    test('an administrator reaches the module and it renders its own content', async ({ page }) => {
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        await page.goto(MODULE_URL);
        await page.waitForLoadState('networkidle');

        // The module URL must resolve rather than redirect to the start module.
        expect(page.url()).toContain('/module/nr/passkeys/fe');

        const frame = page.frame('list_frame') ?? page;
        const body = await frame.locator('body').textContent();
        expect((body || '').toLowerCase()).toContain('passkey');
    });

    test('the enforcement form stores the level of a frontend user group', async ({ page }) => {
        // Seeded by e2e_provision_seed: "E2E group" at level off, no members.
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        let row = await openE2eGroup(page);
        const select = row.locator('select.passkey-fe-enforcement-select');
        await expect(select).toHaveValue('off');

        try {
            await select.selectOption('encourage');
            await expect(row.getByRole('status')).not.toBeEmpty();
            expect(await saveGroup(page, row)).toMatchObject({ status: 'ok', enforcement: 'encourage' });
            await expect(page.locator('typo3-notification-message').first()).toBeVisible();
            await expect(row.getByRole('status')).toBeEmpty();

            // The level survives a reload: it was written, not only shown.
            row = await openE2eGroup(page);
            await expect(row.locator('select.passkey-fe-enforcement-select')).toHaveValue('encourage');
        } finally {
            await restoreE2eGroup(page);
        }
    });

    test('a group without a grace period gets one proposed, and a 0 entered on purpose stays', async ({ page }) => {
        // The seed names no days, so the group has the column default 0.
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        let row = await openE2eGroup(page);
        let days = row.locator('input[name="gracePeriodDays"]');
        await expect(days).toHaveValue('0');
        await expect(days).toBeDisabled();

        try {
            await row.locator('select.passkey-fe-enforcement-select').selectOption('required');
            await expect(days).toHaveValue('14');
            await expect(row.getByRole('status')).toContainText('14');

            await days.fill('0');
            expect(await saveGroup(page, row)).toMatchObject({ status: 'ok', enforcement: 'required' });

            row = await openE2eGroup(page);
            days = row.locator('input[name="gracePeriodDays"]');
            await expect(row.locator('select.passkey-fe-enforcement-select')).toHaveValue('required');
            await expect(days).toHaveValue('0');
            await expect(days).toBeEnabled();
        } finally {
            await restoreE2eGroup(page);
        }
    });

    test('the enforcement route refuses a level the select does not offer', async ({ page }) => {
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        await page.goto(MODULE_URL);
        await page.waitForLoadState('networkidle');
        const frame = page.frame('list_frame') ?? page;

        // The route URL with its token, as TYPO3 issued it to this session.
        const request = frame.evaluate(async () => {
            const url = (window as unknown as { TYPO3: { settings: { ajaxUrls: Record<string, string> } } })
                .TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_update_enforcement;
            const body = new URLSearchParams({ groupUid: '1', enforcement: 'mandatory' });
            const response = await fetch(url, { method: 'POST', body });
            if (response.status !== 422) {
                return response.status;
            }
            const moduleName = '@typo3/backend/security/element/sudo-mode.js';
            const { initiateSudoModeModal } = await import(moduleName);
            await initiateSudoModeModal((await response.json()).sudoModeInitialization);
            return (await fetch(url, { method: 'POST', body })).status;
        });
        const [status] = await Promise.all([request, confirmSudo(page)]);
        expect(status).toBe(400);
    });

    test('the help page renders its infoboxes with their severities', async ({ page }) => {
        // The help page carries three of the module's four infoboxes, and on
        // TYPO3 13 a wrongly typed `state` takes the whole page down with a
        // 503. The dashboard's own infobox only renders once every user has a
        // passkey, so this page is where the argument is actually exercised.
        // Asserting the callout classes pins the state-to-severity mapping too.
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        const response = await page.goto(`${MODULE_URL}/help`);
        await page.waitForLoadState('networkidle');
        expect(response?.status(), 'the help route has to render, not redirect or fail').toBe(200);

        const frame = page.frame('list_frame') ?? page;
        for (const severity of ['info', 'warning', 'notice']) {
            await expect(
                frame.locator(`.callout.callout-${severity}`),
                `an infobox with severity "${severity}" has to render`,
            ).toHaveCount(1);
        }
    });

    test('the passkey lookup lists the stored credentials of a frontend user', async ({ page }) => {
        // Seeded by e2e_provision_seed: fe_user 2 with one credential,
        // "E2E lookup key". The route URL TYPO3 issues already carries its
        // ?token=; the uid has to arrive as a query argument of its own, or
        // the backend refuses the request (401 on 14.3, a login redirect on
        // 13.4) and the table never fills.
        expect(await loginToBackend(page), 'the backend login has to succeed').toBe(true);

        await page.goto(MODULE_URL);
        await page.waitForLoadState('networkidle');
        const frame = page.frame('list_frame') ?? page;

        await frame.locator('#passkey-fe-user-uid-input').fill('2');
        const [response] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/nr-passkeys-fe/admin/list')),
            frame.locator('#passkey-fe-load-user').click(),
        ]);

        expect(response.status(), 'the list request has to succeed').toBe(200);
        const url = new URL(response.url());
        expect(url.searchParams.get('feUserUid')).toBe('2');
        expect(url.searchParams.get('token') ?? '', 'the token must not swallow the uid').not.toContain('?');

        const data = await response.json();
        expect(data.feUserUid).toBe(2);
        expect(data.count).toBe(1);
        expect(data.credentials[0].label).toBe('E2E lookup key');

        await expect(frame.locator('#passkey-fe-credentials-body')).toContainText('E2E lookup key');
    });

    test('searching by email opens the matching account from the overview', async ({ page }) => {
        expect(await loginToBackend(page)).toBe(true);
        await page.goto(MODULE_URL);
        await page.waitForLoadState('networkidle');
        const frame = page.frame('list_frame') ?? page;
        const users = frame.locator('#passkey-fe-users');
        await users.locator('input[name="search"]').fill('lookup@example.com');
        await users.locator('button[type="submit"]').first().click();

        await expect(users.locator('[data-passkey-user]')).toHaveCount(1);
        await expect(users.locator('tbody')).toContainText('E2E Lookup');
        await users.locator('[data-passkey-user="2"]').click();
        await expect(frame.locator('#passkey-fe-credentials-body')).toContainText('E2E lookup key');
    });

    test('the module is not reachable without a backend session', async ({ page }) => {
        await page.context().clearCookies();

        await page.goto(MODULE_URL);
        await page.waitForLoadState('networkidle');

        // TYPO3 sends an unauthenticated request to the login screen.
        await expect(page.locator('input[name="username"]')).toBeVisible({ timeout: 10_000 });
    });
});
