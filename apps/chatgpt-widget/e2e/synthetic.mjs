// AGPL-3.0-or-later
// All data is synthetic. These tests never call a live server or load a report.
export function initialize(protocolVersion, theme) {
    return {
        protocolVersion,
        hostInfo: { name: 'ZakatFlow test host', version: '1.0.0' },
        hostCapabilities: { openLinks: {}, message: { text: {} } },
        hostContext: { theme, displayMode: 'inline', availableDisplayModes: ['inline'] },
    };
}

// Published at https://claude.com/docs/connectors/building/mcp-apps/design-guidelines
export const claudeStyles = {
    light: { '--color-background-primary': '#FFFFFF', '--color-background-secondary': '#F5F4ED',
        '--color-text-primary': '#141413', '--color-text-secondary': '#3D3D3A', '--color-border-primary': 'rgb(31 30 29 / 40%)' },
    dark: { '--color-background-primary': '#30302E', '--color-background-secondary': '#262624',
        '--color-text-primary': '#FAF9F5', '--color-text-secondary': '#C2C0B6', '--color-border-primary': 'rgb(222 220 209 / 40%)' },
};

export const estimate = {
    methodologyId: 'bradford', methodology: 'Sheikh Joe Bradford',
    totalAssets: 37000, totalLiabilities: 3000, netZakatableWealth: 34000,
    nisab: 800, isAboveNisab: true, zakatDue: 850,
    reportLink: 'https://zakatflow.org/?data=1#data=synthetic',
};

export const comparison = {
    type: 'comparison',
    comparisons: [
        { methodologyId: 'hanafi', methodologyName: 'Hanafi', netZakatableWealth: 5000,
            nisab: 800, isAboveNisab: true, zakatDue: 125,
            keyRules: { nisabStandard: 'silver', passiveInvestmentRate: 1, liabilityMethod: 'full_deduction' } },
        { methodologyId: 'shafii', methodologyName: 'Shafi’i', netZakatableWealth: 5000,
            nisab: 10000, isAboveNisab: false, zakatDue: 0,
            keyRules: { nisabStandard: 'gold', passiveInvestmentRate: 1, liabilityMethod: 'no_deduction' } },
    ],
};

export const tied = {
    type: 'comparison',
    comparisons: ['Hanafi', 'Shafi’i', 'Maliki', 'Hanbali'].map((methodologyName, i) => ({
        ...comparison.comparisons[i % 2], methodologyName, methodologyId: ['hanafi','shafii','maliki','hanbali'][i],
        isAboveNisab: true, zakatDue: 2500, netZakatableWealth: 100000,
    })),
};

export const session = {
    type: 'session_progress', sessionId: 'synthetic', methodology: 'Bradford',
    assets: [{ type: 'cash', amount: 20000 }, { type: 'silver', amount: 10000 },
        { type: 'cash', amount: -5000 }],
    runningZakat: 625,
};

export const expired = { isError: true, content: [{ type: 'text', text: 'Session not found or expired.' }] };

export function result(structuredContent) {
    return { content: [], structuredContent };
}
