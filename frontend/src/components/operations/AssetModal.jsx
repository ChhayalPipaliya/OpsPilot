import React, { useState, useEffect } from 'react';
import { Modal, Button, Input, Alert } from '../ui';
import customerService from '../../services/customerService';
import assetService from '../../services/assetService';

export const AssetModal = ({
    isOpen,
    onClose,
    customerId,
    asset = null,
    onSaved,
}) => {
    const isEditing = Boolean(asset?.id);

    const [formData, setFormData] = useState({
        name: '',
        brand: '',
        model: '',
        serial_number: '',
        installation_date: '',
        specifications: {},
    });

    const [specInput, setSpecInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (asset) {
            setFormData({
                name: asset.name || '',
                brand: asset.brand || '',
                model: asset.model || '',
                serial_number: asset.serial_number || '',
                installation_date: asset.installation_date ? asset.installation_date.slice(0, 10) : '',
                specifications: asset.specifications || {},
            });
            setSpecInput(
                asset.specifications ? JSON.stringify(asset.specifications, null, 2) : ''
            );
        } else {
            setFormData({
                name: '',
                brand: '',
                model: '',
                serial_number: '',
                installation_date: '',
                specifications: {},
            });
            setSpecInput('');
        }
        setError(null);
    }, [asset, isOpen]);

    const handleChange = (field, value) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setError('Equipment/Asset name is required.');
            return;
        }

        let parsedSpecs = {};
        if (specInput.trim()) {
            try {
                parsedSpecs = JSON.parse(specInput);
            } catch  {
                setError('Specifications must be valid JSON format.');
                return;
            }
        }

        try {
            setLoading(true);
            setError(null);
            const payload = {
                name: formData.name.trim(),
                brand: formData.brand.trim() || undefined,
                model: formData.model.trim() || undefined,
                serial_number: formData.serial_number.trim() || undefined,
                installation_date: formData.installation_date || undefined,
                specifications: parsedSpecs,
            };

            let res;
            if (isEditing) {
                res = await assetService.updateAsset(asset.id, payload);
            } else {
                res = await customerService.createCustomerAsset(customerId, payload);
            }
            onSaved(res.data || res);
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to save equipment.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Customer Equipment' : 'Register New Equipment / Asset'}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <Alert type="error" message={error} />}
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Equipment Name / Nickname <span className="text-red-700 dark:text-red-300">*</span></label>
                    <Input value={formData.name} onChange={(e) => handleChange('name', e.target.value)} placeholder="e.g. Master Bedroom AC, Rooftop Solar Array, Kitchen RO" required/>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Brand / Manufacturer</label>
                        <Input value={formData.brand} onChange={(e) => handleChange('brand', e.target.value)} placeholder="e.g. Daikin, Luminous, Kent"/>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Model Number</label>
                        <Input value={formData.model} onChange={(e) => handleChange('model', e.target.value)} placeholder="e.g. FTKF50, Grand Plus"/>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Serial Number</label>
                        <Input value={formData.serial_number} onChange={(e) => handleChange('serial_number', e.target.value)} placeholder="e.g. SN-88392-DK"/>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Installation Date</label>
                        <Input type="date" value={formData.installation_date} onChange={(e) => handleChange('installation_date', e.target.value)}/>
                    </div>
                </div>
                <div>
                    <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">Technical Specifications (JSON)</label>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Optional</span>
                    </div>
                    <textarea value={specInput} onChange={(e) => setSpecInput(e.target.value)} rows={3} placeholder='{ "capacity": "1.5 Ton", "inverter": true }'
                        className="w-full font-mono text-xs rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors placeholder:text-slate-600"
                    />
                </div>
                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
                    <Button type="submit" variant="primary" loading={loading}>{isEditing ? 'Save Equipment' : 'Add Equipment'}</Button>
                </div>
            </form>
        </Modal>
    );
};

export default AssetModal;