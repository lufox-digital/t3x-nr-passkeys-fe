/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { typo3Modules } from './Tests/JavaScript/support/typo3Modules.mjs';

const DIALOGS = 'Tests/JavaScript/Dialogs/**/*.test.js';
// Each version has its packages in Build/typo3-javascript/composer.json
const TYPO3_VERSIONS = ['13.4', '14.3'];

const module = {
    find: /^@netresearch\/nr-passkeys-fe\/(.*)$/,
    replacement: fileURLToPath(new URL('./Resources/Public/JavaScript/', import.meta.url)) + '$1',
};

export default defineConfig({
    test: {
        projects: [
            {
                resolve: {
                    // Backend modules import TYPO3's own ES modules through the
                    // backend import map; each @typo3/<path> resolves to a
                    // stand-in of the same path under
                    // Tests/JavaScript/Stubs/typo3/, which a test can replace
                    // with vi.mock(). Dialogs have no stand-in: their tests run
                    // with TYPO3's own modules, below.
                    alias: [
                        {
                            find: /^@typo3\/(.*)$/,
                            replacement: fileURLToPath(new URL('./Tests/JavaScript/Stubs/typo3/', import.meta.url)) + '$1',
                        },
                        module,
                    ],
                },
                test: {
                    name: 'modules',
                    environment: 'jsdom',
                    include: ['Tests/JavaScript/**/*.test.js'],
                    exclude: [DIALOGS],
                },
            },
            ...TYPO3_VERSIONS.map((version) => ({
                plugins: [typo3Modules(version)],
                resolve: { alias: [module] },
                test: {
                    name: 'typo3-' + version,
                    environment: 'jsdom',
                    include: [DIALOGS],
                },
            })),
        ],
        coverage: {
            // Every module counts, not only the ones a test happens to load;
            // the Codecov `js` flag covers the same directory.
            include: ['Resources/Public/JavaScript/**'],
        },
    },
});
