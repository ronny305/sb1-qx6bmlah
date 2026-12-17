import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, CheckCircle2, AlertTriangle, Save, RotateCcw, PackageCheck, Info } from 'lucide-react';
import {
  QuoteReturn,
  QuoteReturnItem,
  ReturnBadge,
  ReturnChargeSummary,
  ReturnSourceItem,
  ReturnSeverity,
  buildReturnItemsFromQuote,
  fetchQuoteReturn,
  getReturnBadge,
  returnBadgeLabels,
  returnBadgeStyles,
  saveQuoteReturn,
} from '../../lib/returns';

const FL_SALES_TAX_RATE = 0.07;

const severityOptions: { value: ReturnSeverity; label: string; active: string }[] = [
  { value: 'minor', label: 'Minor', active: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'major', label: 'Major', active: 'bg-orange-100 text-orange-800 border-orange-300' },
  { value: 'unusable', label: 'Unusable', active: 'bg-red-100 text-red-800 border-red-300' },
];

const formatMoney = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

interface ReturnCheckInSectionProps {
  quoteRequestId: string;
  quoteItems: ReturnSourceItem[];
  userId: string | undefined;
  readOnly: boolean;
  onBadgeChange: (badge: ReturnBadge) => void;
  onActivityLogged: () => void;
  onChargesChange: (summary: ReturnChargeSummary) => void;
}

