.. SPDX-License-Identifier: GPL-2.0-or-later
.. SPDX-FileCopyrightText: Netresearch DTT GmbH

..  include:: ../Includes.rst.txt

..  _changelog:

=========
Changelog
=========

Version 3.2.0
=============

*Revoke and reset work again in the backend module, grace period in the module*

Upgrading from 3.1
------------------

- **Repeat what you did with Revoke, Revoke all and Reset grace period.** The
  three buttons in the backend module sent no request, so the passkeys stayed
  active.

- **nr_passkeys_be 1.2 or later is required.** Update with
  ``composer update netresearch/nr-passkeys-fe -W``, then clear all caches.

- **Old log file.** ``typo3temp/var/log/passkey_fe_auth.log`` below the public
  directory stays where it is. It can hold IP addresses and hashes of user
  names. Delete it, or keep it for as long as your retention rules allow.

- **Grace period.** Before the update, look at every frontend user group with
  the level Required. A Required group with 0 days has no grace period, also
  for a user who is in a second Required group with more days. After the
  update, such a user without a passkey has to register one on the next page
  view and cannot skip it. To give the members a grace period, enter the days
  in the record of the group that has 0.

Bugfixes
--------

- **Revoke, Revoke all and Reset grace period.** The confirmation dialog of
  these three actions did not react to its buttons. They send their request
  again. The keyboard focus returns to the control that was used when a
  dialog closes.

- **Grace period of a user in several groups.** The shortest grace period of
  the groups with the strictest level always applies, and 0 days means no
  grace period. The result depended on the order of the groups.

- **Log file.** ``passkey_fe_auth.log`` is written to ``log/`` below the var
  path of TYPO3. Where the previous directory was not writable, every request
  that logged a warning failed. User names in the log are hashed with a key of
  the installation. A log writer of your own for ``Netresearch.NrPasskeysFe``
  stays in force.

- **Passkey tab.** With the extension setting ``enableFePasskeys`` disabled,
  the felogin form shows the password form alone.

- **Unknown passkeys.** The login reports a passkey to the browser as unknown
  only when it was removed or revoked in this extension. The browser may
  delete a reported passkey, although it can be valid for the backend or for
  another application with the same RP ID.

- **0 days in the group record.** The record of a frontend user group accepts
  0 days as the grace period. Its smallest value was 1.

- **Manual.** It describes the settings that the extension reads. User
  verification is always required in the frontend, and the default of
  ``rpId`` is the host name of the site base.

Features
--------

- **Grace period in the backend module.** The module shows the days beside the
  enforcement level of a frontend user group and saves both when the
  administrator clicks Save. When a group without a grace period changes to
  Required, the module proposes 14 days. An administrator who wants no grace
  period enters 0.

- **Extension settings.** The extension configuration lists all settings that
  the extension reads. The defaults are the values that applied before, and
  stored values stay valid.

Changes
-------

- **Constructors.** ``AdminController`` and ``RecoveryController`` take one more
  argument, ``ExtensionConfigurationService``. This concerns only code that
  creates these classes itself. The constructors of controllers and services
  that TYPO3 builds are not part of the public API.

Deprecated
----------

- **Settings without effect.** ``recoveryCodeCount``,
  ``defaultEnforcementLevel`` and ``magicLinkEnabled`` and their methods
  ``getRecoveryCodeCount()``, ``getDefaultEnforcementLevel()`` and
  ``isMagicLinkEnabled()`` in ``FrontendConfiguration`` have no effect and
  will be removed in 4.0.0. A recovery set has 10 codes as before, and the
  enforcement level is set per site and per group.

Version 3.1.0
=============

*Passkey sign-in with nr_passkeys_be 1.2.0 to 1.4.0, frontend user search*

Upgrading from 3.0
------------------

- No database or configuration change is needed. Clear all caches after the
  update.

Bugfixes
--------

- **Passkey endpoints with nr_passkeys_be 1.2.0 and later.** Signing in with a
  passkey answered 500 ("Internal error") and managing passkeys answered 403
  ("A configured site is required"). The frontend middleware of
  nr_passkeys_be moved TYPO3's eID handler in front of the site resolver.
  This extension now declares that the site is resolved first.

- **Lockout.** Failed passkey assertions on the frontend eID login endpoint
  count toward the configured lockout threshold for the credential owner and
  IP address. Unknown credentials share a separate counter per IP address.

