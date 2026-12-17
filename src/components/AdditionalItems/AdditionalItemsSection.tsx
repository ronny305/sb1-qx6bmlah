import React, { useEffect, useState } from 'react';
import { PackagePlus, Plus, Minus, Trash2, CreditCard as Edit3, X, Save } from 'lucide-react';
import { AdditionalItem, getAdditionalItemTotal, getItemDays, withItemDays } from '../../lib/quoteRequests';
import ItemDaysControl from '../ItemDaysControl';

interface AdditionalItemsSectionProps {
  items: AdditionalItem[];
  rentalDays: number;
  disabled: boolean;
  onChange: (items: AdditionalItem[]) => void;
}

interface FormValues {
  name: string;
  description: string;
  quantity: string;
  pricePerUnit: string;
  unitsPerItem: string;
}

const emptyForm: FormValues = { name: '', description: '', quantity: '1', pricePerUnit: '', unitsPerItem: '1' };

const AdditionalItemsSection: React.FC<AdditionalItemsSectionProps> = ({ items, rentalDays, disabled, onChange }) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!formOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFormOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [formOpen]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: AdditionalItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      description: item.description,
      quantity: String(item.quantity),
      pricePerUnit: String(item.pricePerUnit),
      unitsPerItem: String(item.unitsPerItem),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const quantity = parseInt(form.quantity, 10);
    const pricePerUnit = parseFloat(form.pricePerUnit);
    const unitsPerItem = parseInt(form.unitsPerItem, 10);

    if (!name) return setFormError('Please enter an item name.');
    if (isNaN(quantity) || quantity < 1) return setFormError('Quantity must be at least 1.');
    if (isNaN(pricePerUnit) || pricePerUnit < 0) return setFormError('Please enter a valid rate per unit per day.');
    if (isNaN(unitsPerItem) || unitsPerItem < 1) return setFormError('Units per item must be at least 1.');

    const values = { name, description: form.description.trim(), quantity, pricePerUnit: Math.round(pricePerUnit * 100) / 100, unitsPerItem };

    if (editingId !== null) {
      onChange(items.map(i => (i.id === editingId ? { ...i, ...values } : i)));
    } else {
      const nextId = Math.min(0, ...items.map(i => i.id)) - 1;
      onChange([...items, { id: nextId, ...values }]);
    }
    setFormOpen(false);
  };

  const changeQuantity = (id: number, quantity: number) => {
    if (quantity < 1) return;
    onChange(items.map(i => (i.id === id ? { ...i, quantity } : i)));
  };

  const removeItem = (item: AdditionalItem) => {
    if (window.confirm(`Are you sure you want to remove "${item.name}" from this quote?`)) {
      onChange(items.filter(i => i.id !== item.id));
    }
  };

  const inputClass =
    'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent transition-shadow';

  return (
    <div className="space-y-4">
      <div className="bg-gray-100 rounded-lg p-4 border-l-4 border-amber-500 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-gray-900 flex items-center">
          <PackagePlus className="mr-3 text-amber-600" size={20} />
          Additional Items
          <span className="ml-2 bg-gray-200 text-gray-700 text-sm font-medium px-2 py-1 rounded-full">
            {items.length} item{items.length !== 1 ? 's' : ''}
          </span>
        </h3>
        {!disabled && (
          <button
            onClick={openAdd}
            className="inline-flex items-center px-3 py-1.5 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 transition-colors"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Additional Item
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="ml-4 text-sm text-gray-500 border border-dashed border-gray-300 rounded-lg p-4 text-center">
          No additional items. Use "Add Additional Item" for one-off items that are not in inventory.
        </p>
      ) : (
        items.map(item => (
          <div key={item.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow ml-4">
            <h3 className="font-semibold text-gray-900 mb-1">{item.name}</h3>
            {item.description && <p className="text-sm text-gray-600 mb-2">{item.description}</p>}

            <div className="flex flex-wrap items-center gap-4 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-700 font-medium">Qty:</span>
                <div className="flex items-center gap-1 bg-gray-50 rounded-lg p-1">
                  <button
                    onClick={() => changeQuantity(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1 || disabled}
                    className="w-6 h-6 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors text-xs"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={e => {
                      const qty = parseInt(e.target.value, 10);
                      if (!isNaN(qty)) changeQuantity(item.id, qty);
                    }}
                    disabled={disabled}
                    className="w-16 px-2 py-1 text-center text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                  />
                  <button
                    onClick={() => changeQuantity(item.id, item.quantity + 1)}
                    disabled={disabled}
                    className="w-6 h-6 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors text-xs"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                onClick={() => openEdit(item)}
                disabled={disabled}
                className="inline-flex items-center px-3 py-1 text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors text-sm disabled:opacity-50"
              >
                <Edit3 className="w-4 h-4 mr-1" />
                Edit
              </button>
              <button
                onClick={() => removeItem(item)}
                disabled={disabled}
                className="inline-flex items-center px-3 py-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors text-sm disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Remove
              </button>
            </div>

            <div className="bg-gray-50 rounded-md p-3 mt-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Rate/Unit/Day:</span>
                  <div className="font-semibold text-gray-900">${item.pricePerUnit.toFixed(2)}</div>
                </div>
                <div>
                  <span className="text-gray-600">Total Units:</span>
                  <div className="font-semibold text-gray-900">{item.quantity * (item.unitsPerItem || 1)}</div>
                </div>
                <ItemDaysControl
                  days={getItemDays(item.days, rentalDays)}
                  rentalDays={rentalDays}
                  disabled={disabled}
                  onChange={days => onChange(items.map(i => (i.id === item.id ? withItemDays(i, days, rentalDays) : i)))}
                />
                <div>
                  <span className="text-gray-600">Subtotal:</span>
                  <div className="font-bold text-red-600">${getAdditionalItemTotal(item, rentalDays).toFixed(2)}</div>
                </div>
              </div>
            </div>
          </div>
        ))
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50" onClick={() => setFormOpen(false)}>
          <form
            onSubmit={handleSubmit}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-xl shadow-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                {editingId !== null ? 'Edit Additional Item' : 'Add Additional Item'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-gray-500 hover:text-gray-800 rounded-md hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Item Name *</label>
              <input autoFocus className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Custom backdrop stand" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea rows={3} className={inputClass} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Optional details shown to the customer" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                <input type="number" min="1" className={inputClass} value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Rate/Unit/Day *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <input type="number" min="0" step="0.01" className={`${inputClass} pl-7`} value={form.pricePerUnit} onChange={e => setForm({ ...form, pricePerUnit: e.target.value })} placeholder="0.00" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Units per Item *</label>
                <input type="number" min="1" className={inputClass} value={form.unitsPerItem} onChange={e => setForm({ ...form, unitsPerItem: e.target.value })} />
              </div>
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button type="submit" className="inline-flex items-center px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-md hover:bg-amber-700 transition-colors">
                <Save className="w-4 h-4 mr-2" />
                {editingId !== null ? 'Update Item' : 'Add Item'}
              </button>
            </div>
            <p className="text-xs text-gray-500">Click "Save Changes" at the top of the equipment list to save this to the quote.</p>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdditionalItemsSection;
