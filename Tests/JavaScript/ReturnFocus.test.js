/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { returnFocus } from '../../Resources/Public/JavaScript/ReturnFocus.js';

afterEach(() => vi.unstubAllGlobals());

describe('the backend around the module', () => {
    it.each([
        ['nothing in the module has the focus', true, true],
        ['the user went to the backend around the module', false, false],
    ])('counts: %s', async (_, inFrame, expected) => {
        const frame = {};
        vi.stubGlobal('frameElement', frame);
        vi.stubGlobal('top', { document: { activeElement: inFrame ? frame : {}, body: {}, querySelectorAll: () => [] } });
        const control = document.createElement('button');
        const focus = vi.spyOn(control, 'focus');

        await returnFocus(control);

        expect(focus.mock.calls.length > 0).toBe(expected);
    });
});
