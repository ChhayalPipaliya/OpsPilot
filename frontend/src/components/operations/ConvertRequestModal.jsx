import React, { useState } from 'react';
import { Modal, Button, Input, Alert } from '../ui';
import serviceRequestService from '../../services/serviceRequestService';

export const ConvertRequestModal = ({
    isOpen,
    onClose,
    request,
    onConverted,
}) => {
    const [scheduledAt, setScheduledAt] = useState('');
    const [internalNotes, setInternalNotes] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!request?.id) return;

        try {
            setLoading(true);
            setError(null);

            const payload = {
                scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
                internalNotes: internalNotes.trim() || undefined,
            };

            const res = await serviceRequestService.convertToJob(request.id, payload);
            onConverted(res.data || res);
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to convert service request.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Dispatch as Job — ${request?.request_number || 'Request'}`}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <Alert type="error" message={error} />}
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div><span className="text-slate-500 dark:text-slate-400">Customer:</span> <span className="text-slate-800 dark:text-slate-100 font-medium">{request?.customer_name}</span></div>
                    <div><span className="text-slate-500 dark:text-slate-400">Service:</span> <span className="text-slate-800 dark:text-slate-100 font-medium">{request?.service_name}</span></div>
                    <div><span className="text-slate-500 dark:text-slate-400">Issue:</span> <span className="text-slate-700 dark:text-slate-200">{request?.title}</span></div>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Scheduled Appointment Time (Optional)</label>
                    <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}/>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">If provided, job status will be initialized to SCHEDULED. Otherwise NEW.</p>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Internal Dispatch Notes</label>
                    <textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} rows={2} placeholder="Special instructions for the technician..."
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors placeholder:text-slate-500"
                    />
                </div>
                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
                    <Button type="submit" variant="primary" loading={loading}>Create Dispatch Job →</Button>
                </div>
            </form>
        </Modal>
    );
};

export default ConvertRequestModal;