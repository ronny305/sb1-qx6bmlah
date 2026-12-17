import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Building, Calendar, MapPin, FileText, Package, Phone, Mail, DollarSign, Save, Send, AlertCircle, CheckCircle, Plus, Minus, Trash2, CreditCard as Edit3, Search, Download, RotateCcw, History, Receipt } from 'lucide-react';
import { fetchQuoteRequestById, updateQuoteRequestStatus, updateQuoteRequest, resendQuoteEmail, generateQuotePdf, downloadFinalInvoice, sendFinalInvoice, restoreQuoteRequest, fetchAuditLogs, getAdditionalItemTotal, getItemDays, withItemDays, QuoteRequest, AuditLogEntry, AdditionalItem } from '../../lib/quoteRequests';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAllEquipment } from '../../lib/equipment';
import { Equipment } from '../../types';
import { formatDateWithoutTimezone } from '../../lib/dateUtils';
import ReturnCheckInSection from '../../components/ReturnCheckIn/ReturnCheckInSection';
import AdditionalItemsSection from '../../components/AdditionalItems/AdditionalItemsSection';
import ItemDaysControl from '../../components/ItemDaysControl';
import QuoteSummarySection from '../../components/QuoteSummary/QuoteSummarySection';
import { ReturnBadge, ReturnChargeSummary, returnBadgeLabels, returnBadgeStyles, showsReturnCheckIn } from '../../lib/returns';

const auditActionLabels: Record<string, string> = {
  return_saved: 'Return check-in saved',
  return_completed: 'Return check-in completed',
  return_reopened: 'Return check-in reopened',
  invoice_sent: 'Final invoice sent',
};

