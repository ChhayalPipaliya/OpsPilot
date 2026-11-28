import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Calculator, Save, Send, FileText } from 'lucide-react';
import { quotationService } from '../../services/quotationService';
import { customerService } from '../../services/customerService';
import { serviceRequestService } from '../../services/serviceRequestService';
import { Button } from '../../components/ui/Button';
import { Card, Loader, Alert } from '../../components/ui';

export const QuotationCreate = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const paramCustomerId = searchParams.get('customerId');
    const paramRequestId = searchParams.get('requestId');
    const [customers, setCustomers] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loadingInit, setLoadingInit] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [customerId, setCustomerId] = useState(paramCustomerId || '');
    const [requestId, setRequestId] = useState(paramRequestId || '');
    const [title, setTitle] = useState('');
    const [notes, setNotes] = useState('');
    const [expiryDate, setExpiryDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        return d.toISOString().split('T')[0];
    });

    const [items, setItems] = useState([
        { itemType: 'SERVICE', description: 'Standard Diagnostic & Inspection Service', quantity: 1, unitPrice: 499 }
    ]);

    const [discountType, setDiscountType] = useState('FIXED');
    const [discountValue, setDiscountValue] = useState(0);
    const [taxRate, setTaxRate] = useState(18.0);

    const [totals, setTotals] = useState({
        subtotal: 0,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: 0,
    });

    useEffect(() => {
        const loadInitialData = async () => {
            try {
                setLoadingInit(true);
                const [custRes, reqRes] = await Promise.all([
                    customerService.listCustomers({ limit: 100 }),
                    serviceRequestService.listRequests({ limit: 100 }),
                ]);

                const custList = custRes?.data?.data || custRes?.data || [];
                const reqList = reqRes?.data?.data || reqRes?.data?.items || reqRes?.data || [];
                setCustomers(Array.isArray(custList) ? custList : []);
                setRequests(Array.isArray(reqList) ? reqList : []);

                if (paramRequestId) {
                    const foundReq = reqList.find(r => r.id === paramRequestId);
                    if (foundReq) {
                        setCustomerId(foundReq.customer_id);
                        setTitle(`Estimate: ${foundReq.title || foundReq.service_name || 'Service Work'}`);
                    }
                }
            } catch (err) {
                console.error('Failed to load initial data for quotation:', err);
            } finally {
                setLoadingInit(false);
            }
        };

        loadInitialData();
    }, [paramCustomerId, paramRequestId]);

    useEffect(() => {
        const sub = items.reduce((acc, item) => {
            const q = parseFloat(item.quantity) || 0;
            const p = parseFloat(item.unitPrice) || 0;
            return acc + (q * p);
        }, 0);

        const subtotal = Math.round(sub * 100) / 100;
        let discAmt = 0;
        const discVal = parseFloat(discountValue) || 0;

        if (discountType === 'PERCENTAGE') {
            discAmt = Math.round(subtotal * (Math.min(100, Math.max(0, discVal)) / 100) * 100) / 100;
        } else {
            discAmt = Math.min(subtotal, Math.max(0, Math.round(discVal * 100) / 100));
        }

        const taxable = Math.max(0, subtotal - discAmt);
        const tr = parseFloat(taxRate) || 0;
        const taxAmt = Math.round(taxable * (tr / 100) * 100) / 100;
        const total = Math.round((taxable + taxAmt) * 100) / 100;

        setTotals({
            subtotal,
            discountAmount: discAmt,
            taxAmount: taxAmt,
            totalAmount: total,
        });
    }, [items, discountType, discountValue, taxRate]);

    const handleAddItem = () => {
        setItems(prev => [
            ...prev,
            { itemType: 'PART', description: '', quantity: 1, unitPrice: 0 }
        ]);
    };

    const handleRemoveItem = (index) => {
        if (items.length <= 1) return;
        setItems(prev => prev.filter((_, idx) => idx !== index));
    };

    const handleItemChange = (index, field, value) => {
        setItems(prev => prev.map((item, idx) => {
            if (idx === index) {
                return { ...item, [field]: value };
            }
            return item;
        }));
    };

    const handleSubmit = async (targetStatus = 'DRAFT') => {
        try {
            setError(null);
            if (!customerId) {
                setError('Please select a customer.');
                return;
            }
            if (!title.trim()) {
                setError('Please enter a title for this estimate.');
                return;
            }
            if (items.length === 0) {
                setError('Please add at least one line item.');
                return;
            }
            for (let i = 0; i < items.length; i++) {
                if (!items[i].description.trim()) {
                    setError(`Item #${i + 1} must have a description.`);
                    return;
                }
                if (parseFloat(items[i].quantity) <= 0 || isNaN(parseFloat(items[i].quantity))) {
                    setError(`Item #${i + 1} quantity must be greater than 0.`);
                    return;
                }
                if (parseFloat(items[i].unitPrice) < 0 || isNaN(parseFloat(items[i].unitPrice))) {
                    setError(`Item #${i + 1} unit price cannot be negative.`);
                    return;
                }
            }

            setSubmitting(true);
            const payload = {
                customerId,
                requestId: requestId || null,
                title: title.trim(),
                notes: notes.trim() || null,
                expiryDate: expiryDate || null,
                discountType,
                discountValue: parseFloat(discountValue) || 0,
                taxRate: parseFloat(taxRate) || 0,
                status: targetStatus,
                items: items.map(it => ({
                    itemType: it.itemType,
                    description: it.description.trim(),
                    quantity: parseFloat(it.quantity),
                    unitPrice: parseFloat(it.unitPrice),
                })),
            };

            const res = await quotationService.createQuotation(payload);
            const created = res?.data?.data || res?.data;
            navigate(`/quotations/${created.id}`);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Failed to create quotation.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loadingInit) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center">
                <Loader size="lg" />
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-3">Loading setup data...</span>
            </div>
        );
    }

    return (
        <div className="mx-auto px-4 sm:px-6 py-8 space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate('/quotations')} className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white -ml-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />Back
                    </Button>
                    <span className="text-slate-700 dark:text-slate-200">|</span>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Create New Estimate / Quotation</h1>
                </div>
            </div>
            {error && <Alert type="error" message={error} />}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-4">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                            <FileText className="w-4 h-4 text-blue-700 dark:text-blue-300" />General Information
                        </h2>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Estimate Title <span className="text-rose-700 dark:text-rose-300">*</span></label>
                                <input type="text" placeholder="e.g. AC Deep Cleaning & Refrigerant Refill" value={title} onChange={(e) => setTitle(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Select Customer <span className="text-rose-700 dark:text-rose-300">*</span></label>
                                    <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                    >
                                        <option value="">-- Choose Customer --</option>
                                        {customers.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name} ({c.phone || c.email || 'No contact'})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Linked Service Request (Optional)</label>
                                    <select value={requestId} onChange={(e) => setRequestId(e.target.value)}
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                    >
                                        <option value="">-- None (Stand-alone Estimate) --</option>
                                        {requests.map((r) => (
                                            <option key={r.id} value={r.id}>{r.request_number}: {r.title}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Valid Until / Expiry Date</label>
                                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)}
                                    className="w-full sm:w-1/2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>
                    </Card>
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <Calculator className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />Line Items & Work Breakdown
                            </h2>
                            <Button variant="secondary" size="sm" onClick={handleAddItem} className="h-7 text-xs flex items-center gap-1 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                                <Plus className="w-3.5 h-3.5" />Add Item
                            </Button>
                        </div>
                        <div className="space-y-3">
                            {items.map((item, index) => {
                                const lineTotal = Math.round((parseFloat(item.quantity || 0) * parseFloat(item.unitPrice || 0)) * 100) / 100;
                                return (
                                    <div key={index} className="p-3.5 rounded-xl bg-white/70 border border-slate-200 dark:border-slate-800 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Item #{index + 1}</span>
                                            {items.length > 1 && (
                                                <button type="button" onClick={() => handleRemoveItem(index)} className="p-1 rounded text-rose-700 dark:text-rose-300 hover:bg-rose-50 cursor-pointer">
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                            <div className="sm:col-span-3">
                                                <label className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold mb-1">Type</label>
                                                <select value={item.itemType} onChange={(e) => handleItemChange(index, 'itemType', e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                                                >
                                                    <option value="SERVICE">Service</option>
                                                    <option value="PART">Part / Material</option>
                                                    <option value="LABOUR">Labour</option>
                                                    <option value="OTHER">Other</option>
                                                </select>
                                            </div>
                                            <div className="sm:col-span-9">
                                                <label className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold mb-1">Description</label>
                                                <input type="text" placeholder="Item description or service scope..." value={item.description}
                                                    onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-3 gap-3 pt-1 border-t border-slate-900">
                                            <div>
                                                <label className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold mb-1">Quantity</label>
                                                <input type="number" step="0.1" min="0.1" value={item.quantity} onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold mb-1">Unit Price (₹)</label>
                                                <input type="number" step="0.01" min="0" value={item.unitPrice} onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold mb-1">Line Total</label>
                                                <div className="py-1.5 font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300">₹{lineTotal.toFixed(2)}</div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-3">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Customer Notes / Commercial Terms</h2>
                        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
                            placeholder="Special terms, payment schedule, or exclusions (e.g. 50% advance before ordering parts)..."
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                        />
                    </Card>
                </div>
                <div className="space-y-4">
                    <Card className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 space-y-5 sticky top-24">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider pb-3 border-b border-slate-200 dark:border-slate-800">Summary & Pricing</h2>
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Discount</label>
                                <div className="flex gap-2">
                                    <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs text-slate-900 dark:text-white">
                                        <option value="FIXED">₹ Fixed</option>
                                        <option value="PERCENTAGE">% Percent</option>
                                    </select>
                                    <input type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)}
                                        className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-slate-500 dark:text-slate-400 font-medium mb-1">Tax Rate (% GST)</label>
                                <input type="number" min="0" max="100" step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                <span>Subtotal</span>
                                <span className="font-mono text-slate-800 dark:text-slate-100">₹{totals.subtotal.toFixed(2)}</span>
                            </div>
                            {totals.discountAmount > 0 && (
                                <div className="flex justify-between text-rose-700 dark:text-rose-300">
                                    <span>Discount ({discountType === 'PERCENTAGE' ? `${discountValue}%` : 'Fixed'})</span>
                                    <span className="font-mono">-₹{totals.discountAmount.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                <span>Tax ({taxRate}% GST)</span>
                                <span className="font-mono text-slate-800 dark:text-slate-100">+₹{totals.taxAmount.toFixed(2)}</span>
                            </div>
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
                                <span className="text-sm font-bold text-slate-900 dark:text-white">Grand Total</span>
                                <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">₹{totals.totalAmount.toFixed(2)}</span>
                            </div>
                        </div>
                        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            <Button variant="primary" onClick={() => handleSubmit('SENT')} disabled={submitting}
                                className="w-full flex items-center justify-center gap-2 py-2.5 shadow-lg shadow-blue-600/20"
                            >
                                <Send className="w-4 h-4" />Create & Send to Customer
                            </Button>
                            <Button variant="secondary" onClick={() => handleSubmit('DRAFT')} disabled={submitting}
                                className="w-full flex items-center justify-center gap-2 py-2 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <Save className="w-4 h-4" />Save as Draft
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default QuotationCreate;