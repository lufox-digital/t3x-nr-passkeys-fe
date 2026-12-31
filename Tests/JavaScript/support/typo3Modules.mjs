/*
 * SPDX-License-Identifier: GPL-2.0-or-later
 * SPDX-FileCopyrightText: Lufox Digital GmbH
 */

/**
 * Vite plugin: TYPO3's own backend modules, for the tests in
 * Tests/JavaScript/Dialogs. An import resolves as in the backend, through the
 * import map that EXT:core and EXT:backend declare. `composer install
 * --working-dir=Build/typo3-javascript` fetches the modules.
 *
 * TYPO3 14 generates the modules below ~labels/ on the server. Here each label
 * reads as its key.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PACKAGES = fileURLToPath(new URL('../../../.Build/typo3-javascript/typo3-javascript/', import.meta.url));
const ENTRY = /'([^']+)'\s*=>\s*(?:\[\s*'path'\s*=>\s*)?'EXT:\w+\/([^']+)'/g;
const LABELS = '~labels/';

/**
 * @param {string} version such as "13.4"
 */
export function typo3Modules(version) {
    const entries = new Map();
    for (const extension of ['core', 'backend']) {
        const root = PACKAGES + version + '-cms-' + extension + '/';
        if (!existsSync(root)) {
            throw new Error('The JavaScript of TYPO3 ' + version + ' is missing. Run: composer install --working-dir=Build/typo3-javascript');
        }
        for (const [, name, path] of readFileSync(root + 'Configuration/JavaScriptModules.php', 'utf8').matchAll(ENTRY)) {
            entries.set(name, root + path);
        }
    }
    const directories = [...entries.keys()].filter((name) => name.endsWith('/')).sort((a, b) => b.length - a.length);

    return {
        name: 'typo3-modules',
        enforce: 'pre',
        configureVitest({ defineCacheKeyGenerator }) {
            // Without this, a test file cached for one version imports the
            // modules of that version in the runs for the others too.
            defineCacheKeyGenerator(() => version);
        },
        resolveId(id) {
            if (id.startsWith(LABELS)) {
                return '\0' + id;
            }
            const directory = directories.find((name) => id.startsWith(name));

            return entries.get(id) ?? (directory ? entries.get(directory) + id.slice(directory.length) : null);
        },
        load(id) {
            return id.startsWith('\0' + LABELS) ? 'export default { get: (key) => key };' : null;
        },
    };
}
