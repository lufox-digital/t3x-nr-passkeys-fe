<?php

/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

declare(strict_types=1);

namespace Netresearch\NrPasskeysFe\Controller;

use Netresearch\NrPasskeysFe\Service\FrontendAdoptionStatsService;
use Netresearch\NrPasskeysFe\Service\FrontendGroupEnforcementService;
use Netresearch\NrPasskeysFe\Service\FrontendUserLookupService;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use TYPO3\CMS\Backend\Routing\UriBuilder;
use TYPO3\CMS\Backend\Template\ModuleTemplate;
use TYPO3\CMS\Backend\Template\ModuleTemplateFactory;
use TYPO3\CMS\Core\Localization\LanguageService;
use TYPO3\CMS\Core\Page\PageRenderer;

use function is_array;
use function is_string;
use function round;
use function trim;

/**
 * Backend module controller for the FE passkey management admin module.
 *
 * Provides the dashboard and help views under Web > FE Passkey Management.
 */
final readonly class AdminModuleController
{
    /** @var array<string, string> */
    private const ENFORCEMENT_LEVELS = [
        'off'       => 'Off',
        'encourage' => 'Encourage',
        'required'  => 'Required',
        'enforced'  => 'Enforced',
    ];

    public function __construct(
        private ModuleTemplateFactory $moduleTemplateFactory,
        private FrontendAdoptionStatsService $adoptionStatsService,
        private PageRenderer $pageRenderer,
        private UriBuilder $uriBuilder,
        private FrontendUserLookupService $userLookup,
    ) {}

    /**
     * Render the FE passkey adoption dashboard.
     */
    public function dashboardAction(ServerRequestInterface $request): ResponseInterface
    {
        $moduleTemplate = $this->moduleTemplateFactory->create($request);
        $moduleTemplate->setTitle($this->translate('module.title', 'FE Passkey Management'));
        $this->buildDocHeaderMenu($moduleTemplate, 'dashboard');
        $this->addBackendStyles();

        $stats = $this->adoptionStatsService->getStats();

        $body  = $request->getParsedBody();
        $input = is_array($body) ? $body : [];
        $term  = is_string($input['search'] ?? null) ? trim(mb_substr($input['search'], 0, 255)) : '';
        $pid   = $this->positiveInteger($input['storagePid'] ?? null, 0);
        $page  = $this->positiveInteger($input['userPage'] ?? null, 1);
        $level = is_string($input['level'] ?? null) && isset(self::ENFORCEMENT_LEVELS[$input['level']]) ? $input['level'] : '';

        $matchingGroups = [];
        $groupData      = [];
        foreach ($stats->perGroupStats as $groupUid => $group) {
            if ($group['enforcement'] === $level) {
                $matchingGroups[] = (int) $groupUid;
            }

            $groupData[] = [
                'uid'                => (int) $groupUid,
                'title'              => $group['groupName'],
                'enforcement'        => $group['enforcement'],
                'gracePeriodDays'    => $group['gracePeriodDays'],
                'totalUsers'         => $group['userCount'],
                'usersWithPasskeys'  => $group['withPasskeys'],
                'adoptionPercentage' => $group['userCount'] > 0
                    ? round(($group['withPasskeys'] / $group['userCount']) * 100, 1)
                    : 0.0,
            ];
        }

        $result = $this->userLookup->searchUsers($term, $pid, $level === '' ? null : $matchingGroups, $page);
        $moduleTemplate->assignMultiple([
            'dashboardUrl'       => (string) $this->uriBuilder->buildUriFromRoute('nr_passkeys_fe'),
            'search'             => $term,
            'storagePid'         => $pid > 0 ? $pid : '',
            'level'              => $level,
            'users'              => $result['users'],
            'userPage'           => $page,
            'previousPage'       => $page - 1,
            'nextPage'           => $result['hasNext'] ? $page + 1 : 0,
            'totalUsers'         => $stats->totalUsers,
            'usersWithPasskeys'  => $stats->usersWithPasskeys,
            'adoptionPercentage' => $stats->adoptionPercentage,
            'groups'             => $groupData,
            'enforcementLevels'  => $this->getEnforcementLevelOptions(),
            'graceDaysMin'       => FrontendGroupEnforcementService::GRACE_DAYS_MIN,
            'graceDaysMax'       => FrontendGroupEnforcementService::GRACE_DAYS_MAX,
            'graceDaysProposal'  => FrontendGroupEnforcementService::GRACE_DAYS_DEFAULT,
        ]);

        $this->pageRenderer->loadJavaScriptModule(
            '@netresearch/nr-passkeys-fe/PasskeyFeAdmin.js',
        );
        $this->pageRenderer->addInlineLanguageLabelFile(
            'EXT:nr_passkeys_fe/Resources/Private/Language/locallang.xlf',
            'js.',
        );

        return $moduleTemplate->renderResponse('AdminModule/Dashboard');
    }

    private function positiveInteger(mixed $value, int $default): int
    {
        return is_string($value) && preg_match('/^[1-9]\d{0,8}$/D', $value) === 1 ? (int) $value : $default;
    }

    /**
     * Render the help/documentation view.
     */
    public function helpAction(ServerRequestInterface $request): ResponseInterface
    {
        $moduleTemplate = $this->moduleTemplateFactory->create($request);
        $moduleTemplate->setTitle(
            $this->translate('module.title', 'FE Passkey Management')
            . ' – '
            . $this->translate('module.help', 'Help'),
        );
        $this->buildDocHeaderMenu($moduleTemplate, 'help');
        $this->addBackendStyles();

        $moduleTemplate->assignMultiple([
            'dashboardUrl' => (string) $this->uriBuilder->buildUriFromRoute('nr_passkeys_fe'),
        ]);

        return $moduleTemplate->renderResponse('AdminModule/Help');
    }

    /**
     * Load the module stylesheet: the adoption bar and the help FAQ, drawn
     * from TYPO3's --typo3-* tokens so they follow the backend colour scheme.
     */
    private function addBackendStyles(): void
    {
        $this->pageRenderer->addCssFile('EXT:nr_passkeys_fe/Resources/Public/Css/backend.css');
    }

    /**
     * Set up the docheader tab menu for Dashboard/Help navigation.
     */
    private function buildDocHeaderMenu(ModuleTemplate $moduleTemplate, string $activeTab): void
    {
        $menuRegistry = $moduleTemplate->getDocHeaderComponent()->getMenuRegistry();
        $menu         = $menuRegistry->makeMenu();
        $menu->setIdentifier('NrPasskeysFeMenu');

        $dashboardItem = $menu->makeMenuItem()
            ->setTitle($this->translate('module.dashboard', 'Dashboard'))
            ->setHref((string) $this->uriBuilder->buildUriFromRoute('nr_passkeys_fe'));
        if ($activeTab === 'dashboard') {
            $dashboardItem->setActive(true);
        }

        $menu->addMenuItem($dashboardItem);

        $helpItem = $menu->makeMenuItem()
            ->setTitle($this->translate('module.help', 'Help'))
            ->setHref((string) $this->uriBuilder->buildUriFromRoute('nr_passkeys_fe.help'));
        if ($activeTab === 'help') {
            $helpItem->setActive(true);
        }

        $menu->addMenuItem($helpItem);

        $menuRegistry->addMenu($menu);
    }

    /**
     * Build an associative array of enforcement-level values to display labels.
     *
     * @return array<string, string>
     */
    private function getEnforcementLevelOptions(): array
    {
        $options = [];
        foreach (self::ENFORCEMENT_LEVELS as $value => $fallback) {
            $options[$value] = $this->translate('enforcement.level.' . $value, $fallback);
        }

        return $options;
    }

    /**
     * Translate a key from the extension's locallang file with a fallback.
     */
    private function translate(string $key, string $fallback): string
    {
        $lang = $GLOBALS['LANG'] ?? null;
        if ($lang instanceof LanguageService) {
            $translated = $lang->sL('LLL:EXT:nr_passkeys_fe/Resources/Private/Language/locallang.xlf:' . $key);
            if ($translated !== '') {
                return $translated;
            }
        }

        return $fallback;
    }
}
