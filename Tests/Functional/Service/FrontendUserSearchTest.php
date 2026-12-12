<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Functional\Service;

use Netresearch\NrPasskeysFe\Service\FrontendUserLookupService;
use Netresearch\NrPasskeysFe\Tests\AbstractPasskeyFunctionalTestCase;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Test;
use TYPO3\CMS\Core\Cache\Backend\NullBackend;

#[CoversClass(FrontendUserLookupService::class)]
final class FrontendUserSearchTest extends AbstractPasskeyFunctionalTestCase
{
    protected array $configurationToUseInTestInstance = [
        'SYS' => [
            'caching' => [
                'cacheConfigurations' => [
                    'nr_passkeys_fe_nonce' => [
                        'backend' => NullBackend::class,
                    ],
                ],
            ],
        ],
    ];

    private FrontendUserLookupService $subject;

    protected function setUp(): void
    {
        parent::setUp();
        $this->importCSVDataSet(__DIR__ . '/Fixtures/user_search.csv');
        $this->importCSVDataSet(__DIR__ . '/Fixtures/tx_nrpasskeysfe_credential.csv');
        $this->subject = $this->get(FrontendUserLookupService::class);
    }

    #[Test]
    public function findsAccountsByNameEmailOrLoginWithoutMultiplyingCounts(): void
    {
        foreach (['Jane Doe', 'jane@example.org', 'testuser1'] as $term) {
            $result = $this->subject->searchUsers($term, 0, null, 1);
            self::assertCount(1, $result['users']);
            $user = $result['users'][0];
            self::assertSame(1, $user['uid']);
            self::assertSame(3, $user['passkeys']);
            self::assertSame(1700002000, $user['lastUsed']);
            self::assertSame(2, $user['remaining']);
            self::assertSame(1700000000, $user['graceStart']);
        }
    }

    #[Test]
    public function combinesStorageAndGroupFiltersAndTreatsWildcardsLiterally(): void
    {
        $result = $this->subject->searchUsers('_', 2, [1], 1);
        self::assertCount(1, $result['users']);
        self::assertSame(3, $result['users'][0]['uid']);
        self::assertSame(0, $result['users'][0]['passkeys']);
        self::assertSame(0, $result['users'][0]['remaining']);
        self::assertSame([], $this->subject->searchUsers('%', 0, null, 1)['users']);
        self::assertSame([], $this->subject->searchUsers('', 2, [2], 1)['users']);
        self::assertSame([], $this->subject->searchUsers('', 0, [], 1)['users']);
        self::assertCount(4, $this->subject->searchUsers('', 0, [1], 1)['users']);
    }

    #[Test]
    public function pagesInStableOrderAcrossDuplicateUsernames(): void
    {
        $first  = $this->subject->searchUsers('duplicate', 0, null, 1);
        $second = $this->subject->searchUsers('duplicate', 0, null, 2);

        self::assertCount(25, $first['users']);
        self::assertTrue($first['hasNext']);
        self::assertSame(125, $first['users'][24]['uid']);
        self::assertCount(1, $second['users']);
        self::assertSame(126, $second['users'][0]['uid']);
        self::assertFalse($second['hasNext']);
    }
}
