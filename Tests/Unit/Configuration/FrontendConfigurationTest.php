<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Unit\Configuration;

use Netresearch\NrPasskeysFe\Configuration\FrontendConfiguration;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use TYPO3\CMS\Core\Configuration\ExtensionConfiguration;
use TYPO3\CMS\Core\Utility\GeneralUtility;

#[CoversClass(FrontendConfiguration::class)]
final class FrontendConfigurationTest extends TestCase
{
    protected function tearDown(): void
    {
        GeneralUtility::purgeInstances();
        parent::tearDown();
    }

    #[Test]
    public function constructorWithDefaultsReturnsExpectedValues(): void
    {
        $config = new FrontendConfiguration();

        self::assertTrue($config->isEnableFePasskeys());
        self::assertSame(10, $config->getMaxPasskeysPerUser());
        self::assertTrue($config->isRecoveryCodesEnabled());
        self::assertTrue($config->isEnrollmentBannerEnabled());
        self::assertTrue($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function fromArrayWithEmptyArrayReturnsDefaults(): void
    {
        $config = FrontendConfiguration::fromArray([]);

        self::assertTrue($config->isEnableFePasskeys());
        self::assertSame(10, $config->getMaxPasskeysPerUser());
        self::assertTrue($config->isRecoveryCodesEnabled());
        self::assertTrue($config->isEnrollmentBannerEnabled());
        self::assertTrue($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function fromArrayWithAllOverridesReturnsCustomValues(): void
    {
        $config = FrontendConfiguration::fromArray([
            'enableFePasskeys'           => '0',
            'maxPasskeysPerUser'         => '5',
            'recoveryCodesEnabled'       => '0',
            'enrollmentBannerEnabled'    => '0',
            'postLoginEnrollmentEnabled' => '0',
        ]);

        self::assertFalse($config->isEnableFePasskeys());
        self::assertSame(5, $config->getMaxPasskeysPerUser());
        self::assertFalse($config->isRecoveryCodesEnabled());
        self::assertFalse($config->isEnrollmentBannerEnabled());
        self::assertFalse($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function booleanStringZeroConvertsToFalse(): void
    {
        $config = FrontendConfiguration::fromArray([
            'enableFePasskeys'           => '0',
            'recoveryCodesEnabled'       => '0',
            'enrollmentBannerEnabled'    => '0',
            'postLoginEnrollmentEnabled' => '0',
        ]);

        self::assertFalse($config->isEnableFePasskeys());
        self::assertFalse($config->isRecoveryCodesEnabled());
        self::assertFalse($config->isEnrollmentBannerEnabled());
        self::assertFalse($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function booleanStringOneConvertsToTrue(): void
    {
        $config = FrontendConfiguration::fromArray([
            'enableFePasskeys'           => '1',
            'recoveryCodesEnabled'       => '1',
            'enrollmentBannerEnabled'    => '1',
            'postLoginEnrollmentEnabled' => '1',
        ]);

        self::assertTrue($config->isEnableFePasskeys());
        self::assertTrue($config->isRecoveryCodesEnabled());
        self::assertTrue($config->isEnrollmentBannerEnabled());
        self::assertTrue($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function integerStringConvertsToInt(): void
    {
        $config = FrontendConfiguration::fromArray([
            'maxPasskeysPerUser' => '25',
        ]);

        self::assertSame(25, $config->getMaxPasskeysPerUser());
    }

    #[Test]
    public function nativeBooleanTrueIsAccepted(): void
    {
        $config = FrontendConfiguration::fromArray([
            'enableFePasskeys' => true,
        ]);

        self::assertTrue($config->isEnableFePasskeys());
    }

    #[Test]
    public function nativeBooleanFalseIsAccepted(): void
    {
        $config = FrontendConfiguration::fromArray([
            'enableFePasskeys' => false,
        ]);

        self::assertFalse($config->isEnableFePasskeys());
    }

    #[Test]
    public function nativeIntegerIsAccepted(): void
    {
        $config = FrontendConfiguration::fromArray([
            'maxPasskeysPerUser' => 20,
        ]);

        self::assertSame(20, $config->getMaxPasskeysPerUser());
    }

    #[Test]
    public function constructorWithExplicitValuesOverridesDefaults(): void
    {
        $config = new FrontendConfiguration(
            enableFePasskeys: false,
            maxPasskeysPerUser: 3,
            recoveryCodesEnabled: false,
            enrollmentBannerEnabled: false,
            postLoginEnrollmentEnabled: false,
        );

        self::assertFalse($config->isEnableFePasskeys());
        self::assertSame(3, $config->getMaxPasskeysPerUser());
        self::assertFalse($config->isRecoveryCodesEnabled());
        self::assertFalse($config->isEnrollmentBannerEnabled());
        self::assertFalse($config->isPostLoginEnrollmentEnabled());
    }

    #[Test]
    public function fromExtensionConfigurationMapsApiSettings(): void
    {
        $extConfApi = $this->createStub(ExtensionConfiguration::class);
        $extConfApi->method('get')->willReturn([
            'enableFePasskeys'   => '0',
            'maxPasskeysPerUser' => '3',
        ]);
        GeneralUtility::addInstance(ExtensionConfiguration::class, $extConfApi);

        $config = FrontendConfiguration::fromExtensionConfiguration();

        self::assertFalse($config->isEnableFePasskeys());
        self::assertSame(3, $config->getMaxPasskeysPerUser());
    }

    #[Test]
    public function fromExtensionConfigurationFallsBackToDefaultsForNonArraySettings(): void
    {
        $extConfApi = $this->createStub(ExtensionConfiguration::class);
        $extConfApi->method('get')->willReturn('not-an-array');
        GeneralUtility::addInstance(ExtensionConfiguration::class, $extConfApi);

        $config = FrontendConfiguration::fromExtensionConfiguration();

        self::assertTrue($config->isEnableFePasskeys());
        self::assertSame(10, $config->getMaxPasskeysPerUser());
    }

    #[Test]
    public function fromExtensionConfigurationFallsBackToDefaultsWhenApiThrows(): void
    {
        $extConfApi = $this->createStub(ExtensionConfiguration::class);
        $extConfApi->method('get')->willThrowException(new RuntimeException('not configured'));
        GeneralUtility::addInstance(ExtensionConfiguration::class, $extConfApi);

        $config = FrontendConfiguration::fromExtensionConfiguration();

        self::assertTrue($config->isEnableFePasskeys());
        self::assertSame(10, $config->getMaxPasskeysPerUser());
    }
}