- **Empty enforcement level.** A frontend user group or site whose stored
  passkey enforcement level is empty counts as ``off`` again. Since 3.0.0,
  members of such a group could not log in with a password, and pages failed
  for users who were already logged in. An unknown non-empty level is still
  refused.

Features
--------

- **Frontend user search.** Administrators can search frontend users by
  username, name or email and open their credentials from a paginated
  overview of passkeys, last use, unused recovery codes and grace period
  start dates.

Version 3.0.0
=============

*Site-bound passkeys, enrollment notices and backup eligibility*

Breaking / Important
--------------------

- **Update the backend extension first.** This release requires
  ``netresearch/nr-passkeys-be`` 1.1.0 or later, the backend version with
  the site binding. Run the database schema update, drain the old PHP
  workers and let open registration and login ceremonies finish or expire
  before the new version serves requests.

- **A frontend account's storage folder must belong to the site.** For a
  user folder that several sites share, list its page ID in the site
  setting ``nr_passkeys_fe.userStoragePids`` on each of these sites. See
  :ref:`Multi-Site <multi-site>`.

- **Recovery codes belong to one site.** Old codes without a site are
  assigned only to the site whose page tree holds the user's storage
  folder. Accounts in a shared folder outside a site have no usable code
  after the update, also for codes issued shortly before it. Before the
  update, give these accounts a working passkey or a supervised recovery;
  after the update, generate a new set of codes on each site where
  recovery is enabled.

- **Fresh login on enforced sites.** On a site that enforces passkeys, an
  existing session without a passkey or recovery-code login on that site
  needs a fresh login.

Security
--------

- **Login, management and recovery are bound to the site.** Each
  authentication step checks that the selected frontend account and the
  request belong to the trusted site. Credentials, ceremonies and recovery
  codes carry their site, and registration and login use the site's
  WebAuthn policy. Sensitive management operations require a recent
  authentication, requests are checked for method and origin, and
  administrative actions use TYPO3 sudo mode.

- **No unpatched Symfony serializer.** A Composer conflict keeps
  ``symfony/serializer`` off the 8.0 line, which has no fix for the Symfony
  advisories of 2026-11-04.

Features
--------

- **Enrollment notice.** The account owner receives a plain-text security
  notice in English, German or French after a passkey enrollment.

- **Backup eligibility.** The backend user record and the frontend
  administration dashboard show whether a credential is backup eligible,
  device-bound or of unknown eligibility.

- **German and French labels** for the backend records, fields, plugins
  and module, and for the passkey list and recovery-code dialogs.

Bugfixes
--------

- **Login widgets on one page stay apart.** Each felogin or standalone
  passkey widget renders its own control IDs, labels and recovery links.

- **Dark pages.** The management and enrollment plugins take their colours
  from the site's Bootstrap 5.3 colour variables, so their texts stay
  readable on a dark page.

Other
-----

- **Lufox.** The demo pages use the Lufox design, and TER and Packagist
  name Lufox Digital GmbH. The frontend login uses the site's Bootstrap
  primary colour instead of a brand colour.

- **Changelog fragments.** ``CHANGELOG.md`` lists every release; pull
  requests add their entries as fragments in ``changelog.d/``.

Version 2.0.1
=============

*Passkey icon fix and metadata*

Bugfixes
--------

- **The passkey icon on the login forms is drawn in full.** The inline
  copies of the Material Symbols "passkey" glyph in the felogin template
  and the standalone login plugin started the key-badge subpath at the
  wrong position, so the badge was drawn outside the view box and clipped.
  The path data is now the upstream one.

Other
-----

- **One extension title everywhere.** The ``composer.json`` description
  now reads ``<title> - <description>`` with the title and description of
  ``ext_emconf.php``, which removes the "Composer Manifest" warning in the
  TYPO3 14.3 Reports module and gives TER, Packagist and docs.typo3.org the
  same name.

- **Smaller release archives.** Development and agent files
  (``AGENTS.md`` files below the root, ``package-lock.json``,
  ``playwright.config.ts``, ``.bestpractices.json``) are no longer part of
  the release archive.

Version 2.0.0
=============

*Plugin settings that take effect, Required enforcement that binds, and a
working admin module*

Breaking / Important
--------------------

