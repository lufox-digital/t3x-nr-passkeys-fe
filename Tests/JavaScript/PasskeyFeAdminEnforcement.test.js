/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

/**
 * Tests for the enforcement form of a group in PasskeyFeAdmin.js (backend
 * module): level and grace period are posted together when the form is
 * submitted, never before, and a group without a grace period gets one
 * proposed when it changes to Required.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

const posts = [];
let answer = null;

vi.mock('@typo3/core/ajax/ajax-request.js', () => ({
    default: class AjaxRequest {
        constructor(url) {
            this.url = url;
        }

        addMiddleware() { return this; }

        async post(body) {
            posts.push({ url: this.url, body });
            return answer();
        }
    },
}));

const notifications = [];
vi.mock('@typo3/backend/notification.js', () => ({
    default: {
        success: (title, message) => notifications.push({ type: 'success', title, message }),
        error: (title, message) => notifications.push({ type: 'error', title, message }),
    },
}));

const ROUTE = '/typo3/ajax/nr-passkeys-fe/admin/update-enforcement?token=abc123';
let admin;

beforeAll(async () => {
    globalThis.TYPO3 = { lang: {}, settings: { ajaxUrls: { nr_passkeys_fe_admin_update_enforcement: ROUTE } } };
    admin = (await import('../../Resources/Public/JavaScript/PasskeyFeAdmin.js')).default;
});

const LEVELS = [['off', 'Aus'], ['encourage', 'Empfehlen'], ['required', 'Erforderlich'], ['enforced', 'Erzwungen']];

/** A row of the group table as AdminModule/Dashboard.html renders it. */
function mountGroup(level, days) {
    document.body.innerHTML = `
        <table><tbody><tr>
            <td>
                <select name="enforcement" form="passkey-fe-enforcement-3" data-original-value="${level}">
                    ${LEVELS.map(([value, label]) => `<option value="${value}"${value === level ? ' selected' : ''}>${label}</option>`).join('')}
                </select>
            </td>
            <td>
                <input type="number" name="gracePeriodDays" form="passkey-fe-enforcement-3" min="0" max="365" step="1" required
                       value="${days}" data-original-value="${days}" data-proposal="14"${level === 'required' ? '' : ' disabled'}>
                <div role="status"></div>
            </td>
            <td>
                <form id="passkey-fe-enforcement-3" class="passkey-fe-enforcement-form" data-group-uid="3">
                    <button type="submit">Speichern</button>
                </form>
            </td>
        </tr></tbody></table>`;
    admin.bindEnforcementForms();

    const select = document.querySelector('select');
    const input = document.querySelector('input');

    return {
        select,
        input,
        status: document.querySelector('[role="status"]'),
        choose(value) {
            select.value = value;
            select.dispatchEvent(new Event('change'));
        },
        enter(value) {
            input.value = value;
            input.dispatchEvent(new Event('input'));
        },
        async save() {
            document.querySelector('button').click();
            await vi.waitFor(() => expect(notifications).not.toHaveLength(0));
        },
    };
}

beforeEach(() => {
    posts.length = 0;
    notifications.length = 0;
    answer = async () => ({ resolve: async () => ({ status: 'ok' }) });
});

afterEach(() => {
    document.body.replaceChildren();
});

describe('choosing a level', () => {
    it('proposes the default days for a group without a grace period, visibly and unsaved', () => {
        const group = mountGroup('off', 0);

        group.choose('required');

        expect(group.input.value).toBe('14');
        expect(group.input.disabled).toBe(false);
        expect(group.status.textContent).toContain('Not saved yet');
        expect(group.status.textContent).toContain('14 days');
        expect(posts).toEqual([]);
    });

    it('keeps the stored days of a group that has a grace period', () => {
        const group = mountGroup('encourage', 30);

        group.choose('required');

        expect(group.input.value).toBe('30');
        expect(group.status.textContent).toBe('Not saved yet.');
        expect(posts).toEqual([]);
    });

    it('leaves a stored 0 of a Required group alone', () => {
        const group = mountGroup('required', 0);

        expect(group.input.value).toBe('0');
        group.choose('off');
        group.choose('required');

        expect(group.input.value).toBe('0');
        expect(group.status.textContent).toBe('');
    });

    it('takes the proposal back when another level is chosen', () => {
        const group = mountGroup('off', 0);

        group.choose('required');
        group.choose('enforced');

        expect(group.input.value).toBe('0');
        expect(group.input.disabled).toBe(true);
        expect(group.status.textContent).toBe('Not saved yet.');
    });
});

describe('saving a group', () => {
    it('posts level and days together and confirms with the option label', async () => {
        const group = mountGroup('off', 0);

        group.choose('required');
        await group.save();

        expect(posts).toEqual([{ url: ROUTE, body: { groupUid: 3, enforcement: 'required', gracePeriodDays: 14 } }]);
        expect(notifications).toHaveLength(1);
        expect(notifications[0].type).toBe('success');
        expect(notifications[0].message).toContain('Erforderlich');
        expect(group.status.textContent).toBe('');
    });

    it('saves a 0 that was entered on purpose and does not replace it afterwards', async () => {
        const group = mountGroup('off', 0);

        group.choose('required');
        group.enter('0');
        expect(group.status.textContent).toBe('Not saved yet.');
        await group.save();

        expect(posts[0].body).toEqual({ groupUid: 3, enforcement: 'required', gracePeriodDays: 0 });
        expect(group.input.value).toBe('0');
        group.choose('off');
        group.choose('required');
        expect(group.input.value).toBe('0');
    });

    it('posts no days for a level without a grace period', async () => {
        const group = mountGroup('required', 14);

        group.choose('encourage');
        await group.save();

        expect(posts[0].body).toEqual({ groupUid: 3, enforcement: 'encourage' });
    });

    it.each(['366', '-1', '1.5', ''])('posts nothing for the days "%s"', (days) => {
        const group = mountGroup('required', 14);

        group.enter(days);
        document.querySelector('button').click();

        expect(posts).toEqual([]);
    });

    it('sends one request while the first is running', async () => {
        const group = mountGroup('off', 0);

        group.choose('encourage');
        document.querySelector('button').click();
        await group.save();

        expect(posts).toHaveLength(1);
    });

    it('keeps the choice as unsaved and shows the server message when the save is refused', async () => {
        answer = async () => {
            const error = new Error('HTTP 403');
            error.resolve = async () => ({ error: 'Unauthorized' });
            error.response = { status: 403 };
            throw error;
        };
        const group = mountGroup('off', 0);

        group.choose('required');
        group.enter('7');
        await group.save();

        expect(notifications).toEqual([expect.objectContaining({ type: 'error', message: 'Unauthorized' })]);
        expect(group.select.value).toBe('required');
        expect(group.input.value).toBe('7');
        expect(group.status.textContent).toBe('Not saved yet.');
    });
});
