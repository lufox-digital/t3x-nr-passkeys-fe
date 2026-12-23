<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

use Netresearch\NrPasskeysFe\Middleware\PasskeyEnrollmentInterstitial;
use Netresearch\NrPasskeysFe\Middleware\PasskeyPublicRouteResolver;

return [
    'frontend' => [
        'nr-passkeys-fe/public-route-resolver' => [
            'target' => PasskeyPublicRouteResolver::class,
            // TYPO3 declares no order between the site resolver and the eID
            // handler. The eID endpoints of this extension read the site from
            // the request, so this middleware sits between the two.
            'after'  => ['typo3/cms-frontend/site'],
            'before' => ['typo3/cms-frontend/eid', 'typo3/cms-frontend/authentication'],
        ],
        'nr-passkeys-fe/enrollment-interstitial' => [
            'target' => PasskeyEnrollmentInterstitial::class,
            'after'  => ['typo3/cms-frontend/authentication'],
        ],
    ],
];
