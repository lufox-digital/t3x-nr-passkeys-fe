/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

/**
 * Tests for the keyboard focus after the dialogs of the backend module in the
 * SHIPPED PasskeyFeAdmin.js. The dialogs behave like those of TYPO3 13.4: they
 * take the focus, and nobody gives it back when they close.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

/**
 * Stand-in for the element that Modal.confirm() and the password dialog open.
 */
function openDialog(...buttons) {
    const dialog = document.createElement('typo3-backend-modal');
    dialog.append(...buttons.map((name) => {
        const button = document.createElement('button');
        button.name = name;
        button.addEventListener('click', () => button.dispatchEvent(new CustomEvent('confirm.button.' + name, { bubbles: true })));
        return button;
    }));
    dialog.hideModal = () => {
        dialog.remove();
        dialog.dispatchEvent(new CustomEvent('typo3-modal-hidden'));
    };
    document.body.append(dialog);
    dialog.querySelector('button').focus();
    return dialog;
}

vi.mock('@typo3/backend/modal.js', () => ({
    default: { confirm: () => openDialog('cancel', 'ok') },
}));

const notifications = [];
vi.mock('@typo3/backend/notification.js', () => ({
    default: {
        success: () => notifications.push('success'),
        error: () => notifications.push('error'),
        warning: () => notifications.push('warning'),
    },
}));

/** What happens between the request and its answer. */
let password = null;
vi.mock('@typo3/core/ajax/ajax-request.js', () => ({
    default: class AjaxRequest {
        withQueryArguments() { return this; }

        async get() {
            return { resolve: async () => ({ credentials: [] }) };
        }

        addMiddleware() { return this; }

        async post() {
            await password();
            return { resolve: async () => ({ status: 'ok' }) };
        }
    },
}));

const ACTIONS = [
    ['save a group', 'days', null],
    ['revoke all passkeys', 'passkey-fe-revoke-all', 'ok'],
    ['reset the grace period', 'passkey-fe-reset-grace', 'ok'],
];
const CONFIRMED = [
    ['revoke a passkey', 'revoke'],
    ['revoke all passkeys', 'passkey-fe-revoke-all'],
    ['reset the grace period', 'passkey-fe-reset-grace'],
];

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

beforeAll(async () => {
    globalThis.TYPO3 = {
        lang: {},
        settings: {
            ajaxUrls: {
                nr_passkeys_fe_admin_list: '/list',
                nr_passkeys_fe_admin_remove: '/remove',
                nr_passkeys_fe_admin_revoke_all: '/revoke-all',
                nr_passkeys_fe_admin_unlock: '/unlock',
                nr_passkeys_fe_admin_reset_grace_period: '/reset-grace',
                nr_passkeys_fe_admin_update_enforcement: '/enforcement',
            },
        },
    };
    admin = (await import('../../Resources/Public/JavaScript/PasskeyFeAdmin.js')).default;
});

beforeEach(() => {
    const parsed = new DOMParser().parseFromString(MARKUP, 'text/html');
    document.body.replaceChildren(...parsed.body.childNodes);
    admin.initialize();
    document.getElementById('revoke').addEventListener('click', (event) => admin.handleRevokeSingle(event));
    admin.currentFeUserUid = 42;
    notifications.length = 0;
    password = async () => openDialog('verify').hideModal();
    vi.spyOn(window, 'focus').mockImplementation(() => {});
    vi.spyOn(window, 'prompt').mockReturnValue('jdoe');
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Use a control as the keyboard does, and answer the confirmation if there is one. */
function use(id, answer = null) {
    const control = document.getElementById(id);
    control.focus();
    if (control.form) {
        control.form.requestSubmit();
    } else {
        control.click();
    }
    if (answer) {
        document.querySelector('typo3-backend-modal button[name="' + answer + '"]').click();
    }
    return control;
}

describe('focus after the password dialog', () => {
    it.each(ACTIONS)('returns to the control: %s', async (_, id, answer) => {
        const control = use(id, answer);
        await settled();

        expect(notifications).toEqual(['success']);
        expect(document.activeElement).toBe(control);
    });

    it.each(ACTIONS)('returns when the dialog is cancelled: %s', async (_, id, answer) => {
        password = async () => {
            openDialog('verify').hideModal();
            throw Object.assign(new Error('HTTP 422'), { response: { status: 422 } });
        };
        const control = use(id, answer);
        await settled();

        expect(notifications).toEqual(['error']);
        expect(document.activeElement).toBe(control);
    });

    it('waits for a dialog that closes after the answer', async () => {
        let dialog;
        password = async () => {
            dialog = openDialog('verify');
        };
        const control = use('days');
        await settled();
        expect(document.activeElement).toBe(dialog.querySelector('button'));

        dialog.hideModal();
        await settled();

        expect(document.activeElement).toBe(control);
    });

    it('stays where the user moved it in the meantime', async () => {
        const other = document.getElementById('passkey-fe-user-uid-input');
        password = async () => {
            openDialog('verify').hideModal();
            other.focus();
        };
        use('days');
        await settled();

        expect(document.activeElement).toBe(other);
    });

    it.each([
        ['stays disabled', 'passkey-fe-unlock-user', null],
        ['is gone', 'revoke', 'ok'],
    ])('goes to the module when the control %s', async (_, id, answer) => {
        const control = use(id, answer);
        if (id === 'revoke') {
            control.remove();
        }
        await settled();

        expect(notifications).toEqual(['success']);
        expect(window.focus).toHaveBeenCalled();
    });
});

describe('the backend around the module', () => {
    it.each([
        ['nothing in the module has the focus', true, true],
        ['the user went to the backend around the module', false, false],
    ])('counts: %s', async (_, inFrame, expected) => {
        const { returnFocus } = await import('../../Resources/Public/JavaScript/ReturnFocus.js');
        const frame = {};
        vi.stubGlobal('frameElement', frame);
        vi.stubGlobal('top', { document: { activeElement: inFrame ? frame : {}, body: {}, querySelectorAll: () => [] } });
        const control = document.getElementById('days');
        const focus = vi.spyOn(control, 'focus');

        await returnFocus(control);

        expect(focus.mock.calls.length > 0).toBe(expected);
    });
});

describe('focus after the confirmation', () => {
    it.each(CONFIRMED)('returns to the control when it is cancelled: %s', async (_, id) => {
        const control = use(id, 'cancel');
        await settled();

        expect(notifications).toEqual([]);
        expect(document.querySelector('typo3-backend-modal')).toBeNull();
        expect(document.activeElement).toBe(control);
    });
});
