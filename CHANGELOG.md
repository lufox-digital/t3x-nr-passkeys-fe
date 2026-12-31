<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
<!-- SPDX-FileCopyrightText: Lufox Digital GmbH -->

# Changelog

All notable changes to this extension are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are written as fragments in [`changelog.d/`](changelog.d/README.md).
The sections below 2.0.1 are condensed from the GitHub release notes;
[`Documentation/Changelog/Index.rst`](Documentation/Changelog/Index.rst)
describes 0.1.0 and the versions from 0.5.0 in full.

## [Unreleased]

## [3.2.0] - 2026-12-31

### Upgrading from 3.1

- Repeat what you did with Revoke, Revoke all and Reset grace period. The three buttons in the backend module sent no request, so the passkeys stayed active.
- `netresearch/nr-passkeys-be` 1.2 or later is required.
- The previous log file `typo3temp/var/log/passkey_fe_auth.log` below the public directory stays where it is. It can hold IP addresses and hashes of user names. Delete it, or keep it for as long as your retention rules allow.

- Before the update, look at every frontend user group with the level Required. A Required group with 0 days has no grace period, also for a user who is in a second Required group with more days. After the update, such a user without a passkey has to register one on the next page view and cannot skip it. To give the members a grace period, enter the days in the record of the group that has 0.

### Added

- The extension configuration of `nr_passkeys_fe` lists all settings that the extension reads: `enableFePasskeys`, `enrollmentBannerEnabled`, `postLoginEnrollmentEnabled`, `maxPasskeysPerUser` and `recoveryCodesEnabled` could be set only in `config/system/settings.php`. The defaults are the values that applied before, and stored values stay valid.

### Changed

- CI runs the unit and functional tests of a PHP/TYPO3 combination in one job. The functional tests use SQLite, and MySQL in one combination per TYPO3 version.

- The backend module saves the enforcement level of a frontend user group when the administrator clicks Save in the row of the group, together with the days of the grace period, and no longer as soon as another level is chosen.

- The constructors of `AdminController` and `RecoveryController` take one more argument, `ExtensionConfigurationService`. This concerns only code that creates these classes itself. The developer guide says now that the constructors of controllers and services that TYPO3 builds are not part of the public API.

### Deprecated

- The settings `recoveryCodeCount`, `defaultEnforcementLevel` and `magicLinkEnabled` and their methods `getRecoveryCodeCount()`, `getDefaultEnforcementLevel()` and `isMagicLinkEnabled()` in `FrontendConfiguration` have no effect and will be removed in 4.0.0. A recovery set has 10 codes as before, and the enforcement level is set per site and per group.

### Fixed

- The backend module revokes a passkey, revokes all passkeys of a user and resets the grace period of a user again. The confirmation dialog of these three actions did not react to its buttons, so nothing was sent.
- In the backend module, the keyboard focus returns to the control that was used when the password dialog or a confirmation dialog closes. On TYPO3 13.4 it was lost after every such dialog, on 14.3 after an action with two dialogs. After an action whose button is gone or disabled, the Tab key goes on from the place of that button.

- The grace period of a user in several groups no longer depends on the order of the groups: the shortest one of the groups with the strictest level always applies, and 0 days means no grace period. A user without a passkey in one Required group with 0 days and another with a longer period got the longer one when the group with 0 days was read first. This user can no longer skip the enrollment page and has to register a passkey on the next page view. To give these users a grace period, save the days in the record of the group that has 0.
- The manual says that the site setting `enforcementLevel: required` has no grace period of its own.

- With the extension setting `enableFePasskeys` disabled, the felogin form shows the password form alone. Until now, it opened with the passkey tab, whose button did nothing, and the password form was one tab away. The recovery code form, which is part of the passkey tab, is hidden too.

- The log file `passkey_fe_auth.log` is written to `log/` below the var path of TYPO3, for example `var/log/` in a Composer project. Where the previous directory was not writable, for example in a container, every request that logged a warning failed. User names in the log are hashed with a key of the installation, in the same way as in `nr_passkeys_be`. A log writer of your own for `Netresearch.NrPasskeysFe` stays in force.

- The backend module shows the days of the grace period beside the enforcement level of a frontend user group and lets administrators change them. A group that existed before the extension was installed has 0 days, so choosing Required there gave its members no grace period, and nothing said so. When such a group changes to Required, the module now proposes 14 days before the save. An administrator who wants no grace period enters 0, and this 0 is stored.
- The group record accepts 0 days as the grace period. Its smallest value was 1.

- The login no longer tells the browser that a passkey is unknown only because this extension has never seen it. The browser may delete such a passkey, although it can be valid for the backend or for another application with the same RP ID. Only a passkey that was removed or revoked in this extension is reported.

