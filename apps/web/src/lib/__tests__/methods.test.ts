/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { expect, it } from 'vitest';
import { METHODS, METHOD_KINDS } from '../methods';

it('lists every method once, with named scholars apart from the classical schools', () => {
    expect(METHOD_KINDS.flatMap(({ methods }) => methods).sort()).toEqual([...METHODS].sort());
    const kindOf = (id: string) => METHOD_KINDS.find(({ methods }) => methods.some((method) => method === id))?.title;
    expect(['bradford', 'amja', 'hanafi'].map(kindOf)).toEqual(['Scholars', 'Organizations', 'Classical schools']);
    // A school's scholar is not the school
    expect(kindOf('tahir_anwar')).toBe('Scholars');
});