- **Required enforcement becomes binding once the grace period is over.**
  Until now the enrollment interstitial wrote a new grace period start on
  every request of a Required user whose grace period had ended, so the
  user could skip enrollment forever. The start is now written only where
  none is stored: a Required user without a passkey whose grace period has
  expired is sent to the enrollment page on every request, with no way to
  skip, as the enforcement documentation already described. *Upgrade:* a
  site that relied on Required never becoming binding resets the affected
  users' grace periods with the new "Reset grace period" action in the
  backend module, or sets the group to Encourage.

- **A grace period lasts exactly its days times 24 hours.** It used to end
  after N local calendar days, an hour earlier or later across a daylight
  saving change. The banner and the enrollment page count started 24-hour
  periods, so a 14-day grace period shows 14 at its start and 1 during its
  last day; the banner no longer says "0 day(s)" on the last day. A grace
  period now starts on the user's first request, before the banner and the
  enrollment page render.

- **TYPO3 13.4 LTS and 14.3 LTS only.** The constraints are
  ``^13.4 || ^14.3`` in ``composer.json`` and ``13.4.20-14.3.99`` in
  ``ext_emconf.php``. Installations on TYPO3 14.1 or 14.2 upgrade TYPO3 to
  14.3 first.

- **Three TypoScript constants removed:**
  ``plugin.tx_nrpasskeysfe.settings.loginPageUid``, ``managementPageUid``
  and ``enrollmentPageUid``. Nothing read them: the extension has no logout
  redirect and no "back to login" link, and the post-login interstitial
  redirects to the site setting ``nr_passkeys_fe.enrollmentPageUrl``.
  *Upgrade:* delete them from the site's TypoScript constants. A site that
  still sets them keeps working.

- **Templates and a partial that were never rendered are removed:**
  ``Enrollment/Success.html``, ``Management/RecoveryCodes.html``,
  ``Management/Enrollment.html``, ``Login/Recovery.html`` and
  ``Partials/Login/PasskeyButton.html``, together with their 17 labels (en,
  de, fr) and the CSS rules only they used. Only the ``index`` actions exist,
  so an override of these files never took effect. *Upgrade:* a site that
  overrides ``Login/Index.html``, ``Enrollment/Index.html`` or the felogin
  templates compares its copy with the shipped one: the login templates now
  render ``Partials/NrPasskeysFe/LoginAssets.html`` for their CSS, scripts
  and JavaScript translations, and felogin finds it through
  ``plugin.tx_felogin_login.view.partialRootPaths.1700000000``.

- **The login plugin's "Discoverable login" field is a select.** *Use the
  site setting* (the new default), *On* or *Off*. Values stored by the old
  checkbox keep their meaning as *On* and *Off*; such an element follows the
  new ``discoverableEnabled`` constant only once it is set to *Use the site
  setting*.

- **Removed from the frontend output:** ``window.NrPasskeysFeConfig``, the
  ``data-site-identifier`` attribute of the felogin passkey panel and the
  recovery form, the felogin view variables ``passkeyRpId`` and
  ``passkeyLoginEnabled``, and the "My device doesn't support passkeys"
  link, whose target was never set. The enrollment script no longer
  follows a ``redirectUrl`` in the verify response; no server code sent one.
  Custom scripts or template overrides that read any of these drop them.

Features
--------

- **The plugin settings are editable and take effect.** The Login,
  Management and Enrollment plugins show their FlexForm on a "Plugin" tab on
  TYPO3 13.4 and 14.3. Discoverable login off shows a username field, the
  password fallback links to the new "Password login page" field, and a
  redirect page receives the visitor after a passkey login. Both page fields
  accept only a standard page on the plugin's site, reached directly or
  through shortcuts, that the visitor may access as TYPO3 decides for a page
  request; any other target falls back to the plugin's own page.

- **New TypoScript constants.** ``discoverableEnabled`` sets the default of
  the login plugin and makes the felogin passkey tab ask for a username when
  it is off. ``css.includeDefault = 0`` now switches the default CSS off for
  the plugins and the felogin integration; before, nothing read it.

- **The enrollment page shows the user's enforcement state.** It shows the
  grace days left, or that enrollment is required, and a success message
  after a registration.

- **Reset grace period in the backend module.** The credential lookup gets
  the action the user management documentation already described. The next
  request under Required starts a new grace period.

Bugfixes
--------

- **Saving the enforcement level in the admin dashboard works.** The select
  posted to a route that did not exist, so every change ended in "Update
  failed". Changes are recorded in the history like an edit in the record
  form.

