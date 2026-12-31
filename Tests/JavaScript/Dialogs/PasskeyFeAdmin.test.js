/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

/**
 * The actions of the backend module in the SHIPPED PasskeyFeAdmin.js, together
 * with TYPO3's own dialog, password dialog and AJAX modules. This file runs once
 * for each supported TYPO3 version (see vitest.config.js).
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { backendServer, closeDialog, dialogsClosed, enterPassword, inDialog, press } from '../support/backendDialogs.js';

const notifications = [];
vi.mock('@typo3/backend/notification.js', () => ({
    default: {
        success: () => notifications.push('success'),
        error: () => notifications.push('error'),
        warning: () => notifications.push('warning'),
    },
}));

const SAVE = ['save a group', 'days', false, '/enforcement', { groupUid: '1', enforcement: 'required', gracePeriodDays: '5' }];
const REVOKE = ['revoke a passkey', 'revoke', true, '/remove', { feUserUid: '42', credentialUid: '7' }];
const REVOKE_ALL = ['revoke all passkeys', 'passkey-fe-revoke-all', true, '/revoke-all', { feUserUid: '42' }];
const UNLOCK = ['unlock a user', 'passkey-fe-unlock-user', false, '/unlock', { feUserUid: '42', username: 'jdoe' }];
const RESET = ['reset the grace period', 'passkey-fe-reset-grace', true, '/reset-grace', { feUserUid: '42' }];

const MARKUP = `
    <table><tbody><tr>
        <td>
            <select name="enforcement" form="group" data-original-value="required"><option value="required" selected>Required</option></select>
            <input id="days" type="number" name="gracePeriodDays" form="group" value="5" data-original-value="5" data-proposal="14">
            <div role="status"></div>
        </td>
        <td><form class="passkey-fe-enforcement-form" id="group" data-group-uid="1"><button>Save</button></form></td>
    </tr></tbody></table>
    <input id="passkey-fe-user-uid-input" value="42">
    <button id="revoke" data-credential-uid="7">Revoke</button>
    <button id="passkey-fe-revoke-all">Revoke all</button>
    <button id="passkey-fe-unlock-user">Unlock</button>
    <button id="passkey-fe-reset-grace">Reset grace period</button>`;

let admin;
let server;

beforeAll(async () => {
    const route = (name) => 'http://localhost/' + name;
    globalThis.TYPO3 = {
        lang: {},
        configuration: { username: 'admin' },
        settings: {
            ajaxUrls: {
                icons: route('icons'),
                nr_passkeys_fe_admin_list: route('list'),
                nr_passkeys_fe_admin_remove: route('remove'),
                nr_passkeys_fe_admin_revoke_all: route('revoke-all'),
                nr_passkeys_fe_admin_unlock: route('unlock'),
                nr_passkeys_fe_admin_reset_grace_period: route('reset-grace'),
                nr_passkeys_fe_admin_update_enforcement: route('enforcement'),
            },
        },
    };
    admin = (await import('../../../Resources/Public/JavaScript/PasskeyFeAdmin.js')).default;
});

beforeEach(() => {
    const parsed = new DOMParser().parseFromString(MARKUP, 'text/html');
    document.body.replaceChildren(...parsed.body.childNodes);
    admin.initialize();
    document.getElementById('revoke').addEventListener('click', (event) => admin.handleRevokeSingle(event));
    admin.currentFeUserUid = 42;
    notifications.length = 0;
    server = backendServer();
    vi.spyOn(window, 'focus').mockImplementation(() => {});
    vi.spyOn(window, 'prompt').mockReturnValue('jdoe');
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

/** Use a control as the keyboard does, and confirm the action where it asks. */
async function use([, id, confirms]) {
    const control = document.getElementById(id);
    control.focus();
    if (control.form) {
        control.form.requestSubmit();
    } else {
        control.click();
    }
    if (confirms) {
        await press('ok');
    }
    return control;
}

const reported = (...expected) => vi.waitFor(() => expect(notifications).toEqual(expected), { timeout: 2000 });
const focused = (control) => vi.waitFor(() => expect(document.activeElement).toBe(control), { timeout: 2000 });

describe('an action that is confirmed', () => {
    it.each([SAVE, REVOKE, REVOKE_ALL, UNLOCK, RESET])('is sent once: %s', async (...action) => {
        const [, , , url, body] = action;
        await use(action);
        await enterPassword();
        await reported('success');
        await dialogsClosed();

        expect(server.sent).toEqual([{ url, body }]);
    });
});

describe('an action that is not confirmed', () => {
    it.each([
        ['with the cancel button', () => press('cancel')],
        ['by closing the dialog', () => closeDialog()],
    ])('is not sent: %s', async (_, leave) => {
        for (const [, id] of [REVOKE, REVOKE_ALL, RESET]) {
            const control = document.getElementById(id);
            control.focus();
            control.click();
            await leave();
            await dialogsClosed();
            await focused(control);
        }

        expect(fetch.mock.calls.filter(([request]) => request.method === 'POST')).toEqual([]);
        expect(notifications).toEqual([]);
    });

    it('names the action and the question', async () => {
        document.getElementById('passkey-fe-revoke-all').click();
        await inDialog('button[name="ok"]');

        expect(document.querySelector('typo3-backend-modal .t3js-modal-title').textContent).toContain('Revoke all passkeys');
        expect(document.querySelector('typo3-backend-modal .t3js-modal-body').textContent).toContain('Revoke ALL passkeys');
        await press('cancel');
        await dialogsClosed();
    });
});

describe('focus after the password dialog', () => {
    it.each([SAVE, REVOKE_ALL, RESET])('returns to the control: %s', async (...action) => {
        const control = await use(action);
        await enterPassword();
        await reported('success');
        await dialogsClosed();

        await focused(control);
    });

    it.each([SAVE, REVOKE_ALL, RESET])('returns when the dialog is closed: %s', async (...action) => {
        const control = await use(action);
        await inDialog('input[type="password"]');
        await closeDialog();
        await reported('error');
        await dialogsClosed();

        await focused(control);
        expect(server.sent).toEqual([]);
    });

    it('stays where the user moved it before the answer', async () => {
        const other = document.getElementById('passkey-fe-user-uid-input');
        const answer = server.answer;
        let release;
        server.answer = async (url) => {
            await new Promise((resolve) => {
                release = resolve;
            });
            return answer(url);
        };
        await use(SAVE);
        await enterPassword();
        await vi.waitFor(() => expect(server.sent).toHaveLength(1));
        await dialogsClosed();
        other.focus();
        release();
        await reported('success');

        expect(document.activeElement).toBe(other);
    });

    it.each([
        ['stays disabled', UNLOCK],
        ['is gone', REVOKE],
    ])('goes to the module when the control %s', async (_, action) => {
        const control = await use(action);
        await inDialog('input[type="password"]');
        if (action === REVOKE) {
            control.remove();
        }
        await enterPassword();
        await reported('success');
        await dialogsClosed();

        await vi.waitFor(() => expect(window.focus).toHaveBeenCalled());
    });
});
