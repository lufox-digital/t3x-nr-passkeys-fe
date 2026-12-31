<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Functional\Configuration;

use Netresearch\NrPasskeysFe\Tests\AbstractPasskeyFunctionalTestCase;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\Test;
use Psr\Log\LogLevel;
use TYPO3\CMS\Core\Core\Environment;
use TYPO3\CMS\Core\Log\Writer\FileWriter;

#[CoversNothing]
final class LogFileTest extends AbstractPasskeyFunctionalTestCase
{
    protected bool $initializeDatabase = false;

    #[Test]
    public function theLogFileIsBelowTheVarPath(): void
    {
        $writers = $GLOBALS['TYPO3_CONF_VARS']['LOG']['Netresearch']['NrPasskeysFe']['writerConfiguration'][LogLevel::WARNING] ?? [];

        self::assertSame(Environment::getVarPath() . '/log/passkey_fe_auth.log', $writers[FileWriter::class]['logFile'] ?? null);
    }
}