const ReturnCheckInSection: React.FC<ReturnCheckInSectionProps> = ({
  quoteRequestId,
  quoteItems,
  userId,
  readOnly,
  onBadgeChange,
  onActivityLogged,
  onChargesChange,
}) => {
  const [record, setRecord] = useState<QuoteReturn | null>(null);
  const [items, setItems] = useState<QuoteReturnItem[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [chargesTaxable, setChargesTaxable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await fetchQuoteReturn(quoteRequestId);
      const built = buildReturnItemsFromQuote(quoteItems, data.items);
      const taxable = data.record?.charges_taxable ?? true;
      setRecord(data.record);
      setItems(built);
      setChargesTaxable(taxable);
      setSavedSnapshot(JSON.stringify({ built, taxable }));
      onBadgeChange(getReturnBadge(data.record, data.items));
    } catch (err) {
      console.error(err);
      setLoadError('The return check-in could not be loaded. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteRequestId, JSON.stringify(quoteItems)]);

  const isCompleted = record?.status === 'completed';
  const locked = readOnly || isCompleted || saving;
  const hasUnsavedChanges = JSON.stringify({ built: items, taxable: chargesTaxable }) !== savedSnapshot;

  const summary = useMemo(() => {
    return items.reduce(
      (acc, i) => {
        const hasIssue = i.quantity_damaged > 0 || i.quantity_missing > 0;
        return {
          out: acc.out + i.quantity_out,
          checkedIn: acc.checkedIn + i.quantity_ok + i.quantity_damaged + i.quantity_missing,
          ok: acc.ok + i.quantity_ok,
          damaged: acc.damaged + i.quantity_damaged,
          missing: acc.missing + i.quantity_missing,
          charges: acc.charges + (hasIssue ? i.charge_amount || 0 : 0),
        };
      },
      { out: 0, checkedIn: 0, ok: 0, damaged: 0, missing: 0, charges: 0 }
    );
  }, [items]);

  const overCountedItems = items.filter(i => i.quantity_ok + i.quantity_damaged + i.quantity_missing > i.quantity_out);
  const allAccountedFor = items.every(i => i.quantity_ok + i.quantity_damaged + i.quantity_missing === i.quantity_out);
  const taxAmount = chargesTaxable ? summary.charges * FL_SALES_TAX_RATE : 0;

  useEffect(() => {
    if (loading || loadError) return;
    onChargesChange({
      charges: summary.charges,
      damaged: summary.damaged,
      missing: summary.missing,
      taxable: chargesTaxable,
      hasUnsavedChanges,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, loadError, summary.charges, summary.damaged, summary.missing, chargesTaxable, hasUnsavedChanges]);

  const updateItem = (equipmentId: number, changes: Partial<QuoteReturnItem>) => {
    setItems(prev => prev.map(i => (i.equipment_id === equipmentId ? { ...i, ...changes } : i)));
  };

  const updateQuantity = (equipmentId: number, field: 'quantity_ok' | 'quantity_damaged' | 'quantity_missing', raw: string) => {
    const parsed = parseInt(raw, 10);
    updateItem(equipmentId, { [field]: Number.isFinite(parsed) && parsed > 0 ? parsed : 0 });
  };

  const markAllReturnedOk = () => {
    setItems(prev =>
      prev.map(i => ({
        ...i,
        quantity_ok: i.quantity_out,
        quantity_damaged: 0,
        quantity_missing: 0,
        issue_description: null,
        severity: null,
        charge_amount: 0,
      }))
    );
  };

  const persist = async (
    status: 'in_progress' | 'completed',
    action: 'return_saved' | 'return_completed' | 'return_reopened',
    successText: string
  ) => {
    if (!userId) {
      setMessage({ type: 'error', text: 'You need to be signed in as an admin to save the check-in.' });
      return;
    }
    if (overCountedItems.length > 0) {
      setMessage({ type: 'error', text: 'Some items have more pieces checked in than went out. Please fix the highlighted rows.' });
      return;
    }
    try {
      setSaving(true);
      setMessage(null);
      await saveQuoteReturn(quoteRequestId, userId, items, { status, chargesTaxable }, action);
      await load();
      onActivityLogged();
      setMessage({ type: 'success', text: successText });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'The check-in could not be saved. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = () => {
    if (!allAccountedFor) {
      setMessage({ type: 'error', text: 'Every piece must be marked as OK, damaged or missing before completing the check-in.' });
      return;
    }
    const missingCharges = items.some(
      i => (i.quantity_damaged > 0 || i.quantity_missing > 0) && !(i.charge_amount > 0)
    );
    if (missingCharges && !window.confirm('Some damaged or missing items have no charge entered. Complete the check-in anyway?')) {
      return;
    }
    persist('completed', 'return_completed', 'Check-in marked complete.');
  };

  const handleReopen = () => {
    if (!window.confirm('Reopen this check-in for editing?')) return;
    persist('in_progress', 'return_reopened', 'Check-in reopened.');
  };

  const badge = getReturnBadge(record, items);

  return (
    <div className="mt-8 bg-white rounded-lg shadow-sm border overflow-hidden">
      <div className="p-6 border-b border-gray-100">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <ClipboardCheck className="mr-3 text-red-600" size={24} />
              Return Check-In
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Record what came back, what is damaged and what is missing. Notes and severity stay internal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full border ${returnBadgeStyles[badge]}`}>
              {returnBadgeLabels[badge]}
            </span>
            {!locked && items.length > 0 && (
              <button
                onClick={markAllReturnedOk}
                className="inline-flex items-center px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors"
              >
                <PackageCheck className="w-4 h-4 mr-2" />
                Mark all returned OK
              </button>
            )}
          </div>
        </div>

        {isCompleted && record?.completed_at && (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
            <div className="flex items-center text-emerald-800 text-sm font-medium">
              <CheckCircle2 className="w-5 h-5 mr-2" />
              Check-In Complete on {new Date(record.completed_at).toLocaleString()}
            </div>
            {!readOnly && (
              <button
                onClick={handleReopen}
                disabled={saving}
                className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reopen
              </button>
            )}
          </div>
        )}

        {message && (
          <div
            className={`mt-4 p-3 rounded-lg text-sm flex items-center ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 mr-2" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
            {message.text}
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-10 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
        </div>
      ) : loadError ? (
        <div className="p-6 text-sm text-red-700 flex items-center">
          <AlertTriangle className="w-4 h-4 mr-2" />
          {loadError}
        </div>
      ) : items.length === 0 ? (
        <div className="p-6 text-sm text-gray-500">This quote has no equipment to check in.</div>
      ) : (
        <>
          <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 text-xs font-medium text-gray-500 uppercase tracking-wider">
            <div className="col-span-5">Item</div>
            <div className="col-span-1 text-center">Out</div>
            <div className="col-span-2 text-center">Returned OK</div>
            <div className="col-span-2 text-center">Damaged</div>
            <div className="col-span-2 text-center">Missing</div>
          </div>

          <div className="divide-y divide-gray-100">
            {items.map(item => {
              const counted = item.quantity_ok + item.quantity_damaged + item.quantity_missing;
              const over = counted > item.quantity_out;
              const remaining = item.quantity_out - counted;
              const hasIssue = item.quantity_damaged > 0 || item.quantity_missing > 0;

              return (
                <div
                  key={item.equipment_id}
                  className={`px-6 py-4 transition-colors ${over ? 'bg-red-50' : hasIssue ? 'bg-amber-50/40' : ''}`}
                >
                  <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-center">
                    <div className="col-span-2 md:col-span-5">
                      <div className="font-medium text-gray-900">{item.equipment_name}</div>
                      <div className={`text-xs mt-1 ${over ? 'text-red-700 font-medium' : remaining === 0 ? 'text-emerald-700' : 'text-gray-500'}`}>
                        {over
                          ? `${counted - item.quantity_out} more than went out`
                          : remaining === 0
                          ? 'All pieces accounted for'
                          : `${remaining} not yet checked in`}
                      </div>
                    </div>
                    <div className="col-span-2 md:col-span-1 text-sm md:text-center text-gray-700">
                      <span className="md:hidden text-gray-500">Out: </span>
                      <span className="font-semibold">{item.quantity_out}</span>
                    </div>
                    {(['quantity_ok', 'quantity_damaged', 'quantity_missing'] as const).map(field => (
                      <label key={field} className="col-span-2 md:col-span-2 flex items-center md:justify-center gap-3">
                        <span className="md:hidden text-sm text-gray-500 w-28">
                          {field === 'quantity_ok' ? 'Returned OK' : field === 'quantity_damaged' ? 'Damaged' : 'Missing'}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={item.quantity_out}
                          value={item[field]}
                          disabled={locked}
                          onChange={e => updateQuantity(item.equipment_id, field, e.target.value)}
                          className={`w-20 px-3 py-2 text-center border rounded-md focus:ring-2 focus:ring-red-500 focus:border-transparent disabled:bg-gray-50 disabled:text-gray-500 ${
                            over ? 'border-red-300' : 'border-gray-300'
                          }`}
                        />
                      </label>
                    ))}
                  </div>

                  {hasIssue && (
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 p-4 bg-white border border-amber-200 rounded-lg">
                      <div className="md:col-span-6">
                        <label className="block text-xs font-medium text-gray-600 mb-1">What happened?</label>
                        <textarea
                          rows={2}
                          value={item.issue_description || ''}
                          disabled={locked}
                          onChange={e => updateItem(item.equipment_id, { issue_description: e.target.value })}
                          placeholder="e.g. Cracked lens hood, 1 unit not returned"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500 focus:border-transparent disabled:bg-gray-50"
                        />
                      </div>
                      <div className="md:col-span-3">
                        <span className="block text-xs font-medium text-gray-600 mb-1">How bad?</span>
                        <div className="flex flex-wrap gap-2">
                          {severityOptions.map(opt => (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={locked}
                              onClick={() => updateItem(item.equipment_id, { severity: item.severity === opt.value ? null : opt.value })}
                              className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors disabled:cursor-not-allowed ${
                                item.severity === opt.value ? opt.active : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="md:col-span-3">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Charge</label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={item.charge_amount || ''}
                            disabled={locked}
                            onChange={e => {
                              const parsed = parseFloat(e.target.value);
                              updateItem(item.equipment_id, { charge_amount: Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 0 });
                            }}
                            placeholder="0.00"
                            className="w-full pl-7 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500 focus:border-transparent disabled:bg-gray-50"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-6 bg-gray-50 border-t border-gray-100">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg border p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider">Checked In</div>
                <div className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.checkedIn}<span className="text-base font-medium text-gray-400"> / {summary.out}</span>
                </div>
              </div>
              <div className="bg-white rounded-lg border p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider">Damaged</div>
                <div className={`text-2xl font-bold mt-1 ${summary.damaged > 0 ? 'text-amber-700' : 'text-gray-900'}`}>{summary.damaged}</div>
              </div>
              <div className="bg-white rounded-lg border p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider">Missing</div>
                <div className={`text-2xl font-bold mt-1 ${summary.missing > 0 ? 'text-red-700' : 'text-gray-900'}`}>{summary.missing}</div>
              </div>
              <div className="bg-white rounded-lg border p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wider">Loss & Damage Charges</div>
                <div className="text-2xl font-bold text-gray-900 mt-1">{formatMoney(summary.charges)}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={chargesTaxable}
                    disabled={locked}
                    onChange={e => setChargesTaxable(e.target.checked)}
                    className="h-4 w-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                  />
                  Apply FL Sales Tax (7%) to these charges on the invoice
                </label>
                {summary.charges > 0 && (
                  <div className="text-sm text-gray-600">
                    FL Sales Tax (7%): {formatMoney(taxAmount)}
                    <span className="mx-2 text-gray-300">|</span>
                    <span className="font-semibold text-gray-900">Total to invoice: {formatMoney(summary.charges + taxAmount)}</span>
                  </div>
                )}
                <p className="text-xs text-gray-500 flex items-center">
                  <Info className="w-3.5 h-3.5 mr-1" />
                  Saved charges are added to the Quote Summary below and shown on the customer's PDF and emails.
                </p>
              </div>

              {!readOnly && !isCompleted && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => persist('in_progress', 'return_saved', 'Check-in progress saved.')}
                    disabled={saving || !hasUnsavedChanges}
                    className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? 'Saving...' : 'Save Progress'}
                  </button>
                  <button
                    onClick={handleComplete}
                    disabled={saving}
                    className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors disabled:bg-gray-400"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Mark Check-In Complete
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReturnCheckInSection;