- **The credential lookup in the admin module lists the user's passkeys.**
  The request failed on every supported TYPO3 version.

- **The admin module follows the backend's light and dark scheme,** and the
  enforcement select and the adoption bar have accessible names.

- **The removal question in the passkey management no longer shows HTML
  entities** for a label with ``&`` or quotes.

- **No deprecated core API.** The client address for the rate limiter and
  the lockout comes from the request instead of ``getIndpEnv()``, and the
  plugin FlexForms are registered without ``addPiFlexFormValue()``; TYPO3
  14.3 deprecates both.

Tests
-----

- CI runs the JavaScript unit tests, and those tests drive the shipped
  modules instead of copies of their logic. The end-to-end suite covers the
  new settings on TYPO3 13.4 and 14.3, with a second variant whose site base
  carries a host.

Version 1.0.1
=============

*Login fixes, and the end-to-end suite in CI*

Security
--------

- **The login options endpoint no longer tells a caller which usernames
  exist.** A username-first request for a known account was answered with
  assertion options and status 200, one for an unknown account with 401 and
  an error body, so the frontend users of a site could be enumerated one
  request at a time. Unknown accounts and accounts without a passkey on the
  site are now answered with decoy options: same status, same keys, and
  credential descriptors derived from the username with HMAC-SHA256 under
  the encryption key, so they are stable per username and cannot be told
  apart from real ones. The ceremony then fails in the browser the way a
  cancelled one does.

- **All username-first answers take the same time.** The random delay that
  used to sit in the unknown-account branch ran on that side only, which made
  the response time a second way to tell the answers apart. Every
  username-first answer now leaves after a shared floor of 150 ms. Work that
  runs past that floor still shows its own duration; such a request logs a
  warning with the overrun.

Bugfixes
--------

- **A passkey login on a page without felogin now establishes a session.**
  After a successful ceremony the script posted the login token through a
  form it assembled itself, and TYPO3 refuses a frontend login whose
  ``__RequestToken`` is missing or carries the wrong scope — silently, with
  a 200 and no session cookie. The login plugin template now renders a
  hidden form whose token has the scope ``core/user-auth/fe``, and the script
  only submits forms TYPO3 rendered.

- **The backend module renders on TYPO3 13.** The dashboard and help
  templates passed the ``state`` of ``f:be.infobox`` as a string; TYPO3 13
  types that argument ``int`` and answered every module page with 503.

Tests
-----

- The end-to-end suite runs. 15 Playwright tests drive registration,
  discoverable login through to an authenticated session, credential
  management, enrollment, recovery and the backend module against a TYPO3
  instance the shared test runner provisions, and
  ``.github/workflows/e2e.yml`` runs them on TYPO3 13 and 14 for every pull
  request. Before this release every specification was skipped and no
  workflow ran them.

Version 1.0.0
=============

*Stable, and paired with nr_passkeys_be 1.0*

Breaking / Important
--------------------

- **The extension state changes from ``beta`` to ``stable``.** From this
  release on the public API follows semantic versioning: a removal or an
  incompatible change to a public class, method or configuration setting
  needs a new major version.

- **``nr_passkeys_be`` 1.0.0 or newer is required.** That release removed
  ``RateLimiterService::checkRateLimit()`` and ``::recordAttempt()``, which
  this extension called in ``LoginController`` and ``RecoveryController``.
  Both call sites now use ``consumeRateLimit()``, which performs the check
  and the increment inside one critical section — the separate check-then-
  record pair left a window in which concurrent requests could all pass the
  check before any of them incremented. No installation could reach the
  broken combination: the dependency constraint refused ``nr_passkeys_be``
  1.0.0 until this release.

Bugfixes
--------

- **Passkey login works on SQLite-backed installations.**
  ``tx_nrpasskeysfe_credential.credential_id`` is a ``varbinary`` column, but
  the lookups bound it as a plain string and ``save()`` declared no column
  types. MySQL compares that regardless; SQLite stores a string-bound
  parameter as a TEXT storage class, which never equals the BLOB the value
  was written as, so the credential could not be found and the login failed.
  The lookups now bind with ``ParameterType::BINARY`` and the insert declares
  ``credential_id``, ``user_handle`` and ``public_key_cose`` by type.

Tests
-----

- The functional suite passes on SQLite as well as MySQL: 113 tests on both,
  where SQLite previously produced twelve failures. The end-to-end
  specifications under ``Tests/E2E/`` remain drafts and are not part of any
  suite that runs.

