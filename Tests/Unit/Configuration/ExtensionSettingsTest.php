<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Unit\Configuration;

use FilesystemIterator;
use Netresearch\NrPasskeysFe\Configuration\FrontendConfiguration;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ReflectionMethod;
use ReflectionParameter;
use SplFileInfo;

use function array_combine;
use function array_diff;
use function array_keys;
use function array_map;
use function array_values;
use function file_get_contents;
use function preg_match;
use function preg_match_all;
use function ucfirst;

/**
 * Ties the settings together in the four places that name them:
 * FrontendConfiguration, its callers in Classes/, ext_conf_template.txt and
 * the manual.
 */
#[CoversClass(FrontendConfiguration::class)]
final class ExtensionSettingsTest extends TestCase
{
    private const ROOT = __DIR__ . '/../../../';

    /**
     * Settings of nr_passkeys_be that the manual describes because they apply
     * to the frontend too.
     */
    private const BACKEND_SETTINGS = [
        'allowedAlgorithms',
        'challengeTtlSeconds',
        'lockoutDurationSeconds',
        'lockoutThreshold',
        'rateLimitMaxAttempts',
        'rateLimitWindowSeconds',
    ];

    /**
     * Arguments of the constructor that have no effect. They are neither in
     * the template nor in the manual, and nothing in Classes/ reads them.
     */
    private const DEPRECATED_SETTINGS = [
        'defaultEnforcementLevel',
        'recoveryCodeCount',
        'magicLinkEnabled',
    ];

    /**
     * @return iterable<string, array{string}>
     */
    public static function settings(): iterable
    {
        foreach (self::settingNames() as $name) {
            yield $name => [$name];
        }
    }

    #[Test]
    #[DataProvider('settings')]
    public function aSettingIsTakenFromTheExtensionConfiguration(string $name): void
    {
        self::assertNotEquals(new FrontendConfiguration(), FrontendConfiguration::fromArray([$name => '0']));
    }

    #[Test]
    #[DataProvider('settings')]
    public function aSettingHasAReaderInTheExtension(string $name): void
    {
        self::assertSame(1, preg_match('/->(?:is|get)' . ucfirst($name) . '\(\)/', $this->callersInClasses()), 'Nothing in Classes/ reads ' . $name);
    }

    #[Test]
    public function theTemplateListsEverySetting(): void
    {
        self::assertEqualsCanonicalizing(self::settingNames(), array_keys($this->template()));
    }

    #[Test]
    public function theTemplateHasTheDefaultsOfTheCode(): void
    {
        self::assertEquals(new FrontendConfiguration(), FrontendConfiguration::fromArray($this->template()));
    }

    #[Test]
    public function theManualDescribesTheSettingsThatAreRead(): void
    {
        preg_match_all('/^\.\. {2}confval:: (\w+)$/m', $this->read('Documentation/Configuration/ExtensionSettings.rst'), $matches);

        self::assertEqualsCanonicalizing([...self::settingNames(), ...self::BACKEND_SETTINGS], $matches[1]);
    }

    /**
     * @return list<string>
     */
    private static function settingNames(): array
    {
        $names = array_map(
            static fn (ReflectionParameter $parameter): string => $parameter->getName(),
            (new ReflectionMethod(FrontendConfiguration::class, '__construct'))->getParameters(),
        );

        return array_values(array_diff($names, self::DEPRECATED_SETTINGS));
    }

    /**
     * @return array<string, string>
     */
    private function template(): array
    {
        preg_match_all('/^(\w+) *= *(.*)$/m', $this->read('ext_conf_template.txt'), $matches);

        return array_combine($matches[1], $matches[2]);
    }

    private function callersInClasses(): string
    {
        $code  = '';
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(self::ROOT . 'Classes', FilesystemIterator::SKIP_DOTS));
        /** @var SplFileInfo $file */
        foreach ($files as $file) {
            if ($file->getExtension() === 'php' && $file->getFilename() !== 'FrontendConfiguration.php') {
                $code .= file_get_contents($file->getPathname());
            }
        }

        return $code;
    }

    private function read(string $path): string
    {
        $content = file_get_contents(self::ROOT . $path);
        self::assertIsString($content);

        return $content;
    }
}
