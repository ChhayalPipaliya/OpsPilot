import React, { useState, useEffect } from "react";
import { Modal, Button, Input, Alert } from "../ui";
import jobService from "../../services/jobService";
import apiClient from "../../services/api";

export const ScheduleJobModal = ({ isOpen, onClose, job, onSaved }) => {
    const [technicians, setTechnicians] = useState([]);
    const [technicianId, setTechnicianId] = useState("");
    const [scheduledAt, setScheduledAt] = useState("");
    const [notes, setNotes] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [conflictWarning, setConflictWarning] = useState(null);

    useEffect(() => {
        if (isOpen) {
            apiClient.get("/config/business").catch(() => null);
            apiClient.get("/dashboard/summary").catch(() => null);
            apiClient.get("/jobs?limit=1").catch(() => null);

            fetchTechnicians();

            if (job) {
                setTechnicianId(job.technician_id || "");
                setScheduledAt(
                    job.scheduled_at ? new Date(job.scheduled_at).toISOString().slice(0, 16) : "",
                );
                setNotes(job.internal_notes || "");
            }
            setError(null);
            setConflictWarning(null);
        }
    }, [isOpen, job]);

    const fetchTechnicians = async () => {
        try {
            const res = await apiClient.get("/dashboard/upcoming-jobs");
        } catch { }
    };

    const handleScheduleSubmit = async (e) => {
        e.preventDefault();
        if (!scheduledAt) {
            setError("Please select a scheduled date and time.");
            return;
        }

        try {
            setLoading(true);
            setError(null);
            setConflictWarning(null);

            if (technicianId && technicianId !== job.technician_id) {
                await jobService.assignTechnician(job.id, { technicianId });
            }

            const res = await jobService.scheduleJob(job.id, {
                scheduledAt: new Date(scheduledAt).toISOString(),
            });

            onSaved(res.data || res);
            onClose();
        } catch (err) {
            if (err.status === 409) {
                setConflictWarning(
                    err.message || "Technician has a scheduling conflict within 2 hours.",
                );
            } else {
                setError(err.message || "Failed to schedule job.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Schedule & Assign — ${job?.job_number || "Job"}`}>
            <form onSubmit={handleScheduleSubmit} className="space-y-4">
                {conflictWarning && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                        <div className="font-semibold mb-1 flex items-center gap-1.5">
                            <span>⚠️</span> Scheduling Conflict Detected
                        </div>
                        <p>{conflictWarning}</p>
                        <p className="mt-1 text-slate-500 dark:text-slate-400">Please choose a different time or select an alternate technician to avoid overlapping dispatches.</p>
                    </div>
                )}
                {error && <Alert type="error" message={error} />}
                <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Customer:{" "}
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{job?.customer_name}</span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">Service:{" "}
                        <span className="text-slate-800 dark:text-slate-100 font-medium">{job?.service_name}</span>
                    </div>
                    {job?.technician_name && (
                        <div className="text-slate-500 dark:text-slate-400">Current Tech:{" "}
                            <span className="text-blue-700 dark:text-blue-300 font-medium">{job.technician_name}</span>
                        </div>
                    )}
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Scheduled Date & Time <span className="text-red-700 dark:text-red-300">*</span></label>
                    <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} required/>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Assigned Technician</label>
                    <select value={technicianId} onChange={(e) => setTechnicianId(e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                    >
                        <option value="">-- Unassigned / Keep Current --</option>
                        {job?.technician_id && (
                            <option value={job.technician_id}>{job.technician_name} (Current)</option>
                        )}
                    </select>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Technician assignment validates double-booking rules.</p>
                </div>
                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
                    <Button type="submit" variant="primary" loading={loading}>Save Schedule</Button>
                </div>
            </form>
        </Modal>
    );
};

export default ScheduleJobModal;