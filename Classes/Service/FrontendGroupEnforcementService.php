<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Service;

use Doctrine\DBAL\ParameterType;
use RuntimeException;
use TYPO3\CMS\Core\Database\ConnectionPool;
use TYPO3\CMS\Core\Database\Query\Restriction\DeletedRestriction;
use TYPO3\CMS\Core\DataHandling\DataHandler;
use TYPO3\CMS\Core\Utility\GeneralUtility;

use function array_filter;
use function implode;
use function in_array;
use function is_numeric;
use function is_string;

/**
 * Writes the passkey enforcement level and the grace period of a frontend user
 * group.
 *
 * The write goes through DataHandler as the current backend user, so it is
 * checked against the TCA, recorded in the history and clears the caches the
 * same way an edit in the record form does.
 */
final readonly class FrontendGroupEnforcementService
{
    /**
     * The values of fe_groups.passkey_enforcement, as the TCA select offers them
     * (Configuration/TCA/Overrides/fe_groups.php).
     */
    public const LEVELS = ['off', 'encourage', 'required', 'enforced'];

    /**
     * Range and default of fe_groups.passkey_grace_period_days, as in the TCA.
     * 0 days means no grace period.
     */
    public const GRACE_DAYS_MIN = 0;

    public const GRACE_DAYS_MAX = 365;

    public const GRACE_DAYS_DEFAULT = 14;

    public function __construct(
        private ConnectionPool $connectionPool,
    ) {}

    public static function isValidLevel(string $level): bool
    {
        return in_array($level, self::LEVELS, true);
    }

    public static function isValidGraceDays(int $days): bool
    {
        return $days >= self::GRACE_DAYS_MIN && $days <= self::GRACE_DAYS_MAX;
    }

    /**
     * Whether a frontend user group with this uid exists (deleted ones do not).
     */
    public function groupExists(int $groupUid): bool
    {
        return $this->findSettings($groupUid) !== null;
    }

    /**
     * Set the enforcement level, and the days of the grace period unless null,
     * and return the level now stored.
     *
     * @throws RuntimeException when DataHandler reports an error or a stored
     *                          value is not the requested one
     */
    public function setLevel(int $groupUid, string $level, ?int $graceDays = null): string
    {
        $fields = ['passkey_enforcement' => $level];
        if ($graceDays !== null) {
            $fields['passkey_grace_period_days'] = $graceDays;
        }

        $dataHandler = GeneralUtility::makeInstance(DataHandler::class);
        $dataHandler->start(['fe_groups' => [$groupUid => $fields]], []);
        $dataHandler->process_datamap();

        if ($dataHandler->errorLog !== []) {
            // errorLog is typed array<string> on 14.3 and plain array on 13.4.
            throw new RuntimeException(implode(' ', array_filter($dataHandler->errorLog, is_string(...))), 1790000001);
        }

        // An empty error log does not prove the write: DataHandler drops a
        // field it may not write, and moves a number into the TCA range,
        // without logging it. The stored values do.
        $stored = $this->findSettings($groupUid);
        if ($stored === null || $stored['level'] !== $level || ($graceDays !== null && $stored['graceDays'] !== $graceDays)) {
            throw new RuntimeException('The enforcement settings were not stored.', 1790000002);
        }

        return $stored['level'];
    }

    /**
     * @return array{level: string, graceDays: int}|null
     */
    private function findSettings(int $groupUid): ?array
    {
        $queryBuilder = $this->connectionPool->getQueryBuilderForTable('fe_groups');
        $queryBuilder->getRestrictions()->removeAll()->add(GeneralUtility::makeInstance(DeletedRestriction::class));

        $row = $queryBuilder
            ->select('passkey_enforcement', 'passkey_grace_period_days')
            ->from('fe_groups')
            ->where($queryBuilder->expr()->eq('uid', $queryBuilder->createNamedParameter($groupUid, ParameterType::INTEGER)))
            ->executeQuery()
            ->fetchAssociative();

        if ($row === false || !is_string($row['passkey_enforcement'])) {
            return null;
        }

        $graceDays = $row['passkey_grace_period_days'];

        return ['level' => $row['passkey_enforcement'], 'graceDays' => is_numeric($graceDays) ? (int) $graceDays : 0];
    }
}
