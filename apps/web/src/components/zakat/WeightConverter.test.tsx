/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { WeightConverter } from './WeightConverter';

function Gold({ price, saved = 0 }: { price: number; saved?: number }) {
    const [value, setValue] = useState(saved);
    return (
        <>
            <WeightConverter label="Gold" pricePerOunce={price} value={value} onChange={setValue} />
            <output>{value}</output>
            <button onClick={() => setValue(500)}>Import</button>
        </>
    );
}

const typeOunce = () => fireEvent.change(screen.getByLabelText('Gold'), { target: { value: '31.1034768' } });
const value = () => Number(screen.getByRole('status').textContent);

describe('WeightConverter', () => {
    it('gives a typed weight the new price when prices load', () => {
        const { rerender } = render(<Gold price={2000} />);
        typeOunce();
        expect(value()).toBeCloseTo(2000);
        rerender(<Gold price={3000} />);
        expect(value()).toBeCloseTo(3000);
    });

    it('keeps a value that was not typed as a weight', () => {
        const { rerender } = render(<Gold price={2000} saved={1000} />);
        rerender(<Gold price={3000} saved={1000} />);
        expect(value()).toBe(1000);
        typeOunce();
        fireEvent.click(screen.getByText('Import'));
        rerender(<Gold price={4000} />);
        expect(value()).toBe(500);
    });
});
