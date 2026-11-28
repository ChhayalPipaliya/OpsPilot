import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Wrench } from 'lucide-react';
import technicianService from '../../services/technicianService';
import { Badge, Loader, Alert } from '../../components/ui';

export const TechnicianJobList = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchJobs = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await technicianService.getTechnicianJobs({
                tab: activeTab,
                search: searchTerm,
            });
            const rawData = res?.data;
            const jobList = Array.isArray(rawData?.jobs) ? rawData.jobs : (Array.isArray(rawData) ? rawData : []);
            setJobs(jobList);
        } catch (err) {
            setError(err.message || 'Failed to fetch assigned jobs.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchJobs();}, [activeTab]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchJobs();
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'COMPLETED':
                return <Badge variant="emerald">Completed</Badge>;
            case 'IN_PROGRESS':
                return <Badge variant="blue">In Progress</Badge>;
            case 'EN_ROUTE':
                return <Badge variant="purple">En Route</Badge>;
            case 'ARRIVED':
                return <Badge variant="blue">Arrived</Badge>;
            case 'ASSIGNED':
                return <Badge variant="amber">Assigned</Badge>;
            default:
                return <Badge variant="slate">{status}</Badge>;
        }
    };

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Work Orders</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">All service and maintenance jobs assigned to you.</p>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search by job #, customer, or title..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
                />
            </form>
            <div className="flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                {[
                    { id: 'ALL', label: 'All Jobs' },
                    { id: 'IN_PROGRESS', label: 'In Field' },
                    { id: 'ASSIGNED', label: 'Pending' },
                ].map((tab) => (
                    <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all touch-manipulation ${activeTab === tab.id
                            ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            {loading ? (
                <div className="flex flex-col items-center justify-center py-10">
                    <Loader size="md" />
                    <span className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">Filtering jobs...</span>
                </div>
            ) : jobs.length === 0 ? (
                <div className="p-10 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <Wrench className="w-8 h-8 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">No jobs found</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">No jobs match your selected filter criteria.</p>
                </div>
            ) : (
                <div className="space-y-2.5">
                    {jobs.map((job) => (
                        <div key={job.id} onClick={() => navigate(`/technician/jobs/${job.id}`)}
                            className="bg-white dark:bg-slate-900 hover:bg-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 rounded-xl p-3.5 transition-all cursor-pointer shadow-sm active:scale-[0.99] touch-manipulation"
                        >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                <span className="text-[11px] font-mono text-blue-700 dark:text-blue-300 font-bold">{job.job_number || 'JOB'}</span>
                                {getStatusBadge(job.status)}
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">{job.title}</h3>
                            <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                                {job.customer_name && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-500 dark:text-slate-400">Customer:</span>
                                        <span className="text-slate-800 dark:text-slate-100 font-medium">{job.customer_name}</span>
                                    </div>
                                )}
                                {job.asset_name && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-500 dark:text-slate-400">Asset:</span>
                                        <span className="text-blue-700 dark:text-blue-300 font-mono text-[11px]">{job.asset_name}</span>
                                    </div>
                                )}
                                {job.address && (
                                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800 line-clamp-1">
                                        <MapPin className="w-3 h-3 text-red-700 dark:text-red-300 flex-shrink-0" />
                                        <span>{job.address}</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TechnicianJobList;