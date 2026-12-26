import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { MethodologyExplorer } from './MethodologyExplorer';

// Methodology B defaults to Hanafi, so each case checks the preset next to it.
const openPractice = async (mode: string) => {
    render(<MethodologyExplorer initialMode={mode} />);
    fireEvent.click(screen.getByText('Practice (Case Study)'));
    await screen.findAllByText("Ahmed's $180,000 Investments");
};

describe('MethodologyExplorer case study', () => {
    it.each([
        ['bradford', 'Total Zakat: $3,225', 'Only 30% is assessed (proxy for underlying assets).'],
        ['qaradawi', 'Total Zakat: $11,225', 'Only 30% is assessed (proxy for underlying assets).'],
        ['amja', 'Total Zakat: $9,800', 'Only dividends received are assessed, not the value of the shares.'],
    ])('explains how %s treats stocks', async (mode, total, explanation) => {
        await openPractice(mode);
        expect(screen.getByText(total)).toBeInTheDocument();
        expect(screen.getByText('Total Zakat: $16,475')).toBeInTheDocument();
        expect(screen.getByText(explanation)).toBeInTheDocument();
        expect(screen.getAllByText('Full market value is assessed.')).toHaveLength(1); // Hanafi only
    });

    it("explains Bradford's retirement figure", async () => {
        await openPractice('bradford');
        expect(screen.getByText('$18,000')).toBeInTheDocument();
        expect(screen.getByText(/401\(k\) is exempt because Ahmed is under 59½\. Roth contributions are assessed at 30%/)).toBeInTheDocument();
        expect(screen.getByText('Exempt Under 59.5')).toBeInTheDocument();
    });
});
