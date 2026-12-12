<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Service;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\ParameterType;
use TYPO3\CMS\Core\Database\ConnectionPool;
use TYPO3\CMS\Core\Exception\SiteNotFoundException;
use TYPO3\CMS\Core\Site\Entity\Site;
use TYPO3\CMS\Core\Site\Entity\SiteInterface;
use TYPO3\CMS\Core\Site\SiteFinder;
use TYPO3\CMS\Core\Utility\GeneralUtility;

use function array_keys;
use function array_pop;
use function count;
use function is_numeric;
use function is_string;

/**
 * Service for looking up frontend users (fe_users table).
 *
 * Extracted from FrontendCredentialRepository to separate concerns:
 * credential storage vs. user lookup.
 */
final readonly class FrontendUserLookupService
{
    private const TABLE = 'fe_users';

    private const PAGE_SIZE = 25;

    public function __construct(
        private ConnectionPool $connectionPool,
    ) {}

    /**
     * Page active accounts first, then aggregate each factor separately. Joining
     * both one-to-many tables would multiply passkey and recovery counts.
     *
     * @param list<int>|null $groups null for any group, [] for no matching groups
     *
     * @return array{users: list<array{uid: int, pid: int, username: string, name: string, email: string, graceStart: int, passkeys: int, lastUsed: int, remaining: int}>, hasNext: bool}
     */
    public function searchUsers(string $term, int $pid, ?array $groups, int $page): array
    {
        if ($groups === []) {
            return ['users' => [], 'hasNext' => false];
        }

        $query = $this->connectionPool->getQueryBuilderForTable(self::TABLE);
        $query
            ->select('uid', 'pid', 'username', 'name', 'email', 'passkey_grace_period_start')
            ->from(self::TABLE)
            ->orderBy('username')
            ->addOrderBy('uid')
            ->setFirstResult(($page - 1) * self::PAGE_SIZE)
            ->setMaxResults(self::PAGE_SIZE + 1)
        ;
        if ($term !== '') {
            $pattern = '%' . $query->escapeLikeWildcards($term) . '%';
            $query->andWhere($query->expr()->or(
                $query->expr()->like('username', $query->createNamedParameter($pattern)),
                $query->expr()->like('name', $query->createNamedParameter($pattern)),
                $query->expr()->like('email', $query->createNamedParameter($pattern)),
            ));
        }

        if ($pid > 0) {
            $query->andWhere($query->expr()->eq('pid', $query->createNamedParameter($pid, ParameterType::INTEGER)));
        }

        if ($groups !== null) {
            $conditions = [];
            foreach ($groups as $group) {
                $conditions[] = $query->expr()->inSet('usergroup', $query->quote((string) $group));
            }

            $query->andWhere($query->expr()->or(...$conditions));
        }

        $rows    = $query->executeQuery()->fetchAllAssociative();
        $hasNext = count($rows) > self::PAGE_SIZE;
        if ($hasNext) {
            array_pop($rows);
        }

        return ['users' => $this->summarizeUsers($rows), 'hasNext' => $hasNext];
    }

    /**
     * @param array<int, array<string, mixed>> $rows
     *
     * @return list<array{uid: int, pid: int, username: string, name: string, email: string, graceStart: int, passkeys: int, lastUsed: int, remaining: int}>
     */
    private function summarizeUsers(array $rows): array
    {
        $accounts = [];
        foreach ($rows as $row) {
            if (is_numeric($row['uid'] ?? null)) {
                $accounts[(int) $row['uid']] = $row;
            }
        }

        if ($accounts === []) {
            return [];
        }

        $uids     = array_keys($accounts);
        $passkeys = $this->factorCounts($uids, true);
        $codes    = $this->factorCounts($uids, false);
        $users    = [];
        foreach ($accounts as $uid => $row) {
            $users[] = [
                'uid'        => $uid,
                'pid'        => is_numeric($row['pid'] ?? null) ? (int) $row['pid'] : 0,
                'username'   => is_string($row['username'] ?? null) ? $row['username'] : '',
                'name'       => is_string($row['name'] ?? null) ? $row['name'] : '',
                'email'      => is_string($row['email'] ?? null) ? $row['email'] : '',
                'graceStart' => is_numeric($row['passkey_grace_period_start'] ?? null) ? (int) $row['passkey_grace_period_start'] : 0,
                'passkeys'   => $passkeys[$uid]['total'] ?? 0,
                'lastUsed'   => $passkeys[$uid]['lastUsed'] ?? 0,
                'remaining'  => $codes[$uid]['total'] ?? 0,
            ];
        }

        return $users;
    }

    /**
     * @param list<int> $uids
     *
     * @return array<int, array{total: int, lastUsed: int}>
     */
    private function factorCounts(array $uids, bool $credentials): array
    {
        $table = $credentials ? 'tx_nrpasskeysfe_credential' : 'tx_nrpasskeysfe_recovery_code';
        $query = $this->connectionPool->getQueryBuilderForTable($table);
        $query
            ->select('fe_user')
            ->addSelectLiteral('COUNT(*) AS total')
            ->from($table)
            ->where(
                $query->expr()->in('fe_user', $query->createNamedParameter($uids, ArrayParameterType::INTEGER)),
                $query->expr()->eq($credentials ? 'revoked_at' : 'used_at', 0),
            )
            ->groupBy('fe_user')
        ;
        if ($credentials) {
            $query->addSelectLiteral('MAX(' . $query->quoteIdentifier('last_used_at') . ') AS last_used');
        }

        $result = [];
        foreach ($query->executeQuery()->iterateAssociative() as $row) {
            if (is_numeric($row['fe_user'] ?? null)) {
                $result[(int) $row['fe_user']] = [
                    'total'    => is_numeric($row['total'] ?? null) ? (int) $row['total'] : 0,
                    'lastUsed' => is_numeric($row['last_used'] ?? null) ? (int) $row['last_used'] : 0,
                ];
            }
        }

        return $result;
    }

    /**
     * Find an active frontend user UID by username.
     *
     * Queries the fe_users table for a non-disabled, non-deleted user.
     */
    public function findFeUserUidByUsername(string $username, ?SiteInterface $site = null): ?int
    {
        $queryBuilder = $this->connectionPool->getQueryBuilderForTable(self::TABLE);
        $queryBuilder
            ->select('uid', 'pid')
            ->from(self::TABLE)
            ->where(
                $queryBuilder->expr()->eq(
                    'username',
                    $queryBuilder->createNamedParameter($username),
                ),
                $queryBuilder->expr()->eq('disable', 0),
                $queryBuilder->expr()->eq('deleted', 0),
            )
        ;
        if (!$site instanceof SiteInterface) {
            $row = $queryBuilder->executeQuery()->fetchAssociative();

            return is_array($row) && is_numeric($row['uid'] ?? null) ? (int) $row['uid'] : null;
        }

        $uid = null;
        foreach ($queryBuilder->executeQuery()->iterateAssociative() as $candidate) {
            if (is_numeric($candidate['pid'] ?? null) && $this->allowsStoragePid((int) $candidate['pid'], $site) && is_numeric($candidate['uid'] ?? null)) {
                if ($uid !== null) {
                    return null;
                }

                $uid = (int) $candidate['uid'];
            }
        }

        return $uid;
    }

    public function ownerStoragePid(int $uid, SiteInterface $site): ?int
    {
        $db  = $this->connectionPool->getConnectionForTable(self::TABLE);
        $pid = $db->select(['pid'], self::TABLE, ['uid' => $uid, 'disable' => 0, 'deleted' => 0])->fetchOne();

        return is_numeric($pid) && $this->allowsStoragePid((int) $pid, $site) ? (int) $pid : null;
    }

    private function allowsStoragePid(int $pid, SiteInterface $site): bool
    {
        if ($pid <= 0 || !$site instanceof Site) {
            return false;
        }

        $folders = SiteConfigurationService::setting($site, 'userStoragePids');
        if (!in_array($folders, [null, '', []], true)) {
            $values = is_string($folders) ? explode(',', $folders) : $folders;
            if (!is_array($values)) {
                return false;
            }

            foreach ($values as $value) {
                if ((is_int($value) || is_string($value)) && trim((string) $value) === (string) $pid) {
                    return true;
                }
            }

            return false;
        }

        try {
            return GeneralUtility::makeInstance(SiteFinder::class)->getSiteByPageId($pid)->getIdentifier() === $site->getIdentifier();
        } catch (SiteNotFoundException) {
            return false;
        }
    }

    /**
     * Look up a frontend user's username by UID.
     *
     * Returns null if no matching active user is found.
     * Checks disable/deleted flags for consistency with findFeUserUidByUsername.
     *
     * @return array{uid: int, username: string}|null
     */
    public function findFeUserByUid(int $uid): ?array
    {
        $queryBuilder = $this->connectionPool->getQueryBuilderForTable(self::TABLE);
        $row          = $queryBuilder
            ->select('uid', 'username')
            ->from(self::TABLE)
            ->where(
                $queryBuilder->expr()->eq(
                    'uid',
                    $queryBuilder->createNamedParameter($uid, ParameterType::INTEGER),
                ),
                $queryBuilder->expr()->eq('disable', 0),
                $queryBuilder->expr()->eq('deleted', 0),
            )
            ->executeQuery()
            ->fetchAssociative();

        if ($row === false) {
            return null;
        }

        return [
            'uid'      => is_numeric($row['uid'] ?? null) ? (int) $row['uid'] : 0,
            'username' => is_string($row['username'] ?? null) ? $row['username'] : '',
        ];
    }
}
