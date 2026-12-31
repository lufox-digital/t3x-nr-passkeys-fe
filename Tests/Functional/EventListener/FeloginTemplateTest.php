<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Tests\Functional\EventListener;

use DOMDocument;
use DOMElement;
use DOMXPath;
use Netresearch\NrPasskeysFe\Configuration\FrontendConfiguration;
use Netresearch\NrPasskeysFe\EventListener\InjectPasskeyLoginFields;
use Netresearch\NrPasskeysFe\Tests\AbstractPasskeyFunctionalTestCase;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\Test;
use TYPO3\CMS\Core\Core\SystemEnvironmentBuilder;
use TYPO3\CMS\Core\Http\ServerRequest;
use TYPO3\CMS\Core\Http\Uri;
use TYPO3\CMS\Core\Site\Entity\SiteLanguage;
use TYPO3\CMS\Core\TypoScript\AST\Node\RootNode;
use TYPO3\CMS\Core\TypoScript\FrontendTypoScript;
use TYPO3\CMS\Core\Utility\GeneralUtility;
use TYPO3\CMS\Core\View\ViewFactoryData;
use TYPO3\CMS\Core\View\ViewFactoryInterface;
use TYPO3\CMS\Extbase\Configuration\ConfigurationManagerInterface;
use TYPO3\CMS\Extbase\Mvc\ExtbaseRequestParameters;
use TYPO3\CMS\Extbase\Mvc\Request;
use TYPO3\CMS\Extbase\Mvc\Web\Routing\UriBuilder;
use TYPO3\CMS\FrontendLogin\Event\ModifyLoginFormViewEvent;

use function libxml_clear_errors;
use function libxml_use_internal_errors;

/**
 * Renders the felogin template override with the variables that the listener
 * assigns. The template needs no database.
 */
#[CoversClass(InjectPasskeyLoginFields::class)]
final class FeloginTemplateTest extends AbstractPasskeyFunctionalTestCase
{
    protected bool $initializeDatabase = false;

    protected function setUp(): void
    {
        $this->coreExtensionsToLoad[] = 'felogin';
        parent::setUp();
    }

    #[Test]
    public function thePasskeyTabIsActiveAndThePasswordFormWaitsBehindItsTab(): void
    {
        $xpath = $this->render(new FrontendConfiguration(enableFePasskeys: true));

        self::assertSame(2, $xpath->query('//*[@role="tablist"]/*[@role="tab"]')?->length);
        self::assertSame('?eID=nr_passkeys_fe', $this->element($xpath, '//*[@data-nr-passkeys-fe="login"]')->getAttribute('data-eid-url'));

        $passwordPanel = $this->passwordPanel($xpath);
        self::assertSame('tabpanel', $passwordPanel->getAttribute('role'));
        self::assertSame('display:none', $passwordPanel->getAttribute('style'));
        self::assertSame(1, $xpath->query('//*[@id="' . $passwordPanel->getAttribute('aria-labelledby') . '"][@role="tab"]')?->length);
    }

    #[Test]
    public function withFePasskeysDisabledThePasswordFormShowsAlone(): void
    {
        $xpath = $this->render(new FrontendConfiguration(enableFePasskeys: false));

        self::assertSame(0, $xpath->query('//*[@role="tablist" or @role="tab" or @role="tabpanel"]')?->length);
        self::assertSame(0, $xpath->query('//*[@data-nr-passkeys-fe]')?->length);
        self::assertSame(0, $xpath->query('//*[@data-action="passkey-login" or @data-action="show-recovery"]')?->length);

        $passwordPanel = $this->passwordPanel($xpath);
        self::assertFalse($passwordPanel->hasAttribute('style'));
        self::assertFalse($passwordPanel->hasAttribute('aria-labelledby'));
    }

    private function render(FrontendConfiguration $configuration): DOMXPath
    {
        // The address of the form needs pages from the database.
        GeneralUtility::addInstance(UriBuilder::class, $this->createStub(UriBuilder::class));

        $parameters = new ExtbaseRequestParameters();
        $parameters->setControllerExtensionName('Felogin');
        $parameters->setPluginName('Login');
        $parameters->setControllerName('Login');
        $parameters->setControllerActionName('login');
        $typoScript = new FrontendTypoScript(new RootNode(), [], [], []);
        $typoScript->setSetupArray([]);
        $typoScript->setConfigArray([]);
        $request = new Request((new ServerRequest('https://example.com/login', 'GET'))
            ->withAttribute('applicationType', SystemEnvironmentBuilder::REQUESTTYPE_FE)
            ->withAttribute('frontend.typoscript', $typoScript)
            ->withAttribute('language', new SiteLanguage(0, 'en_US.UTF-8', new Uri('https://example.com/'), []))
            ->withAttribute('extbase', $parameters));
        $this->get(ConfigurationManagerInterface::class)->setRequest($request);

        $view = $this->get(ViewFactoryInterface::class)->create(new ViewFactoryData(
            templateRootPaths: ['EXT:nr_passkeys_fe/Resources/Private/Templates/Felogin/'],
            partialRootPaths: ['EXT:felogin/Resources/Private/Partials/', 'EXT:nr_passkeys_fe/Resources/Private/Partials/'],
            request: $request,
        ));
        (new InjectPasskeyLoginFields($configuration))(new ModifyLoginFormViewEvent($view, $request));

        $document = new DOMDocument();
        libxml_use_internal_errors(true);
        $document->loadHTML('<?xml encoding="utf-8"?>' . $view->render('Login/Login'));
        libxml_clear_errors();

        return new DOMXPath($document);
    }

    private function passwordPanel(DOMXPath $xpath): DOMElement
    {
        return $this->element($xpath, '//input[@type="password"]/ancestor::div[contains(@class, "nr-passkeys-fe-tabpanel")]');
    }

    private function element(DOMXPath $xpath, string $expression): DOMElement
    {
        $nodes = $xpath->query($expression);
        self::assertSame(1, $nodes?->length, $expression);
        $element = $nodes->item(0);
        self::assertInstanceOf(DOMElement::class, $element);

        return $element;
    }
}
