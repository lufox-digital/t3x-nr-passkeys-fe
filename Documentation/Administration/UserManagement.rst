.. SPDX-License-Identifier: GPL-2.0-or-later
.. SPDX-FileCopyrightText: Lufox Digital GmbH

..  include:: ../Includes.rst.txt

..  _administration-user-management:

User Management
===============

Administrators can manage frontend user passkeys from the backend
module or via the ``fe_users`` record in the list module.

Viewing credentials in fe_users
---------------------------------

When editing a ``fe_users`` record in :guilabel:`Web > List`, a
read-only info element shows:

- Number of registered passkeys
- Last used date
- Backup eligibility reported by the authenticator during registration
- Enforcement level applicable to the user

This uses a custom TCA element (``passkey_fe_info``) registered
by the extension.

The user record and dashboard show whether the authenticator allows a passkey
to be backed up. A device-bound key cannot be backed up. Credentials registered
before the database schema update show an unknown status. The flag describes
the ability to back up a key, independently of its current backup state.

Finding a user
--------------

Search by part of a username, name or email address. Leave the field blank
to browse active accounts, 25 per page. Narrow the results by storage folder
UID or membership in a group with the selected enforcement level. A user in
several groups may match several levels. The effective login policy also
depends on the site and the strictest group.

Counts include active passkeys and unused recovery codes across all sites.
The dates show the latest use of an active passkey and the recorded start
of the grace period. A dash means no date was recorded. The start date alone
does not indicate whether a grace period is still in effect.

Choose the load button on a row to open the existing credential view.
Administrators can also enter a known user UID directly.

Backend module actions
-----------------------

From :guilabel:`Site Management > Passkey Management FE`:

..  rst-class:: dl-parameters

List credentials
    View all passkeys registered by a specific user.

Revoke a credential
    Immediately invalidate a specific passkey. The user must re-enroll
    from that device.

Revoke all credentials
    Remove all passkeys for a user. Use when a user's device is lost
    or stolen.

Reset grace period
    Clear the user's grace period start
    (``fe_users.passkey_grace_period_start`` set to 0). While the user is
    under ``required`` enforcement without a passkey, the next page request
    starts a new grace period of the configured length. Changing the
    enforcement level or the grace period days does not restart a grace
    period; this action does.

Unlock account
    If the user's account is locked due to too many failed attempts,
    unlock it immediately.

Invalidating passkeys via database
------------------------------------

In an emergency, you can revoke all passkeys for a user directly:

..  code-block:: sql

    -- View credentials
    SELECT * FROM tx_nrpasskeysfe_credential
    WHERE fe_user = <uid>;

    -- Revoke all credentials for a user
    UPDATE tx_nrpasskeysfe_credential
    SET deleted = 1
    WHERE fe_user = <uid>;

    -- Or hard-delete
    DELETE FROM tx_nrpasskeysfe_credential
    WHERE fe_user = <uid>;

..  warning::

    Direct database manipulation bypasses audit logging. Prefer using
    the backend module or admin API when possible.
