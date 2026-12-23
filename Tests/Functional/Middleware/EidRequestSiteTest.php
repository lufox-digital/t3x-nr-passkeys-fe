<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Functional\Middleware;

use Netresearch\NrPasskeysFe\Tests\AbstractPasskeyFunctionalTestCase;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\Test;
use TYPO3\CMS\Core\Http\MiddlewareStackResolver;

use function array_filter;
use function array_keys;
use function array_reverse;
use function array_values;
use function in_array;
use function iterator_to_array;

/**
 * The eID endpoints read the site from the request. TYPO3 declares no order
 * between its site resolver and its eID handler, so the order depends on the
 * middlewares of all installed extensions unless this extension states it.
 */
#[CoversNothing]
final class EidRequestSiteTest extends AbstractPasskeyFunctionalTestCase
{
    #[Test]
    public function theSiteIsResolvedBeforeAnEidRequestIsHandled(): void
    {
        $expected = ['typo3/cms-frontend/site', 'nr-passkeys-fe/public-route-resolver', 'typo3/cms-frontend/eid'];
        // The resolver returns the middleware that runs last first.
        $stack = array_reverse(array_keys(iterator_to_array($this->get(MiddlewareStackResolver::class)->resolve('frontend'))));

        self::assertSame(
            $expected,
            array_values(array_filter($stack, static fn (string $name): bool => in_array($name, $expected, true))),
        );
    }
}
