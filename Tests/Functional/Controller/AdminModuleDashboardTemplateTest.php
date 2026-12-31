<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Functional\Controller;

use DOMDocument;
use DOMElement;
use DOMXPath;
use Netresearch\NrPasskeysFe\Tests\AbstractPasskeyFunctionalTestCase;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\Test;
use TYPO3\CMS\Core\Core\SystemEnvironmentBuilder;
use TYPO3\CMS\Core\Http\ServerRequest;
use TYPO3\CMS\Core\Localization\LanguageServiceFactory;
use TYPO3\CMS\Core\View\ViewFactoryData;
use TYPO3\CMS\Core\View\ViewFactoryInterface;

use function array_map;
use function explode;
use function implode;
use function libxml_clear_errors;
use function libxml_use_internal_errors;
use function trim;

/**
 * Renders the group table of the backend module with the real view helpers and
 * labels. The template needs no database.
 */
#[CoversNothing]
final class AdminModuleDashboardTemplateTest extends AbstractPasskeyFunctionalTestCase
{
    protected bool $initializeDatabase = false;

    #[Test]
    public function eachGroupShowsItsGraceDaysAndOnlyRequiredEnablesThem(): void
    {
        $xpath = $this->render([
            ['uid' => 1, 'title' => 'Members', 'enforcement' => 'required', 'gracePeriodDays' => 0],
            ['uid' => 2, 'title' => 'Premium', 'enforcement' => 'off', 'gracePeriodDays' => 30],
        ]);

        // A stored 0 is shown as it is; only the browser proposes days.
        $members = $this->input($xpath, 1);
        self::assertSame('0', $members->getAttribute('value'));
        self::assertSame('0', $members->getAttribute('data-original-value'));
        self::assertSame('14', $members->getAttribute('data-proposal'));
        self::assertSame(['0', '365', '1'], [$members->getAttribute('min'), $members->getAttribute('max'), $members->getAttribute('step')]);
        self::assertFalse($members->hasAttribute('disabled'));

        $premium = $this->input($xpath, 2);
        self::assertSame('30', $premium->getAttribute('value'));
        self::assertTrue($premium->hasAttribute('disabled'));
    }

    #[Test]
    public function theControlsOfAGroupBelongToItsFormAndTheReferencedLabelsExist(): void
    {
        $xpath = $this->render([['uid' => 1, 'title' => 'Members', 'enforcement' => 'required', 'gracePeriodDays' => 14]]);
        $input = $this->input($xpath, 1);

        self::assertSame(1, $xpath->query('//form[@id="passkey-fe-enforcement-1"][@data-group-uid="1"]//button[@type="submit"]')?->length);
        self::assertSame(1, $xpath->query('//select[@name="enforcement"][@form="passkey-fe-enforcement-1"]')?->length);
        self::assertSame('Grace period (days) Members', $this->referencedText($xpath, $input, 'aria-labelledby'));
        self::assertStringContainsString('0 to 365 days, and 0 means no grace period', $this->referencedText($xpath, $input, 'aria-describedby'));
    }

    /**
     * @param list<array{uid: int, title: string, enforcement: string, gracePeriodDays: int}> $groups
     */
    private function render(array $groups): DOMXPath
    {
        $GLOBALS['LANG'] = $this->get(LanguageServiceFactory::class)->create('en');
        $request         = (new ServerRequest('https://example.com/typo3/module/nr/passkeys/fe'))
            ->withAttribute('applicationType', SystemEnvironmentBuilder::REQUESTTYPE_BE);

        $view = $this->get(ViewFactoryInterface::class)->create(new ViewFactoryData(
            templateRootPaths: ['EXT:nr_passkeys_fe/Resources/Private/Templates/'],
            // The layout "Module" belongs to the backend; this one renders the section alone.
            layoutRootPaths: ['EXT:nr_passkeys_fe/Tests/Functional/Controller/Fixtures/Layouts/'],
            request: $request,
        ));
        $view->assignMultiple([
            'groups'            => array_map(static fn (array $group): array => $group + ['totalUsers' => 0, 'usersWithPasskeys' => 0, 'adoptionPercentage' => 0.0], $groups),
            'enforcementLevels' => ['off' => 'Off', 'encourage' => 'Encourage', 'required' => 'Required', 'enforced' => 'Enforced'],
            'graceDaysMin'      => 0,
            'graceDaysMax'      => 365,
            'graceDaysProposal' => 14,
            'users'             => [],
        ]);

        $document = new DOMDocument();
        libxml_use_internal_errors(true);
        $document->loadHTML('<?xml encoding="utf-8"?>' . $view->render('AdminModule/Dashboard'));
        libxml_clear_errors();

        return new DOMXPath($document);
    }

    private function input(DOMXPath $xpath, int $groupUid): DOMElement
    {
        $input = $xpath->query('//input[@name="gracePeriodDays"][@form="passkey-fe-enforcement-' . $groupUid . '"]')?->item(0);
        self::assertInstanceOf(DOMElement::class, $input);

        return $input;
    }

    private function referencedText(DOMXPath $xpath, DOMElement $element, string $attribute): string
    {
        $texts = [];
        foreach (explode(' ', $element->getAttribute($attribute)) as $id) {
            $referenced = $xpath->query('//*[@id="' . $id . '"]');
            self::assertSame(1, $referenced?->length, $id);
            $texts[] = trim((string) $referenced->item(0)?->textContent);
        }

        return trim(implode(' ', $texts));
    }
}
