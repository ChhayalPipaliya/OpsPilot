import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Users, Search, Plus, Phone, Mail, MapPin, ChevronRight, Wrench, Package } from "lucide-react";
import { Card, Button, Loader, Alert } from "../../components/ui";
import { Pagination, CustomerFormModal } from "../../components/operations";
import customerService from "../../services/customerService";

export const CustomerList = () => {
    const navigate = useNavigate();

    const [customers, setCustomers] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
    });
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    useEffect(() => {
        fetchCustomers(1, search);
    }, []);

    const fetchCustomers = async (page = 1, searchQuery = search) => {
        try {
            setLoading(true);
            setError(null);
            const res = await customerService.listCustomers({
                page,
                limit: 10,
                search: searchQuery,
            });

            const items = Array.isArray(res.data)
                ? res.data
                : Array.isArray(res.data?.data)
                    ? res.data.data
                    : Array.isArray(res.data?.items)
                        ? res.data.items
                        : Array.isArray(res.data?.customers)
                            ? res.data.customers
                            : Array.isArray(res.items)
                                ? res.items
                                : [];

            setCustomers(items);
            const pag = res.data?.pagination || res.pagination;
            if (pag) {
                setPagination(pag);
            }
        } catch (err) {
            setError(err.message || "Failed to load customers.");
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchCustomers(1, search);
    };

    const handlePageChange = (newPage) => {
        fetchCustomers(newPage, search);
    };

    const handleCustomerSaved = (newCustomer) => {
        fetchCustomers(1, search);
    };

    return (
        <div className="mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                        <Users className="w-6 h-6 text-purple-700" />Customer Directory
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">{" "} Manage client profiles, service addresses, and customer equipment history.</p>
                </div>
                <Button variant="primary" onClick={() => setIsCreateModalOpen(true)} className="text-xs">
                    <Plus className="w-4 h-4 mr-1.5" />Add Customer
                </Button>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            <div className="flex items-center gap-3">
                <form onSubmit={handleSearchSubmit} className="flex-1 relative">
                    <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by customer name, phone, or email..."
                        className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                    />
                </form>
                <Button type="button" variant="secondary" onClick={() => fetchCustomers(1, search)} className="text-xs shrink-0">Search</Button>
            </div>
            {loading ? (
                <div className="py-10 flex flex-col items-center justify-center space-y-2">
                    <Loader size="md" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">Loading customers...</p>
                </div>
            ) : customers.length === 0 ? (
                <Card className="p-12 text-center bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                    <Users className="w-10 h-10 text-slate-600 dark:text-slate-300 mx-auto mb-2" />
                    <h3 className="text-base font-semibold text-slate-700 dark:text-slate-200">No customers found</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {search ? "Try adjusting your search criteria." : "Create your first customer to start tracking service calls."}
                    </p>
                    {!search && (
                        <Button variant="primary" size="sm" onClick={() => setIsCreateModalOpen(true)} className="mt-4 text-xs">Add New Customer</Button>
                    )}
                </Card>
            ) : (
                <div className="space-y-2.5">
                    {customers.map((cust) => (
                        <Card key={cust.id} onClick={() => navigate(`/customers/${cust.id}`)} className="p-4 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition cursor-pointer">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white hover:text-blue-700 transition">{cust.name}</span>
                                        {cust.city && (
                                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">{cust.city}</span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                        <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{cust.phone}</span>
                                        {cust.email && (
                                            <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{cust.email}</span>
                                        )}
                                        {cust.address_line1 && (
                                            <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 truncate max-w-xs"><MapPin className="w-3.5 h-3.5" />{cust.address_line1}</span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 text-xs">
                                    <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                                        {cust.total_assets !== undefined && (
                                            <span className="flex items-center gap-1" title="Equipment / Assets"><Package className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />{cust.total_assets} Assets</span>
                                        )}
                                        {cust.total_jobs !== undefined && (
                                            <span className="flex items-center gap-1" title="Completed & Active Jobs"><Wrench className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />{cust.total_jobs} Jobs</span>
                                        )}
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300 group-hover:text-slate-500" />
                                </div>
                            </div>
                        </Card>
                    ))}
                    <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} totalItems={pagination.total} pageSize={pagination.limit} onPageChange={handlePageChange}/>
                </div>
            )}
            <CustomerFormModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onSaved={handleCustomerSaved}/>
        </div>
    );
};

export default CustomerList;