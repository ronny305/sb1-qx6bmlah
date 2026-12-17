import React from 'react';
import { Receipt, Info } from 'lucide-react';
import { ReturnChargeSummary } from '../../lib/returns';

const FL_SALES_TAX_RATE = 0.07;

const formatMoney = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

interface QuoteSummarySectionProps {
  equipmentTotal: number;
  additionalItemsTotal: number;
  discount: number;
  isTaxExempt: boolean;
  rentalDays: number;
  hasCustomDays: boolean;
  totalItems: number;
  lossAndDamage: ReturnChargeSummary | null;
  hasUnsavedChanges: boolean;
}

const Row: React.FC<{ label: React.ReactNode; value: string; className?: string }> = ({ label, value, className = 'text-gray-700' }) => (
  <div className={`flex items-start justify-between gap-4 py-2 text-sm ${className}`}>
    <div>{label}</div>
    <div className="font-medium tabular-nums whitespace-nowrap">{value}</div>
  </div>
);

const QuoteSummarySection: React.FC<QuoteSummarySectionProps> = ({
  equipmentTotal,
  additionalItemsTotal,
  discount,
  isTaxExempt,
  rentalDays,
  hasCustomDays,
  totalItems,
  lossAndDamage,
  hasUnsavedChanges,
}) => {
  const rentalTotal = equipmentTotal + additionalItemsTotal;
  const appliedDiscount = Math.min(discount, rentalTotal);
  const rentalAfterDiscount = rentalTotal - appliedDiscount;
  const rentalTax = isTaxExempt ? 0 : rentalAfterDiscount * FL_SALES_TAX_RATE;

  const ldCharges = lossAndDamage?.charges ?? 0;
  const ldTaxable = !!lossAndDamage?.taxable && !isTaxExempt;
  const ldTax = ldTaxable ? ldCharges * FL_SALES_TAX_RATE : 0;
  const showLd = ldCharges > 0;

  const grandTotal = rentalAfterDiscount + rentalTax + ldCharges + ldTax;
  const ldCounts = lossAndDamage
    ? [
        lossAndDamage.damaged > 0 ? `${lossAndDamage.damaged} damaged` : null,
        lossAndDamage.missing > 0 ? `${lossAndDamage.missing} missing` : null,
      ].filter(Boolean).join(', ')
    : '';

  return (
    <div className="mt-8 bg-white rounded-lg shadow-sm border overflow-hidden">
      <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 className="text-xl font-bold text-gray-900 flex items-center">
          <Receipt className="mr-3 text-red-600" size={24} />
          Quote Summary
        </h2>
        <div className="text-sm text-gray-500">
          {totalItems} item{totalItems !== 1 ? 's' : ''} for {hasCustomDays ? `various days (up to ${rentalDays})` : `${rentalDays} day${rentalDays !== 1 ? 's' : ''}`}
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-xl ml-auto divide-y divide-gray-100">
          <div className="pb-2">
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider pb-1">Rental</div>
            {equipmentTotal > 0 && <Row label="Equipment" value={formatMoney(equipmentTotal)} />}
            {additionalItemsTotal > 0 && <Row label="Additional Items" value={formatMoney(additionalItemsTotal)} />}
            {appliedDiscount > 0 && (
              <Row label="Discount (rental only)" value={`-${formatMoney(appliedDiscount)}`} className="text-red-600" />
            )}
            <Row label="Rental Subtotal" value={formatMoney(rentalAfterDiscount)} className="text-gray-900 font-semibold" />
            {isTaxExempt ? (
              <Row label="FL Sales Tax (7%)" value="Tax Exempt" className="text-emerald-700" />
            ) : (
              <Row label="FL Sales Tax (7%)" value={formatMoney(rentalTax)} />
            )}
          </div>

          {showLd && (
            <div className="py-2">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider pt-2 pb-1">Loss &amp; Damage</div>
              <Row
                label={
                  <>
                    Loss &amp; Damage Charges
                    {ldCounts && <span className="block text-xs text-gray-500">{ldCounts}</span>}
                  </>
                }
                value={formatMoney(ldCharges)}
                className="text-amber-800"
              />
              {isTaxExempt ? (
                <Row label="FL Sales Tax (7%)" value="Tax Exempt" className="text-emerald-700" />
              ) : ldTaxable ? (
                <Row label="FL Sales Tax (7%)" value={formatMoney(ldTax)} />
              ) : (
                <Row label="FL Sales Tax (7%)" value="Not taxed" className="text-gray-500" />
              )}
            </div>
          )}

          <div className="pt-4 flex items-center justify-between">
            <div className="text-base font-bold text-gray-900">Grand Total</div>
            <div className="text-2xl font-bold text-red-600 tabular-nums">{formatMoney(grandTotal)}</div>
          </div>
        </div>

        {(hasUnsavedChanges || lossAndDamage?.hasUnsavedChanges) && (
          <p className="mt-4 text-xs text-amber-700 flex items-center justify-end">
            <Info className="w-3.5 h-3.5 mr-1" />
            Includes unsaved changes. The PDF and emails use saved values only.
          </p>
        )}
      </div>
    </div>
  );
};

export default QuoteSummarySection;