- The manual no longer describes `userVerification` as a setting of the frontend, where user verification is always required. It names the host name of the site base, not `HTTP_HOST`, as the default of `rpId`, and describes the settings that the extension reads.

## [3.1.0] - 2026-12-24

### Upgrading from 3.0

- No database or configuration change is needed. Clear all caches after the update.

### Added

- Administrators can search frontend users by username, name or email and open their credentials from a paginated overview of passkeys, last use, unused recovery codes and grace period start dates.

### Fixed

- The passkey endpoints work again together with nr_passkeys_be 1.2.0 and later. Its frontend middleware moved TYPO3's eID handler in front of the site resolver, so signing in with a passkey answered 500 ("Internal error") and managing passkeys answered 403 ("A configured site is required"). This extension now declares that the site is resolved first.

- Failed passkey assertions on the frontend eID login endpoint now count toward the configured lockout threshold for the credential owner and IP address. Unknown credentials share a separate counter per IP address.

- A frontend user group or site whose stored passkey enforcement level is empty counts as `off` again. Since 3.0.0, members of such a group could not log in with a password, and pages failed for users who were already logged in. An unknown non-empty level is still refused.

## [3.0.0] - 2026-12-12

### Upgrading from 2.0

- Update `netresearch/nr-passkeys-be` to 1.1.0 or later first. This release requires `^1.1`, the backend version with the site binding of [nr-passkeys-be#195](https://github.com/lufox-digital/t3x-nr-passkeys-be/pull/195).
- Run the database schema update. It adds the site and folder columns of credentials and recovery codes and the nullable backup-eligibility column of credentials.
- Drain the old PHP workers and let open registration and login ceremonies finish or expire before the new version serves requests.
- A frontend account's storage folder must belong to the page tree of the request's site. For a user folder that several sites share, list its page ID in the site setting `nr_passkeys_fe.userStoragePids` on each of these sites.
- Recovery codes without a site are assigned only to the site whose page tree holds the user's storage folder. Accounts in a shared folder outside a site have no usable recovery code after the update, also for codes issued shortly before it. Before the update, give these accounts a working passkey or a supervised recovery; after the update, generate a new set of codes on each site where recovery is enabled.
- On a site that enforces passkeys, an existing session without a passkey or recovery-code login on that site needs a fresh login.

### Security

- Passkey login, credential management and recovery are bound to the TYPO3 site. Each authentication step checks that the selected frontend account and the request belong to the trusted site; credentials, ceremonies and recovery codes carry their site, and registration and login use the site's WebAuthn policy. Sensitive management operations require a recent authentication, requests are checked for method and origin, and administrative actions use TYPO3 sudo mode. Before, these steps did not check the site ([#117](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/117)).
- A Composer `conflict` on `symfony/serializer >=8.0,<8.1` keeps dependency resolution off the 8.0 line, which has no fix for the Symfony advisories CVE-2026-118515, GHSA-pxj9-jh84-vhm5 and GHSA-hqp2-7rr8-hf26 ([#111](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/111)).

### Added

- `CHANGELOG.md` lists the changes of every release in the Keep a Changelog format. A pull request adds its entry as a fragment in `changelog.d/`, which `composer ci:test:changelog` checks and the release commit collects with `composer changelog:collect`.

- German and French translations for the record, field and plugin labels in the backend (`locallang_db.xlf`) and for the backend module name and description (`locallang_mod.xlf`). Backend users with German or French as their language no longer see these labels in English.

- The account owner receives a plain-text security notice in English, German or French after a passkey enrollment. A missing address or a failed delivery leaves the new credential stored ([#121](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/121)).
- The backend user record and the frontend administration dashboard show whether a credential is backup eligible, device-bound or of unknown eligibility. Registration stores the validated WebAuthn backup-eligibility flag; credentials registered before stay unknown ([#123](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/123)).
- The manual has a Multi-Site page on site-bound credentials, shared user folders and the recovery-code rollout ([#117](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/117)).

### Changed

- The demo pages use the Lufox design.
- The frontend login no longer ships a brand colour. Its buttons and icons use the site's Bootstrap primary colour (`--bs-primary`) and fall back to `#0D6EFD`.
- The logout button is Bootstrap's `btn-outline-danger` with a darker red label (`#B02A37`).
- The login card keeps its fixed light surfaces.
- Integrators who want the former teal set `--nr-passkeys-fe-primary`. `#257880` keeps white button labels above 4.5:1 (5.2:1); the former `#2F99A4` reaches only 3.4:1.

- The tests use the `#[DoesNotPerformAssertions]` attribute instead of the soft-deprecated `expectNotToPerformAssertions()`.

- `composer.json` requires `netresearch/nr-passkeys-be: ^1.1` and TYPO3 13.4.20 or later on the 13.4 line; `ext_emconf.php` requires `nr_passkeys_be` 1.1.0 or later.
- `ext_emconf.php` and `composer.json` name Lufox Digital GmbH as the author, with the homepage https://www.lufox.de/, so TER and Packagist show the new company. The repository links point to `lufox-digital`.
- The CI test matrix includes PHP 8.6 ([#125](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/125)), and the shared Netresearch workflows are called at `@main` again ([#124](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/124)).

### Fixed

- The passkey list in the frontend user record (badge, status, created, last used, site, AAGUID) reads its labels from `locallang_db.xlf` again. The nine `admin.fe_passkeys.*` keys it looks up were missing there, so it always showed the English text written into the code; they now exist in English, German and French.

- The recovery code dialogs of the self-service management page (confirm, success and error messages for generating new codes) are now translated into German and French; they were shown in English.

- The management and enrollment plugins, with the enrollment success message and the recovery codes, take their text, surface and border colours from the site's Bootstrap 5.3 colour variables (`--bs-body-color`, `--bs-body-bg`, `--bs-secondary-color`, `--bs-tertiary-bg`, `--bs-border-color`), so their texts stay readable on a page with `data-bs-theme="dark"` ([#147](https://github.com/lufox-digital/t3x-nr-passkeys-fe/issues/147)). The warning and notice boxes in these plugins keep their fixed light colours, and so does the login card. A site without these variables sees the same colours as before.
- A dark site without Bootstrap 5.3 still shows dark plugin texts on its dark page. Such a site sets `color: var(--bs-body-color)` and the five variables above on `.nr-passkeys-fe-management` and `.nr-passkeys-fe-enrollment`; these selectors do not reach the login card. Setting `--nr-passkeys-fe-text` or the other `--nr-passkeys-fe-*` variables on `:root` instead would also turn the login card's text light.

- Each felogin or standalone passkey login widget renders its own control IDs, label and ARIA associations and recovery links, so tab switching, keyboard navigation and recovery focus stay in the current widget on a page with several widgets. The logout button uses the TYPO3 translation, and its decorative icons are hidden from assistive technology ([#120](https://github.com/lufox-digital/t3x-nr-passkeys-fe/pull/120)).

## [2.0.1] - 2026-10-31

### Changed

- The `composer.json` description reads `<title> - <description>` with the title and description of `ext_emconf.php`, which removes the "Composer Manifest" warning in the TYPO3 14.3 Reports module.
- Development and agent files (`AGENTS.md` below the root, `package-lock.json`, `playwright.config.ts`, `.bestpractices.json`) are no longer part of the release archive.

### Fixed

- The passkey icon on the felogin template and the standalone login plugin is drawn in full; its key badge was clipped.

## [2.0.0] - 2026-09-30

### Upgrading from 1.0

- Required enforcement is binding once the grace period is over: a Required user without a passkey is sent to the enrollment page on every request. Reset the affected users' grace periods in the backend module, or set the group to Encourage.
- A grace period lasts exactly its days times 24 hours and starts on the user's first request.
- TYPO3 13.4 LTS and 14.3 LTS only; installations on TYPO3 14.1 or 14.2 upgrade TYPO3 first.
- Delete the TypoScript constants `plugin.tx_nrpasskeysfe.settings.loginPageUid`, `managementPageUid` and `enrollmentPageUid`; nothing read them.
- Template overrides of `Login/Index.html`, `Enrollment/Index.html` or the felogin templates are compared with the shipped ones, which render `Partials/NrPasskeysFe/LoginAssets.html`.

### Added

- The Login, Management and Enrollment plugins show their FlexForm on a "Plugin" tab: discoverable login, password fallback with a "Password login page" field, and a redirect page after a passkey login.
- TypoScript constant `discoverableEnabled`; `css.includeDefault = 0` now switches the default CSS off.
- The enrollment page shows the user's enforcement state and a success message after a registration.
- "Reset grace period" action in the backend module.

### Changed

- The login plugin's "Discoverable login" field is a select: *Use the site setting* (default), *On* or *Off*.
- The client address for the rate limiter and the lockout comes from the request, and the plugin FlexForms are registered without `addPiFlexFormValue()`; TYPO3 14.3 deprecates both.

### Removed

- Templates and a partial that were never rendered: `Enrollment/Success.html`, `Management/RecoveryCodes.html`, `Management/Enrollment.html`, `Login/Recovery.html`, `Partials/Login/PasskeyButton.html`.
- `window.NrPasskeysFeConfig`, the `data-site-identifier` attribute, the felogin view variables `passkeyRpId` and `passkeyLoginEnabled`, and the "My device doesn't support passkeys" link.

### Fixed

- Saving the enforcement level in the admin dashboard works.
- The credential lookup in the admin module lists the user's passkeys.
- The admin module follows the backend's light and dark scheme; the enforcement select and the adoption bar have accessible names.
- The removal question in the passkey management no longer shows HTML entities.

## [1.0.1] - 2026-09-21

### Fixed

- A passkey login on a page without felogin establishes a session.
- The backend module renders on TYPO3 13.

### Security

- The login options endpoint no longer tells a caller which usernames exist: unknown accounts get decoy options, and every username-first answer leaves after a shared floor of 150 ms.

## [1.0.0] - 2026-09-20

### Changed

- The extension state is `stable`; the public API follows semantic versioning.
- `nr_passkeys_be` 1.0.0 or newer is required; rate limiting uses `consumeRateLimit()`.

### Fixed

- Passkey login works on SQLite-backed installations.

## [0.6.0] - 2026-08-07

### Added

- WebAuthn Conditional UI on the login plugin.
- The plugins register as CType on TYPO3 13 and 14.

## [0.5.0] - 2026-07-24

### Changed

- Frontend passkey statistics are a segment of the unified dashboard widgets of `nr_passkeys_be`, which is required in version 0.12 or newer.

### Removed

- The extension's own "Passkey adoption" and "Active passkey credentials" dashboard widgets.

## [0.4.0] - 2026-07-23

### Added

- The login reports unknown credentials to the browser through the WebAuthn Signal API.

## [0.3.5] - 2026-07-22

### Changed

- The admin module moves to the Site Management group.

## [0.3.4] - 2026-07-22

### Fixed

- The documentation version in `Documentation/guides.xml` matches the extension version.

## [0.3.3] - 2026-07-21

### Added

- Admin-only dashboard widgets `nrpasskeysfe-adoption` and `nrpasskeysfe-credentials`.

### Changed

- Icons use the shared passkeys motif.

### Fixed

- The backend module no longer fails with `Unknown column 'DISTINCT fe_user'` on MySQL and MariaDB.

## [0.3.2] - 2026-07-21

### Changed

- `netresearch/nr-passkeys-be` 0.10 is allowed.

## [0.3.1] - 2026-06-12

### Added

- German and French translations, and a localization bridge for the JavaScript modules.

### Changed

- `netresearch/nr-passkeys-be` up to 0.9 is allowed.
- Credential handling uses `CredentialRecord` of webauthn-lib 5.3.

### Fixed

- The enrollment skip form uses TYPO3's CSRF protection.
- The passkey banner works on TYPO3 13 and 14; enforcement cache invalidation and the grace-period check are corrected.

## [0.3.0] - 2026-06-12 [YANKED]

- Tagged from the wrong commit; use 0.3.1.

## [0.2.0] - 2026-03-24

### Added

- Passkey login and recovery code login through one-time tokens and the felogin form.

### Removed

- `MagicLinkRequestedEvent`.

### Changed

- `ext_tables.sql` declares the `fe_users` and `fe_groups` columns; `PasskeyUtils.js` loads before the other JavaScript modules.

## [0.1.5] - 2026-03-20

### Changed

- Code style fixes.

## [0.1.4] - 2026-03-20

### Fixed

- The management plugin lists the credentials and the recovery code count.

## [0.1.3] - 2026-03-20

### Fixed

- The challenge is hex-encoded for the WebAuthn verification, matching the options.

## [0.1.2] - 2026-03-20

### Fixed

- No `hex2bin()` on the challenge token.

## [0.1.1] - 2026-03-20

### Fixed

- eID requests bootstrap the frontend user session.
- The post-login redirect reloads the page when no redirect URL is set.
- The register button in the management view responds.

## [0.1.0] - 2026-03-15

### Added

- Initial release: passkey-first frontend login, felogin integration, self-service management, recovery codes, per-site RP ID, per-group enforcement, post-login enrollment interstitial, backend admin module and seven PSR-14 events.

[Unreleased]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v3.2.0...HEAD
[3.2.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v3.1.0...v3.2.0
[3.1.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v2.0.1...v3.0.0
[2.0.1]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.6.0...v1.0.0
[0.6.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.5...v0.4.0
[0.3.5]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.4...v0.3.5
[0.3.4]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.5...v0.2.0
[0.1.5]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/releases/tag/v0.1.0
