.. SPDX-License-Identifier: GPL-2.0-or-later
.. SPDX-FileCopyrightText: Lufox Digital GmbH

..  include:: ../Includes.rst.txt

..  _extension-settings:

Extension Settings
==================

Global extension settings are managed in
:guilabel:`Admin Tools > Settings > Extension Configuration`.

..  note::

    The settings in :ref:`extension-settings-frontend` and
    ``recoveryVerificationsPerMinute`` belong to ``nr_passkeys_fe``. All
    other settings on this page belong to ``nr_passkeys_be``: set them there,
    they apply to backend and frontend. The RP ID and the origin are set per
    site (see :ref:`site-configuration`).

..  _extension-settings-frontend:

Frontend settings
-----------------

..  confval:: enableFePasskeys

   :type: bool
   :Default: ``1``

   Shows the passkey tab in the felogin form. When disabled, the felogin
   template of this extension shows the password form alone, without tabs.
   The recovery code form is part of the passkey tab and is hidden with it.
   A copy of the template in your own extension needs the same condition on
   ``{passkeyEidUrl}``, which is empty while the setting is disabled. The
   login plugin of this extension does not read this setting.

..  confval:: enrollmentBannerEnabled

   :type: bool
   :Default: ``1``

   Shows a banner to logged-in users without a passkey while their
   enforcement level is ``encourage``, ``required`` or ``enforced``.

..  confval:: postLoginEnrollmentEnabled

   :type: bool
   :Default: ``1``

   Redirects users without a passkey to the enrollment page while their
   grace period runs. When disabled, the redirect starts after the grace
   period. Users with the level ``required`` and no grace period, and
   users with the level ``enforced``, are redirected in both cases.

..  confval:: maxPasskeysPerUser

   :type: int
   :Default: ``10``

   Maximum number of active passkeys of a user, counted on all sites. With
   ``0``, nobody can register a passkey.

..  confval:: recoveryCodesEnabled

   :type: bool
   :Default: ``1``

   Allows users to create recovery codes and to log in with them. When
   disabled, recovery codes are refused on every site.

Challenge settings
------------------

..  confval:: challengeTtlSeconds

   :type: int
   :Default: ``120``

   Time-to-live for challenge tokens in seconds. After expiry the user
   must request a new challenge. 120 seconds is sufficient for most
   authenticators.

Rate limiting
-------------

..  confval:: rateLimitMaxAttempts

   :type: int
   :Default: ``10``

   Maximum requests allowed per IP per endpoint within the rate limit
   window. Exceeding this limit returns HTTP 429.

..  confval:: rateLimitWindowSeconds

   :type: int
   :Default: ``300``

   Duration of the rate limiting window in seconds. The counter resets
   after this period.

..  confval:: recoveryVerificationsPerMinute

   :type: int
   :Default: ``30``

   Maximum full-length recovery code checks per calendar minute across all
   frontend sites and application nodes. Set this option on ``nr_passkeys_fe``.
   Each check may perform ten bcrypt verifications. Size this budget against
   the CPU available for recovery. The per-IP limit remains independent.

Account lockout
---------------

..  confval:: lockoutThreshold

   :type: int
   :Default: ``5``

   The eID ``loginVerify`` endpoint counts failed passkey assertions per
   frontend user and IP address. At the threshold even a valid assertion
   from that address returns HTTP 401 until the lockout expires. A successful
   assertion before the threshold clears the counter. Unknown credentials
   share a separate counter per IP address. Passkey failures do not lock
   the user out from other addresses.

..  confval:: lockoutDurationSeconds

   :type: int
   :Default: ``900``

   Duration of the account lockout in seconds (default: 15 minutes).
   Administrators can unlock accounts manually from the backend module.

Cryptographic algorithms
------------------------

..  confval:: allowedAlgorithms

   :type: string
   :Default: ``ES256``

   Comma-separated list of allowed signing algorithms. Supported values:

   - ``ES256`` -- ECDSA with SHA-256 (recommended)
   - ``ES384`` -- ECDSA with SHA-384
   - ``ES512`` -- ECDSA with SHA-512
   - ``RS256`` -- RSA with SHA-256

   Example for multiple algorithms: ``ES256,RS256``

User verification
-----------------

Every passkey registration and login in the frontend requires user
verification (biometric or PIN). There is no setting for it: the
``userVerification`` setting of ``nr_passkeys_be`` applies to the backend
only.
