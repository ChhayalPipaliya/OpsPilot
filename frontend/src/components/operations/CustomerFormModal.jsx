import React, { useState, useEffect } from 'react';
import { Modal, Button, Input, Alert } from '../ui';
import customerService from '../../services/customerService';

export const CustomerFormModal = ({
    isOpen,
    onClose,
    customer = null,
    onSaved,
}) => {
    const isEditing = Boolean(customer?.id);

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        address_line1: '',
        city: '',
        postal_code: '',
        notes: '',
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (customer) {
            setFormData({
                name: customer.name || '',
                phone: customer.phone || '',
                email: customer.email || '',
                address_line1: customer.address_line1 || '',
                city: customer.city || '',
                postal_code: customer.postal_code || '',
                notes: customer.notes || '',
            });
        } else {
            setFormData({
                name: '',
                phone: '',
                email: '',
                address_line1: '',
                city: '',
                postal_code: '',
                notes: '',
            });
        }
        setError(null);
    }, [customer, isOpen]);

    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim() || !formData.phone.trim()) {
            setError('Customer name and phone number are required.');
            return;
        }

        try {
            setLoading(true);
            setError(null);
            let res;
            if (isEditing) {
                res = await customerService.updateCustomer(customer.id, formData);
            } else {
                res = await customerService.createCustomer(formData);
            }
            onSaved(res.data || res);
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to save customer.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} maxWidth="lg" title={isEditing ? 'Edit Customer' : 'Add New Customer'}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <Alert type="error" message={error} />}
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Full Name <span className="text-red-700 dark:text-red-300">*</span></label>
                    <Input value={formData.name} onChange={(e) => handleChange('name', e.target.value)} placeholder="e.g. Ramesh Kumar" required/>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Phone Number <span className="text-red-700 dark:text-red-300">*</span></label>
                        <Input value={formData.phone} onChange={(e) => handleChange('phone', e.target.value)} placeholder="+91 98765 43210" required/>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Email Address</label>
                        <Input type="email" value={formData.email} onChange={(e) => handleChange('email', e.target.value)} placeholder="ramesh@example.com"/>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Street Address</label>
                        <Input value={formData.address_line1} onChange={(e) => handleChange('address_line1', e.target.value)} placeholder="Flat 402, Shivam Apts, MG Road"/>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">City</label>
                        <Input value={formData.city} onChange={(e) => handleChange('city', e.target.value)} placeholder="Mumbai"/>
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Internal Notes</label>
                    <textarea value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} rows={2} placeholder="Gate code, landmark, preferred service timing..."
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors placeholder:text-slate-500"
                    />
                </div>
                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
                    <Button type="submit" variant="primary" loading={loading}>{isEditing ? 'Save Changes' : 'Create Customer'}</Button>
                </div>
            </form>
        </Modal>
    );
};

export default CustomerFormModal;