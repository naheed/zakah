/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { supabase } from '@/integrations/supabase/runtimeClient';
import { LINKED_DEBT_CATEGORY } from '@/lib/accountImportMapper';
import type { AssetAccount, AssetLineItem } from '@/types/assets';

/** The line items in an account's latest statement. */
export async function latestLineItems(account: Pick<AssetAccount, 'id' | 'type'>): Promise<AssetLineItem[]> {
    const { data: snapshot } = await supabase
        .from('asset_snapshots')
        .select('id')
        .eq('account_id', account.id)
        .order('statement_date', { ascending: false })
        .limit(1)
        .maybeSingle();
    if (!snapshot) return [];

    const { data, error } = await supabase.from('asset_line_items').select('*').eq('snapshot_id', snapshot.id).limit(50);
    if (error) throw error;
    const items = (data ?? []) as AssetLineItem[];
    if (account.type !== 'OTHER') return items;

    // Linked credit cards and loans used to be saved as OTHER, which counts as cash
    const { data: linked, error: linkedError } = await supabase
        .from('plaid_accounts')
        .select('type')
        .eq('asset_account_id', account.id)
        .limit(1)
        .maybeSingle();
    if (linkedError) throw linkedError;
    const debt = LINKED_DEBT_CATEGORY[linked?.type ?? ''];
    return debt ? items.map(item => ({ ...item, inferred_category: debt, zakat_category: debt })) : items;
}
