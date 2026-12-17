import { supabase } from './supabase';

export type ReturnSeverity = 'minor' | 'major' | 'unusable';
export type ReturnRecordStatus = 'in_progress' | 'completed';
export type ReturnBadge = 'awaiting' | 'no_issues' | 'issues';

export interface QuoteReturn {
  quote_request_id: string;
  status: ReturnRecordStatus;
  charges_taxable: boolean;
  completed_at: string | null;
  completed_by: string | null;
  updated_at: string;
}

export interface QuoteReturnItem {
  equipment_id: number;
  equipment_name: string;
  quantity_out: number;
  quantity_ok: number;
  quantity_damaged: number;
  quantity_missing: number;
  issue_description: string | null;
  severity: ReturnSeverity | null;
  charge_amount: number;
}

export interface ReturnChargeSummary {
  charges: number;
  damaged: number;
  missing: number;
  taxable: boolean;
  hasUnsavedChanges: boolean;
}

export const showsReturnCheckIn = (status: string) => status === 'returned' || status === 'completed';

export interface QuoteReturnData {
  record: QuoteReturn | null;
  items: QuoteReturnItem[];
}

export const getReturnBadge = (record: QuoteReturn | null, items: QuoteReturnItem[]): ReturnBadge => {
  const hasIssues = items.some(i => i.quantity_damaged > 0 || i.quantity_missing > 0);
  if (hasIssues) return 'issues';
  if (record?.status === 'completed') return 'no_issues';
  return 'awaiting';
};

export const returnBadgeLabels: Record<ReturnBadge, string> = {
  awaiting: 'Awaiting Return',
  no_issues: 'Returned - No Issues',
  issues: 'Returned - Issues Found',
};

export const returnBadgeStyles: Record<ReturnBadge, string> = {
  awaiting: 'bg-slate-100 text-slate-700 border-slate-200',
  no_issues: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  issues: 'bg-amber-50 text-amber-800 border-amber-200',
};

// Merges duplicate equipment lines so each item has a single return row.
export interface ReturnSourceItem {
  id: number;
  name: string;
  quantity: number;
}

export const buildReturnItemsFromQuote = (quoteItems: ReturnSourceItem[], saved: QuoteReturnItem[]): QuoteReturnItem[] => {
  const merged = new Map<number, { name: string; quantity: number }>();
  for (const item of quoteItems) {
    const existing = merged.get(item.id);
    merged.set(item.id, {
      name: item.name,
      quantity: (existing?.quantity || 0) + (item.quantity || 0),
    });
  }

  return Array.from(merged.entries()).map(([equipmentId, { name, quantity }]) => {
    const prior = saved.find(s => s.equipment_id === equipmentId);
    return {
      equipment_id: equipmentId,
      equipment_name: name,
      quantity_out: quantity,
      quantity_ok: prior?.quantity_ok ?? 0,
      quantity_damaged: prior?.quantity_damaged ?? 0,
      quantity_missing: prior?.quantity_missing ?? 0,
      issue_description: prior?.issue_description ?? null,
      severity: prior?.severity ?? null,
      charge_amount: Number(prior?.charge_amount ?? 0),
    };
  });
};

export const fetchQuoteReturn = async (quoteRequestId: string): Promise<QuoteReturnData> => {
  const [{ data: record, error: recordError }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from('quote_returns').select('*').eq('quote_request_id', quoteRequestId).maybeSingle(),
    supabase.from('quote_return_items').select('*').eq('quote_request_id', quoteRequestId),
  ]);

  if (recordError || itemsError) {
    console.error('Error fetching return check-in:', recordError || itemsError);
    throw new Error('Failed to load return check-in');
  }

  return {
    record: (record as QuoteReturn) || null,
    items: ((items as QuoteReturnItem[]) || []).map(i => ({ ...i, charge_amount: Number(i.charge_amount) })),
  };
};

export const saveQuoteReturn = async (
  quoteRequestId: string,
  userId: string,
  items: QuoteReturnItem[],
  options: { status: ReturnRecordStatus; chargesTaxable: boolean },
  auditAction: 'return_saved' | 'return_completed' | 'return_reopened'
): Promise<void> => {
  const now = new Date().toISOString();
  const isCompleted = options.status === 'completed';

  const { error: recordError } = await supabase.from('quote_returns').upsert({
    quote_request_id: quoteRequestId,
    status: options.status,
    charges_taxable: options.chargesTaxable,
    completed_at: isCompleted ? now : null,
    completed_by: isCompleted ? userId : null,
    updated_by: userId,
    updated_at: now,
  });

  if (recordError) {
    console.error('Error saving return check-in:', recordError);
    throw new Error('Failed to save return check-in');
  }

  const rows = items.map(item => {
    const hasIssue = item.quantity_damaged > 0 || item.quantity_missing > 0;
    return {
      quote_request_id: quoteRequestId,
      equipment_id: item.equipment_id,
      equipment_name: item.equipment_name,
      quantity_out: item.quantity_out,
      quantity_ok: item.quantity_ok,
      quantity_damaged: item.quantity_damaged,
      quantity_missing: item.quantity_missing,
      issue_description: hasIssue ? item.issue_description?.trim() || null : null,
      severity: hasIssue ? item.severity : null,
      charge_amount: hasIssue ? item.charge_amount : 0,
      updated_by: userId,
      updated_at: now,
    };
  });

  if (rows.length > 0) {
    const { error: itemsError } = await supabase
      .from('quote_return_items')
      .upsert(rows, { onConflict: 'quote_request_id,equipment_id' });

    if (itemsError) {
      console.error('Error saving return items:', itemsError);
      throw new Error('Failed to save return items');
    }
  }

  const currentIds = items.map(i => i.equipment_id);
  let staleQuery = supabase.from('quote_return_items').delete().eq('quote_request_id', quoteRequestId);
  if (currentIds.length > 0) {
    staleQuery = staleQuery.not('equipment_id', 'in', `(${currentIds.join(',')})`);
  }
  const { error: staleError } = await staleQuery;
  if (staleError) {
    console.error('Error removing outdated return items:', staleError);
  }

  const totals = items.reduce(
    (acc, i) => ({
      damaged: acc.damaged + i.quantity_damaged,
      missing: acc.missing + i.quantity_missing,
      charges: acc.charges + (i.quantity_damaged > 0 || i.quantity_missing > 0 ? i.charge_amount : 0),
    }),
    { damaged: 0, missing: 0, charges: 0 }
  );

  const { error: auditError } = await supabase.from('quote_request_audit_log').insert({
    quote_request_id: quoteRequestId,
    action_type: auditAction,
    performed_by: userId,
    performed_at: now,
    details: { ...totals, charges_taxable: options.chargesTaxable },
  });

  if (auditError) {
    console.error('Error creating audit log entry:', auditError);
  }
};

export const fetchReturnBadges = async (): Promise<Record<string, ReturnBadge>> => {
  const [{ data: records, error: recordsError }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from('quote_returns').select('quote_request_id, status'),
    supabase.from('quote_return_items').select('quote_request_id, quantity_damaged, quantity_missing'),
  ]);

  if (recordsError || itemsError) {
    console.error('Error fetching return summaries:', recordsError || itemsError);
    throw new Error('Failed to load return summaries');
  }

  const badges: Record<string, ReturnBadge> = {};
  for (const r of records || []) {
    badges[r.quote_request_id] = r.status === 'completed' ? 'no_issues' : 'awaiting';
  }
  for (const i of items || []) {
    if (i.quantity_damaged > 0 || i.quantity_missing > 0) badges[i.quote_request_id] = 'issues';
  }
  return badges;
};
