/**
 * PasskeyFeAdmin - Interactive admin dashboard for FE passkey management.
 *
 * Handles:
 *  - Enforcement level and grace period of a group (AJAX POST to update fe_groups)
 *  - FE user passkey lookup (AJAX GET to list credentials)
 *  - Single-credential revocation
 *  - Revoke-all for a user
 *  - Unlock (reset rate-limiter) for a user
 *  - Reset the grace period of a user
 *
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import AjaxRequest from '@typo3/core/ajax/ajax-request.js';
import { sudoModeInterceptor } from '@typo3/backend/security/sudo-mode-interceptor.js';
import Modal from '@typo3/backend/modal.js';
import Notification from '@typo3/backend/notification.js';
import DocumentService from '@typo3/core/document-service.js';
import { returnFocus } from '@netresearch/nr-passkeys-fe/ReturnFocus.js';

class PasskeyFeAdmin {
  constructor() {
    /** @type {number|null} */
    this.currentFeUserUid = null;

    DocumentService.ready().then(() => this.initialize());
  }

  initialize() {
    this.bindEnforcementForms();
    this.bindUserLookup();
    this.bindRevokeAll();
    this.bindUnlockUser();
    this.bindResetGrace();
  }

  // ---------------------------------------------------------------------------
  // i18n helpers
  // ---------------------------------------------------------------------------

  /**
   * @param {string} key
   * @param {string} fallback
   * @returns {string}
   */
  translate(key, fallback) {
    return (TYPO3.lang && TYPO3.lang[key]) || fallback;
  }

  /**
   * @param {*} error
   * @returns {Promise<string>}
   */
  async extractErrorMessage(error) {
    try {
      if (error && typeof error.resolve === 'function') {
        const data = await error.resolve();
        if (data && data.error) {
          return data.error;
        }
      }
    } catch {
      // Cannot parse response body; fall through
    }

    if (error && error.response) {
      return this.translate(
        'js.error.server',
        'Server returned an error (status ' + error.response.status + '). Please try again.',
      );
    }

    return this.translate('js.error.network', 'Network error. Please check your connection.');
  }

  // ---------------------------------------------------------------------------
  // Enforcement level and grace period of a group
  // ---------------------------------------------------------------------------

  bindEnforcementForms() {
    document.querySelectorAll('.passkey-fe-enforcement-form').forEach((form) => {
      form.elements.enforcement.addEventListener('change', () => this.handleLevelChange(form));
      form.elements.gracePeriodDays.addEventListener('input', () => this.updateEnforcementStatus(form));
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        void this.saveEnforcement(form);
      });
    });
  }

  /**
   * A group changes to Required and has no grace period: its days were never
   * set, or 0 was chosen for an earlier Required. The stored values cannot
   * tell the two apart, so the default is only proposed.
   */
  needsGraceProposal(form) {
    const { enforcement, gracePeriodDays } = form.elements;

    return enforcement.value === 'required'
      && enforcement.dataset.originalValue !== 'required'
      && gracePeriodDays.dataset.originalValue === '0';
  }

  handleLevelChange(form) {
    const { enforcement, gracePeriodDays } = form.elements;

    gracePeriodDays.disabled = enforcement.value !== 'required';
    gracePeriodDays.value = this.needsGraceProposal(form)
      ? gracePeriodDays.dataset.proposal
      : gracePeriodDays.dataset.originalValue;
    this.updateEnforcementStatus(form);
  }

  /**
   * Say below the days whether the group has unsaved changes.
   */
  updateEnforcementStatus(form) {
    const { enforcement, gracePeriodDays } = form.elements;
    let message = '';

    if (this.needsGraceProposal(form) && gracePeriodDays.value === gracePeriodDays.dataset.proposal) {
      message = this.translate(
        'js.enforcement.proposal',
        'Not saved yet. %d days are proposed because this group has no grace period. Enter 0 for no grace period.',
      ).replace('%d', gracePeriodDays.value);
    } else if (enforcement.value !== enforcement.dataset.originalValue
      || gracePeriodDays.value !== gracePeriodDays.dataset.originalValue) {
      message = this.translate('js.enforcement.unsaved', 'Not saved yet.');
    }

    const status = form.closest('tr').querySelector('[role="status"]');
    if (status.textContent !== message) {
      status.textContent = message;
    }
  }

  async saveEnforcement(form) {
    if (form.getAttribute('aria-busy') === 'true') {
      return;
    }

    const { enforcement: select, gracePeriodDays } = form.elements;
    const enforcement = select.value;
    const label = select.selectedOptions[0] ? select.selectedOptions[0].textContent.trim() : enforcement;
    const body = { groupUid: parseInt(form.dataset.groupUid, 10), enforcement };
    if (enforcement === 'required') {
      body.gracePeriodDays = gracePeriodDays.valueAsNumber;
    }

    const control = document.activeElement;
    form.setAttribute('aria-busy', 'true');

    try {
      const url = TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_update_enforcement;
      if (!url) {
        throw new Error('AJAX route nr_passkeys_fe_admin_update_enforcement not registered.');
      }
      const response = await new AjaxRequest(url).addMiddleware(sudoModeInterceptor).post(body);
      const data = await response.resolve();

      if (data.status === 'ok') {
        select.dataset.originalValue = enforcement;
        if ('gracePeriodDays' in body) {
          gracePeriodDays.dataset.originalValue = String(body.gracePeriodDays);
          // "010" is saved as 10: show what is stored, unless edited meanwhile.
          if (gracePeriodDays.valueAsNumber === body.gracePeriodDays) {
            gracePeriodDays.value = gracePeriodDays.dataset.originalValue;
          }
        }
        this.updateEnforcementStatus(form);
        Notification.success(
          this.translate('js.enforcement.updated', 'Enforcement updated'),
          this.translate('js.enforcement.setTo', 'Group enforcement set to "%s".').replace('%s', label),
        );
      } else {
        Notification.error(
          this.translate('js.enforcement.failed', 'Update failed'),
          data.error || this.translate('js.error.unknown', 'Unknown error.'),
        );
      }
    } catch (error) {
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.enforcement.failed', 'Update failed'), message);
    } finally {
      form.removeAttribute('aria-busy');
      await returnFocus(control);
    }
  }

  // ---------------------------------------------------------------------------
  // FE user passkey lookup
  // ---------------------------------------------------------------------------

  bindUserLookup() {
    const input = document.getElementById('passkey-fe-user-uid-input');
    document.querySelectorAll('[data-passkey-user]').forEach((button) => {
      button.addEventListener('click', () => {
        if (!input || input.disabled) {
          return;
        }
        input.value = button.dataset.passkeyUser;
        input.focus();
        void this.handleLoadUser();
      });
    });
    const loadBtn = document.getElementById('passkey-fe-load-user');
    if (loadBtn) {
      loadBtn.addEventListener('click', () => this.handleLoadUser());
    }
  }

  async handleLoadUser() {
    const input = document.getElementById('passkey-fe-user-uid-input');
    if (!input) {
      return;
    }

    const feUserUid = parseInt(input.value, 10);
    if (!feUserUid || feUserUid <= 0) {
      Notification.warning(
        this.translate('js.admin.lookup.invalidUid', 'Invalid UID'),
        this.translate('js.admin.lookup.invalidUid', 'Please enter a valid frontend user UID.'),
      );
      return;
    }

    const container = document.getElementById('passkey-fe-user-credentials');
    container?.classList.add('d-none');
    input.disabled = true;
    this.currentFeUserUid = feUserUid;

    const loadBtn = document.getElementById('passkey-fe-load-user');
    if (loadBtn) {
      loadBtn.disabled = true;
    }

    try {
      // The route URL already carries its ?token=; appending a second '?'
      // made the token 'abc?feUserUid=1', which the backend rejects.
      const response = await new AjaxRequest(TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_list)
        .withQueryArguments({ feUserUid })
        .get();
      const data = await response.resolve();

      this.renderCredentialTable(data.credentials || []);

      container?.classList.remove('d-none');
    } catch (error) {
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.admin.lookup.loadFailed', 'Load failed'), message);
    } finally {
      input.disabled = false;
      if (loadBtn) {
        loadBtn.disabled = false;
      }
    }
  }

  /**
   * @param {Array<{uid: number, label: string, siteIdentifier: string, createdAt: number, lastUsedAt: number, isRevoked: boolean, backupEligible?: boolean|null}>} credentials
   */
  renderCredentialTable(credentials) {
    const tbody = document.getElementById('passkey-fe-credentials-body');
    if (!tbody) {
      return;
    }

    // Clear existing rows safely
    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }

    if (credentials.length === 0) {
      const row = tbody.insertRow();
      const cell = row.insertCell();
      cell.colSpan = 7;
      cell.className = 'text-variant text-center';
      cell.textContent = this.translate('js.admin.lookup.noCredentials', 'No credentials found.');
      return;
    }

    credentials.forEach((cred) => {
      const row = tbody.insertRow();

      const formatDate = (ts) => ts > 0
        ? new Date(ts * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
        : '—';

      // Text cells. A revoked credential is muted on the leaf cells: core's
      // text-variant mixes with currentColor on TYPO3 14, so it must not be
      // set on the row as well as on anything inside it.
      const addTextCell = (text) => {
        const cell = row.insertCell();
        cell.textContent = text;
        if (cred.isRevoked) {
          cell.className = 'text-variant';
        }
      };

      addTextCell(cred.label || this.translate('js.admin.lookup.unlabelled', '(unlabelled)'));
      addTextCell(cred.siteIdentifier);
      addTextCell(formatDate(cred.createdAt));
      addTextCell(formatDate(cred.lastUsedAt));

      switch (cred.backupEligible) {
        case true:
          addTextCell(this.translate('js.admin.backup.eligible', 'Backup eligible'));
          break;
        case false:
          addTextCell(this.translate('js.admin.backup.deviceBound', 'Device-bound'));
          break;
        default:
          addTextCell(this.translate('js.admin.backup.unknown', 'Backup eligibility unknown'));
      }

      // Status badge
      const statusCell = row.insertCell();
      const badge = document.createElement('span');
      // Core badge variants follow the backend colour scheme; Bootstrap's
      // background utilities keep one fixed colour pair in both schemes.
      badge.className = cred.isRevoked ? 'badge badge-default' : 'badge badge-success';
      badge.textContent = cred.isRevoked
        ? this.translate('js.admin.lookup.status.revoked', 'Revoked')
        : this.translate('js.admin.lookup.status.active', 'Active');
      statusCell.appendChild(badge);

      // Actions
      const actionsCell = row.insertCell();
      actionsCell.className = 'col-control nowrap';

      if (!cred.isRevoked) {
        const revokeBtn = document.createElement('button');
        revokeBtn.type = 'button';
        revokeBtn.className = 'btn btn-default btn-sm passkey-fe-revoke-single';
        revokeBtn.dataset.credentialUid = String(cred.uid);
        revokeBtn.title = this.translate('js.admin.lookup.action.revokeTitle', 'Revoke this passkey');
        revokeBtn.textContent = this.translate('js.admin.lookup.action.revoke', 'Revoke');
        revokeBtn.addEventListener('click', (event) => this.handleRevokeSingle(event));
        actionsCell.appendChild(revokeBtn);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Revoke single credential
  // ---------------------------------------------------------------------------

  async handleRevokeSingle(event) {
    const button = event.currentTarget;
    const credentialUid = parseInt(button.dataset.credentialUid, 10);

    const confirmed = await this.confirm(
      this.translate('js.admin.revoke.title', 'Revoke passkey'),
      this.translate('js.revoke.confirm', 'Revoke this passkey? This cannot be undone.'),
    );

    if (!confirmed) {
      return;
    }

    button.disabled = true;

    try {
      const response = await new AjaxRequest(
        TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_remove,
      ).addMiddleware(sudoModeInterceptor).post({
        feUserUid: this.currentFeUserUid,
        credentialUid,
      });
      const data = await response.resolve();

      if (data.status === 'ok') {
        Notification.success(
          this.translate('js.revoke.success', 'Passkey revoked'),
          this.translate('js.revoke.message', 'The passkey has been revoked successfully.'),
        );
        // Reload the credential list
        await this.handleLoadUser();
      } else {
        button.disabled = false;
        Notification.error(
          this.translate('js.revoke.failed', 'Revoke failed'),
          data.error || this.translate('js.error.unknown', 'Unknown error.'),
        );
      }
    } catch (error) {
      button.disabled = false;
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.revoke.failed', 'Revoke failed'), message);
    } finally {
      await returnFocus(button);
    }
  }

  // ---------------------------------------------------------------------------
  // Revoke all
  // ---------------------------------------------------------------------------

  bindRevokeAll() {
    const btn = document.getElementById('passkey-fe-revoke-all');
    if (btn) {
      btn.addEventListener('click', () => this.handleRevokeAll());
    }
  }

  async handleRevokeAll() {
    if (!this.currentFeUserUid) {
      return;
    }

    const confirmed = await this.confirm(
      this.translate('js.admin.revokeAll.title', 'Revoke all passkeys'),
      this.translate(
        'js.revokeAll.confirm',
        'Revoke ALL passkeys for this user? This cannot be undone.',
      ),
    );

    if (!confirmed) {
      return;
    }

    const btn = document.getElementById('passkey-fe-revoke-all');
    if (btn) {
      btn.disabled = true;
    }

    try {
      const response = await new AjaxRequest(
        TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_revoke_all,
      ).addMiddleware(sudoModeInterceptor).post({ feUserUid: this.currentFeUserUid });
      const data = await response.resolve();

      if (data.status === 'ok') {
        Notification.success(
          this.translate('js.revokeAll.success', 'All passkeys revoked'),
          this.translate('js.revokeAll.message', 'All passkeys have been revoked for this user.'),
        );
        await this.handleLoadUser();
      } else {
        Notification.error(
          this.translate('js.revokeAll.failed', 'Revoke all failed'),
          data.error || this.translate('js.error.unknown', 'Unknown error.'),
        );
      }
    } catch (error) {
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.revokeAll.failed', 'Revoke all failed'), message);
    } finally {
      if (btn) {
        btn.disabled = false;
      }
      await returnFocus(btn);
    }
  }

  // ---------------------------------------------------------------------------
  // Unlock user (reset rate-limiter)
  // ---------------------------------------------------------------------------

  bindUnlockUser() {
    const btn = document.getElementById('passkey-fe-unlock-user');
    if (btn) {
      btn.addEventListener('click', () => this.handleUnlockUser());
    }
  }

  async handleUnlockUser() {
    if (!this.currentFeUserUid) {
      return;
    }

    // Prompt for username (needed for audit log and rate-limiter key)
    const username = window.prompt(
      this.translate(
        'js.unlock.confirm',
        'Enter the FE username to reset the login lock:',
      ),
    );
    if (!username || username.trim() === '') {
      return;
    }

    const btn = document.getElementById('passkey-fe-unlock-user');
    const originalText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = this.translate('js.unlock.progress', 'Resetting...');
    }

    try {
      const response = await new AjaxRequest(
        TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_unlock,
      ).addMiddleware(sudoModeInterceptor).post({
        feUserUid: this.currentFeUserUid,
        username: username.trim(),
      });
      const data = await response.resolve();

      if (data.status === 'ok') {
        if (btn) {
          btn.textContent = this.translate('js.unlock.done', 'Reset');
        }
        Notification.success(
          this.translate('js.unlock.success', 'Login lock reset'),
          this.translate('js.unlock.message', 'Failed login attempt counter reset for "%s".').replace('%s', username.trim()),
        );
      } else {
        if (btn) {
          btn.textContent = originalText;
          btn.disabled = false;
        }
        Notification.error(
          this.translate('js.unlock.failed', 'Reset failed'),
          data.error || this.translate('js.error.unknown', 'Unknown error.'),
        );
      }
    } catch (error) {
      if (btn) {
        btn.textContent = originalText;
        btn.disabled = false;
      }
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.unlock.failed', 'Reset failed'), message);
    } finally {
      await returnFocus(btn);
    }
  }

  // ---------------------------------------------------------------------------
  // Reset grace period
  // ---------------------------------------------------------------------------

  bindResetGrace() {
    const btn = document.getElementById('passkey-fe-reset-grace');
    if (btn) {
      btn.addEventListener('click', () => this.handleResetGrace());
    }
  }

  async handleResetGrace() {
    if (!this.currentFeUserUid) {
      return;
    }

    const confirmed = await this.confirm(
      this.translate('js.admin.resetGrace.title', 'Reset grace period'),
      this.translate(
        'js.resetGrace.confirm',
        'Reset the grace period of this user? A new grace period starts on the next page the user visits while passkeys are required.',
      ),
    );

    if (!confirmed) {
      return;
    }

    const btn = document.getElementById('passkey-fe-reset-grace');
    if (btn) {
      btn.disabled = true;
    }

    try {
      const response = await new AjaxRequest(
        TYPO3.settings.ajaxUrls.nr_passkeys_fe_admin_reset_grace_period,
      ).addMiddleware(sudoModeInterceptor).post({ feUserUid: this.currentFeUserUid });
      const data = await response.resolve();

      if (data.status === 'ok') {
        Notification.success(
          this.translate('js.resetGrace.success', 'Grace period reset'),
          this.translate('js.resetGrace.message', 'The grace period starts again on the next visit.'),
        );
      } else {
        Notification.error(
          this.translate('js.resetGrace.failed', 'Reset failed'),
          data.error || this.translate('js.error.unknown', 'Unknown error.'),
        );
      }
    } catch (error) {
      const message = await this.extractErrorMessage(error);
      Notification.error(this.translate('js.resetGrace.failed', 'Reset failed'), message);
    } finally {
      if (btn) {
        btn.disabled = false;
      }
      await returnFocus(btn);
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------

  /**
   * Show a TYPO3 Modal confirmation dialog.
   *
   * @param {string} title
   * @param {string} message
   * @returns {Promise<boolean>}
   */
  confirm(title, message) {
    const control = document.activeElement;
    const dialog = Modal.confirm(title, message);
    void returnFocus(control);

    return new Promise((resolve) => {
      dialog.addEventListener('confirm.button.ok', () => {
        resolve(true);
        dialog.hideModal();
      });
      dialog.addEventListener('confirm.button.cancel', () => dialog.hideModal());
      dialog.addEventListener('typo3-modal-hidden', () => resolve(false));
    });
  }
}

export default new PasskeyFeAdmin();