Version 0.6.0
=============

*Conditional UI and CType plugin registration*

This release shipped without a changelog entry. Its contents:

Features
--------

- **WebAuthn Conditional UI on the login plugin** -- the browser offers a
  stored passkey directly in the username field's autofill menu, so a
  returning user never has to press the passkey button. The plugin's
  discoverable switch governs it.

- **Plugins register as CType on both supported TYPO3 versions**, so the
  content elements appear in the element wizard on v13 and v14 alike.

- **Rector runs with the shared organisation configuration**, including the
  TYPO3 v13 level set.

Version 0.5.0
=============

*Unified passkey dashboard widgets*

Breaking / Important
--------------------

- **Standalone dashboard widgets removed** -- ``nr_passkeys_fe`` no
  longer registers its own ``Passkey adoption`` and
  ``Active passkey credentials`` dashboard widgets. When both
  extensions are installed the dashboard previously showed four
  near-identical widgets; it now shows the single unified widget set
  owned by ``nr_passkeys_be``.

- **Frontend adoption is now a segment of the unified widgets** --
  Frontend statistics appear as the "Frontend users" segment (a second
  doughnut ring and a summed credential count) of the
  ``nr_passkeys_be`` widgets, contributed via the new
  ``nr_passkeys_be.adoption_stats_provider`` service tag
  (``FrontendPasskeyAdoptionStatsProvider``). Backend and frontend user
  populations are shown separately, never summed.

- **Requires** ``netresearch/nr-passkeys-be`` **^0.12** -- the
  extension point (``PasskeyAdoptionStatsProviderInterface`` and the
  ``PasskeyAudienceStats`` DTO) is provided from ``nr_passkeys_be``
  0.12.0. The Composer constraint and the ``ext_emconf.php`` dependency
  were tightened accordingly.

- **TYPO3 v13 compatibility shim removed** -- ``nr_passkeys_fe`` no
  longer references any ``typo3/cms-dashboard`` symbol, so the
  ``AdminOnlyWidgetInterface`` compat shim (and its ``autoload.files``
  entry) has been dropped.

Version 0.1.0
=============

*Initial release*

This is the first public release of Passkeys Frontend Authentication
(``nr_passkeys_fe``). It provides passkey-first login for TYPO3
frontend users with all core features.

Features
--------

- **Passkey-first login** -- Discoverable (usernameless) and
  username-first login flows via the NrPasskeysFe:Login plugin.
  Supports all FIDO2/WebAuthn-compliant authenticators.

- **felogin integration** -- Injects a passkey button into the
  standard felogin plugin via PSR-14 event listener. No login provider
  switching required.

- **Self-service management** -- Frontend users can enroll, rename,
  and revoke their own passkeys via the NrPasskeysFe:Management plugin.

- **Recovery codes** -- Users can generate 10 one-time recovery codes
  (bcrypt hashed) as a fallback when no authenticator device is
  available.

- **Per-site RP ID** -- Each TYPO3 site has an independent WebAuthn
  Relying Party configuration via ``config.yaml``.

- **Per-group enforcement** -- Four enforcement levels (Off, Encourage,
  Required, Enforced) configurable per site and per frontend user
  group with configurable grace periods.

- **Post-login interstitial** -- Users without a passkey are shown an
  enrollment interstitial when enforcement level is Required or
  Enforced.

- **Backend admin module** -- Administrators can view adoption
  statistics, manage credentials, and configure enforcement from
  :guilabel:`Admin Tools > Passkey Management FE`.

- **PSR-14 events** -- Seven events for extensibility: before/after
  authentication, before/after enrollment, enforcement level resolved,
  passkey removed, recovery codes generated.

- **Security hardened** -- HMAC-signed challenges, nonce replay
  protection, per-IP rate limiting, and account lockout (shared with
  ``nr-passkeys-be``).

- **Vanilla JavaScript** -- Zero runtime npm dependencies. The
  frontend JavaScript uses only the native WebAuthn browser API.

Requirements
------------

- TYPO3 13.4 LTS or 14.1+
- PHP 8.2+
- ``netresearch/nr-passkeys-be`` ^0.6
- HTTPS

Known limitations
-----------------

- Magic link login is deferred to v0.2 (ADR-011). The event class
  and service will be added in v0.2.
- No admin-initiated passkey registration on behalf of users.
