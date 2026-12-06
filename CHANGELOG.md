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

[Unreleased]: https://github.com/lufox-digital/t3x-nr-passkeys-fe/compare/v2.0.1...HEAD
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