const downloadBase64Pdf = (pdf: string, filename: string) => {
  const binaryString = atob(pdf);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const url = window.URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

const QuoteRequestDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  // Main state
  const [request, setRequest] = useState<QuoteRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [showAuditLogs, setShowAuditLogs] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [returnBadge, setReturnBadge] = useState<ReturnBadge | null>(null);
  const [returnCharges, setReturnCharges] = useState<ReturnChargeSummary | null>(null);

  // Equipment and items state
  const [editableItems, setEditableItems] = useState<any[]>([]);
  const [editableAdditionalItems, setEditableAdditionalItems] = useState<AdditionalItem[]>([]);
  const [availableEquipment, setAvailableEquipment] = useState<Equipment[]>([]);
  
  // Form state
  const [discount, setDiscount] = useState<number>(0);
  const [searchNewItemTerm, setSearchNewItemTerm] = useState('');
  const [selectedNewItem, setSelectedNewItem] = useState<Equipment | null>(null);
  const [newItemQuantity, setNewItemQuantity] = useState<number>(1);
  const [isEditingDates, setIsEditingDates] = useState(false);
  const [editedStartDate, setEditedStartDate] = useState<string>('');
  const [editedEndDate, setEditedEndDate] = useState<string>('');
  
  // UI state
  const [showAddNewSection, setShowAddNewSection] = useState(false);
  
  // Loading states
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [isSavingItems, setIsSavingItems] = useState(false);
  const [isAddingNewItem, setIsAddingNewItem] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSavingDates, setIsSavingDates] = useState(false);
  
  // Messages
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [generatePdfError, setGeneratePdfError] = useState<string | null>(null);

  console.log('QuoteRequestDetailPage: Component rendered. ID from params:', id);

  useEffect(() => {
    console.log('QuoteRequestDetailPage: useEffect triggered. ID:', id);
    if (id) {
      loadQuoteRequest(id);
      loadAvailableEquipment();
      loadAuditLogs(id);
    } else {
      console.error('QuoteRequestDetailPage: No ID found in URL parameters.');
      setError('No quote request ID provided.');
      setLoading(false);
    }
  }, [id]);
  
  const loadQuoteRequest = async (requestId: string) => {
    try {
      setLoading(true);
      setError(null);
      console.log('loadQuoteRequest: Attempting to fetch request with ID:', requestId);
      const data = await fetchQuoteRequestById(requestId);
      console.log('loadQuoteRequest: Fetched data:', data);
      if (data) {
        setRequest(data);
        setDiscount(data.discount_amount || 0);
        setEditableItems(Array.isArray(data.items) ? [...data.items] : []);
        setEditableAdditionalItems(Array.isArray(data.additional_items) ? [...data.additional_items] : []);
        setEditedStartDate(data.start_date);
        setEditedEndDate(data.end_date);
      }
    } catch (err) {
      setError('Failed to load quote request details.');
      console.error('loadQuoteRequest: Error fetching quote request:', err);
    } finally {
      setLoading(false);
      console.log('loadQuoteRequest: Loading set to false.');
    }
  };

  const loadAvailableEquipment = async () => {
    try {
      const equipment = await fetchAllEquipment();
      setAvailableEquipment(equipment);
    } catch (err) {
      console.error('Error loading available equipment:', err);
    }
  };

  const loadAuditLogs = async (quoteId: string) => {
    try {
      const logs = await fetchAuditLogs(quoteId);
      setAuditLogs(logs);
    } catch (err) {
      console.error('Error loading audit logs:', err);
    }
  };

  const handleRestore = async () => {
    if (!id || !profile?.id) {
      alert('Cannot restore: missing ID or user not authenticated');
      return;
    }

    const confirmRestore = window.confirm('Are you sure you want to restore this quote request?');
    if (!confirmRestore) return;

    try {
      setRestoring(true);
      await restoreQuoteRequest(id, profile.id);
      await loadQuoteRequest(id);
      await loadAuditLogs(id);
      setSaveSuccess('Quote request restored successfully!');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Error restoring quote request:', err);
      setSaveError('Failed to restore quote request. Please try again.');
      setTimeout(() => setSaveError(null), 5000);
    } finally {
      setRestoring(false);
    }
  };

  // Always call useMemo hooks - never conditionally
  const filteredAvailableEquipment = useMemo(() => {
    if (!searchNewItemTerm || searchNewItemTerm.length < 2) return [];
    
    const existingItemIds = editableItems.map(item => item.equipment?.id).filter(Boolean);
    
    return availableEquipment
      .filter(equipment => 
        !existingItemIds.includes(equipment.id) &&
        (equipment.name.toLowerCase().includes(searchNewItemTerm.toLowerCase()) ||
         equipment.description.toLowerCase().includes(searchNewItemTerm.toLowerCase()) ||
         equipment.category.toLowerCase().includes(searchNewItemTerm.toLowerCase()))
      )
      .slice(0, 10);
  }, [searchNewItemTerm, availableEquipment, editableItems]);

  const hasUnsavedItemChanges = useMemo(() => {
    if (!request || !Array.isArray(request.items)) return false;
    return JSON.stringify(editableItems) !== JSON.stringify(request.items) ||
      JSON.stringify(editableAdditionalItems) !== JSON.stringify(request.additional_items || []);
  }, [editableItems, editableAdditionalItems, request?.items, request?.additional_items]);

  const isInvoiceStage = !!request && showsReturnCheckIn(request.status);

  // Always call this useMemo, even if pricedItems might be empty
  const groupedItems = useMemo(() => {
    // Calculate pricing for all items
    const rentalDays = request ? (() => {
      const startDate = new Date(request.start_date);
      const endDate = new Date(request.end_date);
      const timeDiff = endDate.getTime() - startDate.getTime();
      return Math.max(1, Math.floor(timeDiff / (1000 * 3600 * 24)) - 1);
    })() : 1;

    const pricedItems = editableItems.map(item => {
      if (!item?.equipment) return null;
      
      const pricePerUnit = item.equipment.pricePerUnit || 0;
      const unitsPerItem = item.equipment.unitsPerItem || 1;
      const totalUnits = item.quantity * unitsPerItem;
      const itemTotal = totalUnits * pricePerUnit * getItemDays(item.days, rentalDays);
      
      return {
        ...item,
        pricePerUnit,
        unitsPerItem,
        totalUnits,
        itemTotal,
        rentalDays
      };
    }).filter(Boolean);

    // Group by main category
    return pricedItems.reduce((acc, item) => {
      if (!item) return acc;
      
      const mainCategory = item.equipment.mainCategory;
      if (!acc[mainCategory]) {
        acc[mainCategory] = [];
      }
      acc[mainCategory].push(item);
      return acc;
    }, {} as Record<string, typeof pricedItems>);
  }, [editableItems, request]);

  const handleQuantityChangeById = (equipmentId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    
    setEditableItems(prev => 
      prev.map(item => 
        item.equipment.id === equipmentId 
          ? { ...item, quantity: newQuantity }
          : item
      )
    );
  };

  const handleDaysChangeById = (equipmentId: number, days: number) => {
    setEditableItems(prev =>
      prev.map(item => (item.equipment.id === equipmentId ? withItemDays(item, days, totals.rentalDays) : item))
    );
  };

  const handleRemoveItemById = (equipmentId: number) => {
    console.log('handleRemoveItemById: Attempting to remove item with ID:', equipmentId);
    setEditableItems(prev => prev.filter(item => item.equipment.id !== equipmentId));
    console.log('handleRemoveItemById: setEditableItems called.');
  };

  const handleSaveItemChanges = async () => {
    if (!request?.id) return;

    setIsSavingItems(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const updatedRequest = await updateQuoteRequest(request.id, { items: editableItems, additional_items: editableAdditionalItems });
      setRequest(updatedRequest);
      setEditableItems(Array.isArray(updatedRequest.items) ? [...updatedRequest.items] : []);
      setEditableAdditionalItems(Array.isArray(updatedRequest.additional_items) ? [...updatedRequest.additional_items] : []);
      setSaveSuccess('Items updated successfully!');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Error saving item changes:', err);
      setSaveError('Failed to save item changes. Please try again.');
      setTimeout(() => setSaveError(null), 5000);
    } finally {
      setIsSavingItems(false);
    }
  };

  const handleCancelItemChanges = () => {
    if (request && Array.isArray(request.items)) {
      setEditableItems([...request.items]);
      setEditableAdditionalItems([...(request.additional_items || [])]);
    }
  };

  const handleAddNewItem = () => {
    if (!selectedNewItem || newItemQuantity < 1) return;
    
    console.log('handleAddNewItem: Adding item:', selectedNewItem.name, 'quantity:', newItemQuantity);
    
    const existingItemIndex = editableItems.findIndex(item => item.equipment.id === selectedNewItem.id);
    
    if (existingItemIndex !== -1) {
      setEditableItems(prev => 
        prev.map((item, index) => 
          index === existingItemIndex 
            ? { ...item, quantity: item.quantity + newItemQuantity }
            : item
        )
      );
    } else {
      const newItem = {
        equipment: selectedNewItem,
        quantity: newItemQuantity
      };
      
      setEditableItems(prev => [...prev, newItem]);
    }
    
    setSelectedNewItem(null);
    setNewItemQuantity(1);
    setSearchNewItemTerm('');
    setShowAddNewSection(false);
  };
  
  const handleStatusUpdate = async (newStatus: QuoteRequest['status']) => {
    if (!request?.id) return;

    try {
      setUpdating(true);
      await updateQuoteRequestStatus(request.id, newStatus);
      setRequest(prev => prev ? { ...prev, status: newStatus } : null);
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update status. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveDiscount = async () => {
    if (!request?.id) return;

    setIsSavingDiscount(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const updatedRequest = await updateQuoteRequest(request.id, { discount_amount: discount });
      setRequest(updatedRequest);
      setSaveSuccess('Discount updated successfully!');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Error saving discount:', err);
      setSaveError('Failed to save discount. Please try again.');
      setTimeout(() => setSaveError(null), 5000);
    } finally {
      setIsSavingDiscount(false);
    }
  };

  const handleSendInvoice = async () => {
    if (!request?.id) return;
    const unsavedNote = hasUnsavedItemChanges || discount !== (request.discount_amount || 0)
      ? '\n\nYou have unsaved changes. The invoice will use the last saved values.'
      : '';
    const verb = request.invoice_sent_at ? 'Resend' : 'Send';
    if (!window.confirm(`${verb} the final invoice to ${request.customer_email}?\n\nThe One Stop team will be CC'd.${unsavedNote}`)) return;

    setIsResending(true);
    setResendSuccess(null);
    setResendError(null);

    try {
      const { invoiceNumber, sentAt } = await sendFinalInvoice(request.id);
      setRequest(prev => prev ? { ...prev, invoice_number: invoiceNumber, invoice_sent_at: sentAt } : null);
      setResendSuccess(`Invoice ${invoiceNumber} sent to ${request.customer_email}.`);
      setTimeout(() => setResendSuccess(null), 5000);
      loadAuditLogs(request.id);
    } catch (err) {
      console.error('Error sending invoice:', err);
      setResendError(`Failed to send invoice: ${err instanceof Error ? err.message : 'Unknown error'}.`);
      setTimeout(() => setResendError(null), 6000);
    } finally {
      setIsResending(false);
    }
  };

  const handleResendQuote = async () => {
    if (!request?.id) return;

    setIsResending(true);
    setResendSuccess(null);
    setResendError(null);

    try {
      await resendQuoteEmail(request.id);
      setResendSuccess('Quote email resent successfully!');
      setTimeout(() => setResendSuccess(null), 3000);
    } catch (err) {
      console.error('Error resending quote:', err);
      setResendError(`Failed to resend quote: ${err instanceof Error ? err.message : 'Unknown error'}.`);
      setTimeout(() => setResendError(null), 5000);
    } finally {
      setIsResending(false);
    }
  };

  const handleGeneratePdf = async () => {
    if (!request?.id) return;

    setIsGeneratingPdf(true);
    setGeneratePdfError(null);

    try {
      if (isInvoiceStage) {
        const { pdf, filename, invoiceNumber } = await downloadFinalInvoice(request.id);
        downloadBase64Pdf(pdf, filename);
        setRequest(prev => prev ? { ...prev, invoice_number: invoiceNumber } : null);
        setSaveSuccess('Invoice PDF downloaded.');
        setTimeout(() => setSaveSuccess(null), 3000);
        return;
      }

      const { pdf, filename } = await generateQuotePdf(request.id);
      downloadBase64Pdf(pdf, filename);

      setSaveSuccess('PDF generated and downloaded successfully!');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setGeneratePdfError(`Failed to generate PDF: ${err instanceof Error ? err.message : 'Unknown error'}.`);
      setTimeout(() => setGeneratePdfError(null), 5000);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    if (!isNaN(value) && value >= 0) {
      setDiscount(value);
    } else if (e.target.value === '') {
      setDiscount(0);
    }
  };

  const handleSaveDates = async () => {
    if (!request?.id) return;

    if (!editedStartDate || !editedEndDate) {
      setSaveError('Both start and end dates are required.');
      setTimeout(() => setSaveError(null), 5000);
      return;
    }

    const startDate = new Date(editedStartDate);
    const endDate = new Date(editedEndDate);

    if (endDate <= startDate) {
      setSaveError('End date must be after start date.');
      setTimeout(() => setSaveError(null), 5000);
      return;
    }

    setIsSavingDates(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const updatedRequest = await updateQuoteRequest(request.id, {
        start_date: editedStartDate,
        end_date: editedEndDate
      });
      setRequest(updatedRequest);
      setEditedStartDate(updatedRequest.start_date);
      setEditedEndDate(updatedRequest.end_date);
      setIsEditingDates(false);
      setSaveSuccess('Rental period updated successfully!');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Error saving rental period:', err);
      setSaveError('Failed to save rental period. Please try again.');
      setTimeout(() => setSaveError(null), 5000);
    } finally {
      setIsSavingDates(false);
    }
  };

  const handleCancelDatesEdit = () => {
    if (request) {
      setEditedStartDate(request.start_date);
      setEditedEndDate(request.end_date);
    }
    setIsEditingDates(false);
  };

  // Calculate totals
  const calculateTotals = () => {
    if (!request) return { grandTotal: 0, equipmentTotal: 0, additionalItemsTotal: 0, rentalDays: 1 };

    const startDate = new Date(request.start_date);
    const endDate = new Date(request.end_date);
    const timeDiff = endDate.getTime() - startDate.getTime();
    const rentalDays = Math.max(1, Math.floor(timeDiff / (1000 * 3600 * 24)) - 1);

    let equipmentTotal = 0;
    editableItems.forEach(item => {
      if (!item?.equipment) return;
      
      const pricePerUnit = item.equipment.pricePerUnit || 0;
      const unitsPerItem = item.equipment.unitsPerItem || 1;
      const totalUnits = item.quantity * unitsPerItem;
      equipmentTotal += totalUnits * pricePerUnit * getItemDays(item.days, rentalDays);
    });
    const additionalItemsTotal = editableAdditionalItems.reduce(
      (sum, item) => sum + getAdditionalItemTotal(item, rentalDays),
      0
    );

    return { grandTotal: equipmentTotal + additionalItemsTotal, equipmentTotal, additionalItemsTotal, rentalDays };
  };

  const totals = calculateTotals();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'returned': return 'bg-teal-100 text-teal-800';
      case 'completed': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryDisplayName = (mainCategory: string) => {
    switch (mainCategory) {
      case 'production':
        return 'Production Equipment';
      case 'home-ec-set':
        return 'Home Ec & Set Rentals';
      default:
        return mainCategory;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading quote request...</p>
        </div>
      </div>
    );
  }

  if (error || !request) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Quote Request Not Found</h2>
          <p className="text-gray-600 mb-8">{error || 'The quote request you\'re looking for doesn\'t exist.'}</p>
          <button
            onClick={() => navigate('/admin/quote-requests')}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium transition-colors duration-200"
          >
            Back to Quote Requests
          </button>
        </div>
      </div>
    );
  }

  const isDeleted = request?.is_deleted || false;

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        {isDeleted && (
          <div className="mb-6 bg-red-100 border-l-4 border-red-600 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <AlertCircle className="text-red-600 mr-3" size={24} />
                <div>
                  <h3 className="text-red-900 font-semibold">This quote has been deleted</h3>
                  <p className="text-red-800 text-sm mt-1">
                    Deleted on {request.deleted_at ? new Date(request.deleted_at).toLocaleString() : 'N/A'}
                    {request.deletion_reason && ` - Reason: ${request.deletion_reason}`}
                  </p>
                </div>
              </div>
              <button
                onClick={handleRestore}
                disabled={restoring}
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {restoring ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Restoring...
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Restore Quote
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Quote Request Details</h2>
              <p className="text-gray-600 text-sm">
                Submitted on {new Date(request.created_at || new Date()).toLocaleDateString()}
              </p>
            </div>

            <div className="flex items-center space-x-4">
              <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(request.status)}`}>
                {request.status.replace('_', ' ').charAt(0).toUpperCase() + request.status.slice(1)}
              </span>
              {request.invoice_number && (
                <span className="inline-flex px-3 py-1 text-sm font-semibold rounded-full border border-blue-200 bg-blue-50 text-blue-800">
                  {request.invoice_number}
                </span>
              )}
              {returnBadge && showsReturnCheckIn(request.status) && (
                <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full border ${returnBadgeStyles[returnBadge]}`}>
                  {returnBadgeLabels[returnBadge]}
                </span>
              )}

              {!isDeleted && (
                <select
                  value={request.status}
                  onChange={(e) => handleStatusUpdate(e.target.value as QuoteRequest['status'])}
                  disabled={updating}
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-red-500 focus:border-transparent"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="in_progress">In Progress</option>
                  <option value="returned">Returned</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Customer Information */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
              <User className="mr-3 text-red-600" size={24} />
              Customer Information
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <p className="text-gray-900">{request.customer_name}</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="flex items-center">
                  <Mail className="w-4 h-4 text-gray-400 mr-2" />
                  <a href={`mailto:${request.customer_email}`} className="text-blue-600 hover:text-blue-700">
                    {request.customer_email}
                  </a>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <div className="flex items-center">
                  <Phone className="w-4 h-4 text-gray-400 mr-2" />
                  <a href={`tel:${request.customer_phone || ''}`} className="text-blue-600 hover:text-blue-700">
                    {request.customer_phone || 'N/A'}
                  </a>
                </div>
              </div>
              
              {request.company && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                  <div className="flex items-center">
                    <Building className="w-4 h-4 text-gray-400 mr-2" />
                    <p className="text-gray-900">{request.company}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Project Information */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
              <FileText className="mr-3 text-red-600" size={24} />
              Project Information
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Job Name</label>
                <p className="text-gray-900">{request.job_name}</p>
              </div>
              
              {request.job_number && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Job Number</label>
                  <p className="text-gray-900">{request.job_number}</p>
                </div>
              )}
              
              {request.purchase_order_number && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Order Number</label>
                  <p className="text-gray-900">{request.purchase_order_number}</p>
                </div>
              )}
              
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">Rental Period</label>
                  {!isEditingDates && (
                    <button
                      onClick={() => setIsEditingDates(true)}
                      className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700"
                    >
                      <Edit3 className="w-3 h-3 mr-1" />
                      Edit
                    </button>
                  )}
                </div>

                {isEditingDates ? (
                  <div className="space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={editedStartDate}
                        onChange={(e) => setEditedStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        disabled={isSavingDates}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">End Date</label>
                      <input
                        type="date"
                        value={editedEndDate}
                        onChange={(e) => setEditedEndDate(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        disabled={isSavingDates}
                      />
                    </div>
                    <div className="flex items-center justify-end space-x-2 pt-2">
                      <button
                        onClick={handleCancelDatesEdit}
                        disabled={isSavingDates}
                        className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveDates}
                        disabled={isSavingDates}
                        className="inline-flex items-center px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400"
                      >
                        {isSavingDates ? (
                          <>
                            <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1"></div>
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="w-3 h-3 mr-1" />
                            Save
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center text-gray-900">
                    <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                    <span>
                      {formatDateWithoutTimezone(request.start_date)} - {formatDateWithoutTimezone(request.end_date)} ({totals.rentalDays} days)
                    </span>
                  </div>
                )}
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Shooting Locations</label>
                <div className="flex items-start text-gray-900">
                  <MapPin className="w-4 h-4 text-gray-400 mr-2 mt-1 flex-shrink-0" />
                  <p className="leading-relaxed">{request.shooting_locations}</p>
                </div>
              </div>
              
              {request.special_requests && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Special Requests</label>
                  <p className="text-gray-900 leading-relaxed">{request.special_requests}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Add New Equipment Section */}
        {!isDeleted && (
          <div className="mt-8 bg-white rounded-lg shadow-sm border p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 flex items-center">
                <Plus className="mr-3 text-green-600" size={24} />
                Add Equipment to Quote
              </h2>
              <button
                onClick={() => setShowAddNewSection(!showAddNewSection)}
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                {showAddNewSection ? 'Cancel' : 'Add Equipment'}
              </button>
            </div>
          
          {showAddNewSection && (
            <div className="space-y-6">
              {/* Search Equipment */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search Equipment
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                  <input
                    type="text"
                    value={searchNewItemTerm}
                    onChange={(e) => setSearchNewItemTerm(e.target.value)}
                    placeholder="Search by name, description, or category..."
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              {/* Search Results */}
              {filteredAvailableEquipment.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search Results ({filteredAvailableEquipment.length} found)
                  </label>
                  <div className="max-h-64 overflow-y-auto border border-gray-300 rounded-lg">
                    {filteredAvailableEquipment.map((equipment) => (
                      <button
                        key={equipment.id}
                        onClick={() => setSelectedNewItem(equipment)}
                        className={`w-full text-left p-4 border-b border-gray-200 hover:bg-gray-50 transition-colors ${
                          selectedNewItem?.id === equipment.id ? 'bg-green-50 border-green-200' : ''
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <img
                            src={equipment.image || '/api/placeholder/48/48'}
                            alt={equipment.name}
                            className="w-12 h-12 rounded-lg object-cover flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-gray-900 truncate">{equipment.name}</h4>
                            <p className="text-sm text-gray-600 truncate">{equipment.description}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="inline-block px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full capitalize">
                                {equipment.category}
                              </span>
                              {equipment.pricePerUnit && (
                                <span className="text-sm text-green-600 font-medium">
                                  ${equipment.pricePerUnit.toFixed(2)}/unit/day
                                </span>
                              )}
                            </div>
                          </div>
                          {selectedNewItem?.id === equipment.id && (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Selected Item and Quantity */}
              {selectedNewItem && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                  <h4 className="font-medium text-gray-900 mb-4">Selected Equipment</h4>
                  <div className="flex items-center gap-4 mb-4">
                    <img
                      src={selectedNewItem.image || '/api/placeholder/64/64'}
                      alt={selectedNewItem.name}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900">{selectedNewItem.name}</h5>
                      <p className="text-sm text-gray-600">{selectedNewItem.description}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <label className="text-sm font-medium text-gray-700">Quantity:</label>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setNewItemQuantity(Math.max(1, newItemQuantity - 1))}
                          disabled={newItemQuantity <= 1}
                          className="w-8 h-8 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={newItemQuantity}
                          onChange={(e) => {
                            const value = parseInt(e.target.value);
                            if (!isNaN(value) && value >= 1) {
                              setNewItemQuantity(value);
                            }
                          }}
                          className="w-20 px-2 py-1 text-center border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        />
                        <button
                          onClick={() => setNewItemQuantity(newItemQuantity + 1)}
                          className="w-8 h-8 bg-green-500 hover:bg-green-600 text-white rounded flex items-center justify-center transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <button
                      onClick={handleAddNewItem}
                      disabled={isAddingNewItem}
                      className="inline-flex items-center px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-400"
                    >
                      {isAddingNewItem ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Adding...
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4 mr-2" />
                          Add to Quote
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          </div>
        )}

        {/* Requested Equipment */}
        <div className="mt-8 bg-white rounded-lg shadow-sm border p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
            <Package className="mr-3 text-red-600" size={24} />
            Requested Equipment ({editableItems.length} items)
          </h2>
          
          {/* Item Changes Control Bar */}
          {hasUnsavedItemChanges && !isDeleted && (
            <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Edit3 className="w-5 h-5 text-yellow-600 mr-2" />
                  <span className="text-yellow-800 font-medium">You have unsaved changes to items</span>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={handleCancelItemChanges}
                    disabled={isSavingItems}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Cancel Changes
                  </button>
                  <button
                    onClick={handleSaveItemChanges}
                    disabled={isSavingItems}
                    className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400"
                  >
                    {isSavingItems ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
          
          {/* Equipment Items */}
          {editableItems.length > 0 ? (
            <div className="space-y-4">
              {Object.entries(groupedItems).map(([mainCategory, categoryItems]) => (
                <div key={mainCategory} className="space-y-4">
                  <div className="bg-gray-100 rounded-lg p-4 border-l-4 border-red-500">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center">
                      <Package className="mr-3 text-red-600" size={20} />
                      {getCategoryDisplayName(mainCategory)}
                      <span className="ml-2 bg-gray-200 text-gray-700 text-sm font-medium px-2 py-1 rounded-full">
                        {categoryItems.length} item{categoryItems.length !== 1 ? 's' : ''}
                      </span>
                    </h3>
                  </div>
                  
                  {categoryItems.map((item) => {
                    if (!item?.equipment) return null;
                    return (
                      <div key={item.equipment.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow ml-4">
                        <div className="flex items-start gap-4">
                          <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                            <img
                              src={item.equipment.image || '/api/placeholder/64/64'}
                              alt={item.equipment.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-900 mb-1">{item.equipment.name}</h3>
                            <p className="text-sm text-gray-600 mb-2">{item.equipment.description}</p>
                            
                            <div className="flex items-center gap-4 mb-3">
                              <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full capitalize">
                                {item.equipment.category}
                              </span>
                              
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-700 font-medium">Qty:</span>
                                <div className="flex items-center gap-1 bg-gray-50 rounded-lg p-1">
                                  <button
                                    onClick={() => handleQuantityChangeById(item.equipment.id, item.quantity - 1)}
                                    disabled={item.quantity <= 1 || isSavingItems || isDeleted}
                                    className="w-6 h-6 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors text-xs"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.quantity}
                                    onChange={(e) => {
                                      const newQty = parseInt(e.target.value);
                                      if (!isNaN(newQty) && newQty >= 1) {
                                        handleQuantityChangeById(item.equipment.id, newQty);
                                      }
                                    }}
                                    disabled={isSavingItems}
                                    className="w-16 px-2 py-1 text-center text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                                  />
                                  <button
                                    onClick={() => handleQuantityChangeById(item.equipment.id, item.quantity + 1)}
                                    disabled={isSavingItems}
                                    className="w-6 h-6 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors text-xs"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              
                              <button
                                onClick={() => {
                                  if (window.confirm(`Are you sure you want to remove "${item.equipment.name}" from this quote?`)) {
                                    handleRemoveItemById(item.equipment.id);
                                  }
                                }}
                                disabled={isSavingItems}
                                className="inline-flex items-center px-3 py-1 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors text-sm disabled:opacity-50"
                              >
                                <Trash2 className="w-4 h-4 mr-1" />
                                Remove
                              </button>
                            </div>
                            
                            {item.equipment.pricePerUnit && item.equipment.pricePerUnit > 0 && (
                              <div className="bg-gray-50 rounded-md p-3 mt-3">
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                  <div>
                                    <span className="text-gray-600">Rate/Unit/Day:</span>
                                    <div className="font-semibold text-gray-900">${item.equipment.pricePerUnit.toFixed(2)}</div>
                                  </div>
                                  <div>
                                    <span className="text-gray-600">Total Units:</span>
                                    <div className="font-semibold text-gray-900">{item.quantity * (item.equipment.unitsPerItem || 1)}</div>
                                  </div>
                                  <ItemDaysControl
                                    days={getItemDays(item.days, totals.rentalDays)}
                                    rentalDays={totals.rentalDays}
                                    disabled={isSavingItems || !!isDeleted}
                                    onChange={days => handleDaysChangeById(item.equipment.id, days)}
                                  />
                                  <div>
                                    <span className="text-gray-600">Subtotal:</span>
                                    <div className="font-bold text-red-600">
                                      ${((item.quantity * (item.equipment.unitsPerItem || 1)) * (item.equipment.pricePerUnit || 0) * getItemDays(item.days, totals.rentalDays)).toFixed(2)}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}

              <AdditionalItemsSection
                items={editableAdditionalItems}
                rentalDays={totals.rentalDays}
                disabled={isSavingItems || !!isDeleted}
                onChange={setEditableAdditionalItems}
              />
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No equipment items found in this request.</p>
          )}
        </div>

        {id && showsReturnCheckIn(request.status) && (
          <ReturnCheckInSection
            quoteRequestId={id}
            quoteItems={[
              ...(Array.isArray(request.items) ? request.items : [])
                .filter(item => item?.equipment)
                .map(item => ({ id: item.equipment.id, name: item.equipment.name, quantity: item.quantity })),
              ...(request.additional_items || []).map(item => ({ id: item.id, name: item.name, quantity: item.quantity })),
            ]}
            userId={profile?.id}
            readOnly={!!isDeleted}
            onBadgeChange={setReturnBadge}
            onActivityLogged={() => loadAuditLogs(id)}
            onChargesChange={setReturnCharges}
          />
        )}

        {editableItems.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow-sm border p-6">
        {/* Discount Section */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Discount Amount (USD)
          </label>
          <div className="flex items-center space-x-3">
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
              <input
                type="number"
                value={discount}
                onChange={handleDiscountChange}
                min="0"
                max={totals.grandTotal}
                step="0.01"
                className="w-full pl-8 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="0.00"
                disabled={isSavingDiscount || isResending}
              />
            </div>
            <button
              onClick={handleSaveDiscount}
              disabled={isSavingDiscount || isResending}
              className="inline-flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-400"
            >
              {isSavingDiscount ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Save Discount
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 pt-4 border-t border-gray-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={isInvoiceStage ? handleSendInvoice : handleResendQuote}
              disabled={isResending || isSavingDiscount || isGeneratingPdf || isDeleted}
              className="w-full inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400"
            >
              {isResending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  {isInvoiceStage ? 'Sending Invoice...' : 'Resending...'}
                </>
              ) : isInvoiceStage ? (
                <>
                  <Receipt className="w-5 h-5 mr-2" />
                  {request.invoice_sent_at ? 'Resend Final Invoice' : 'Send Final Invoice'}
                </>
              ) : (
                <>
                  <Send className="w-5 h-5 mr-2" />
                  Resend Quote to Customer
                </>
              )}
            </button>
            <button
              onClick={handleGeneratePdf}
              disabled={isGeneratingPdf || isResending || isSavingDiscount || isDeleted}
              className="w-full inline-flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:bg-gray-400"
            >
              {isGeneratingPdf ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  {isInvoiceStage ? 'Creating Invoice...' : 'Generating PDF...'}
                </>
              ) : (
                <>
                  <Download className="w-5 h-5 mr-2" />
                  {isInvoiceStage ? 'Download Invoice PDF' : 'Generate Quote PDF'}
                </>
              )}
            </button>
          </div>
          {isInvoiceStage && (request.invoice_number || request.invoice_sent_at) && (
            <p className="mt-3 text-sm text-gray-600">
              {request.invoice_number && <>Invoice <span className="font-semibold text-gray-900">{request.invoice_number}</span></>}
              {request.invoice_sent_at
                ? ` - last sent ${new Date(request.invoice_sent_at).toLocaleString()}`
                : ' - not sent yet'}
            </p>
          )}
        </div>

        {/* Messages */}
        {(saveSuccess || saveError || resendSuccess || resendError || generatePdfError) && (
          <div className="mt-4 space-y-2">
            {saveSuccess && <div className="flex items-center text-sm text-green-600"><CheckCircle className="w-4 h-4 mr-1" /> {saveSuccess}</div>}
            {saveError && <div className="flex items-center text-sm text-red-600"><AlertCircle className="w-4 h-4 mr-1" /> {saveError}</div>}
            {resendSuccess && <div className="flex items-center text-sm text-green-600"><CheckCircle className="w-4 h-4 mr-1" /> {resendSuccess}</div>}
            {resendError && <div className="flex items-center text-sm text-red-600"><AlertCircle className="w-4 h-4 mr-1" /> {resendError}</div>}
            {generatePdfError && <div className="flex items-center text-sm text-red-600"><AlertCircle className="w-4 h-4 mr-1" /> {generatePdfError}</div>}
          </div>
        )}
          </div>
        )}

        <QuoteSummarySection
          equipmentTotal={totals.equipmentTotal}
          additionalItemsTotal={totals.additionalItemsTotal}
          discount={discount}
          isTaxExempt={request.is_tax_exempt || false}
          rentalDays={totals.rentalDays}
          hasCustomDays={[...editableItems, ...editableAdditionalItems].some(
            item => getItemDays(item.days, totals.rentalDays) < totals.rentalDays
          )}
          totalItems={
            editableItems.reduce((sum, item) => sum + (item?.quantity || 0), 0) +
            editableAdditionalItems.reduce((sum, item) => sum + item.quantity, 0)
          }
          lossAndDamage={showsReturnCheckIn(request.status) ? returnCharges : null}
          hasUnsavedChanges={hasUnsavedItemChanges || discount !== (request.discount_amount || 0)}
        />

        {/* Audit Log Section */}
        {auditLogs.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow-sm border p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 flex items-center">
                <History className="mr-3 text-gray-600" size={24} />
                Activity History ({auditLogs.length})
              </h2>
              <button
                onClick={() => setShowAuditLogs(!showAuditLogs)}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                {showAuditLogs ? 'Hide' : 'Show'} History
              </button>
            </div>

            {showAuditLogs && (
              <div className="space-y-4">
                {auditLogs.map((log) => (
                  <div key={log.id} className="border-l-4 border-gray-300 pl-4 py-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`inline-block px-2 py-1 text-xs font-semibold rounded-full ${
                            log.action_type === 'deleted' ? 'bg-red-100 text-red-800' :
                            log.action_type === 'restored' ? 'bg-green-100 text-green-800' :
                            log.action_type.startsWith('return_') ? 'bg-amber-100 text-amber-800' :
                            log.action_type === 'invoice_sent' ? 'bg-blue-100 text-blue-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {(auditActionLabels[log.action_type] || log.action_type).toUpperCase()}
                          </span>
                          <span className="text-sm text-gray-500">
                            {new Date(log.performed_at).toLocaleString()}
                          </span>
                        </div>
                        {log.details?.deletion_reason && (
                          <p className="text-sm text-gray-700 mt-2">
                            Reason: {log.details.deletion_reason}
                          </p>
                        )}
                        {log.action_type.startsWith('return_') && log.details && (
                          <p className="text-sm text-gray-700 mt-2">
                            Damaged: {log.details.damaged ?? 0} | Missing: {log.details.missing ?? 0} | Charges: {Number(log.details.charges ?? 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
                          </p>
                        )}
                        {log.action_type === 'invoice_sent' && log.details && (
                          <p className="text-sm text-gray-700 mt-2">
                            {log.details.invoice_number} | Amount due: {Number(log.details.amount_due ?? 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })} | Sent to: {log.details.sent_to}
                          </p>
                        )}
                        {log.customer_snapshot?.customer_name && (
                          <div className="text-xs text-gray-500 mt-1">
                            Customer: {log.customer_snapshot.customer_name} ({log.customer_snapshot.customer_email})
                            {log.customer_snapshot.job_name && ` - Job: ${log.customer_snapshot.job_name}`}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuoteRequestDetailPage;