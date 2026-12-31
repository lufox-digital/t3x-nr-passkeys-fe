/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

/**
 * What TYPO3's dialogs need from the browser and jsdom does not have.
 */
import { vi } from 'vitest';

globalThis.opener = null;

HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
    this.querySelector('[autofocus], button, input')?.focus();
};
HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
};

const HEADERS = { 'Content-Type': 'application/json' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });

/**
 * The server behind the backend. As TYPO3 does, it refuses the first request of
 * an action with status 422 until the user has confirmed the password.
 *
 * @returns {{sent: {url: string, body: object}[], answer: Function}} `sent`
 *   holds the accepted requests; `answer` can be replaced by a test.
 */
export function backendServer() {
    const server = { sent: [], confirmed: false, answer: async () => json({ status: 'ok', credentials: [] }) };
    vi.stubGlobal('fetch', vi.fn(async (request) => {
        const url = new URL(request.url ?? request, 'http://localhost');
        if (url.pathname === '/icons') {
            return new Response('');
        }
        if (url.pathname === '/verify') {
            server.confirmed = true;
            return json({ message: 'accessGranted' });
        }
        if (request.method === 'POST' && !server.confirmed) {
            return json({ sudoModeInitialization: { verifyActionUri: 'http://localhost/verify', isAjax: true, labels: {} } }, 422);
        }
        if (request.method === 'POST') {
            server.sent.push({ url: url.pathname, body: Object.fromEntries(await request.formData()) });
        }
        return server.answer(url.pathname);
    }));
    return server;
}

const open = new WeakSet();
document.addEventListener('typo3-modal-shown', (event) => open.add(event.target));

/** Wait until the topmost dialog is open and has the element, as a user does. */
export const inDialog = (selector) => vi.waitFor(() => {
    const dialog = [...document.querySelectorAll('typo3-backend-modal')].at(-1);
    const element = dialog?.querySelector(selector);
    if (!element || !open.has(dialog)) {
        throw new Error('No open dialog with ' + selector);
    }
    return element;
}, { timeout: 2000 });

export const press = async (name) => (await inDialog('button[name="' + name + '"]')).click();

export const closeDialog = async () => (await inDialog('.t3js-modal-close')).click();

/** Confirm TYPO3's password dialog. */
export async function enterPassword() {
    const field = await inDialog('input[type="password"]');
    field.value = 'secret';
    field.form.requestSubmit();
}

export const dialogsClosed = () => vi.waitFor(() => {
    if (document.querySelector('typo3-backend-modal')) {
        throw new Error('A dialog is still open');
    }
}, { timeout: 2000 });
