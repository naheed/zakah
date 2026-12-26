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

const TOKEN = /\s*(\d+\.?\d*|\.\d+|[-+*/()])/y;

function tokenize(text: string): string[] {
    const source = text.trim();
    const tokens: string[] = [];
    TOKEN.lastIndex = 0;
    while (TOKEN.lastIndex < source.length) {
        const match = TOKEN.exec(source);
        if (!match) throw new SyntaxError('Not a sum');
        tokens.push(match[1]);
    }
    return tokens;
}

/**
 * Works out a sum of numbers with + - * / and brackets. It knows no names or
 * functions, so typed text can't run code. Throws if the text is not a sum.
 */
export function evaluateArithmetic(text: string): number {
    const tokens = tokenize(text);
    let position = 0;

    const sum = (): number => {
        let total = product();
        while (tokens[position] === '+' || tokens[position] === '-') {
            total = tokens[position++] === '+' ? total + product() : total - product();
        }
        return total;
    };
    const product = (): number => {
        let total = factor();
        while (tokens[position] === '*' || tokens[position] === '/') {
            total = tokens[position++] === '*' ? total * factor() : total / factor();
        }
        return total;
    };
    const factor = (): number => {
        const token = tokens[position++];
        if (token === '-') return -factor();
        if (token === '+') return factor();
        if (token === '(') {
            const total = sum();
            if (tokens[position++] !== ')') throw new SyntaxError('Missing bracket');
            return total;
        }
        const number = Number(token);
        if (token === undefined || Number.isNaN(number)) throw new SyntaxError('Expected a number');
        return number;
    };

    const total = sum();
    if (position < tokens.length) throw new SyntaxError('Unexpected text after the sum');
    return total;
}
