import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { User, Mail, Phone, Building2, MapPin, ShieldCheck, AlertCircle, ArrowLeft, RefreshCw } from "lucide-react";
import { customerPortalService } from "../../services/customerPortalService";
import { getTradeConfig } from "../../utils/customerPortalConfig";
import { Button, Loader } from "../../components/ui";

export const CustomerProfile = () => {
    const navigate = useNavigate();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchProfile = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await customerPortalService.getProfile();
            if (data) {
                setProfile(data);
            } else {
                setError("Failed to load profile details.");
            }
        } catch (err) {
            setError(err.message || "Unable to connect to server. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[360px] space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading your profile information...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-md mx-auto bg-white dark:bg-slate-900 border border-red-900/40 rounded-2xl p-4 text-center space-y-4 shadow-xl">
                <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Profile Unavailable</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchProfile} className="text-xs flex items-center gap-1.5 mx-auto">
                    <RefreshCw className="w-3.5 h-3.5" />Retry
                </Button>
            </div>
        );
    }

    const trade = getTradeConfig(profile?.organization?.businessType);
    const TradeIcon = trade.icon;

    const formatAddress = () => {
        const parts = [
            profile?.address,
            profile?.city,
            profile?.state,
            profile?.postalCode,
        ].filter(Boolean);
        return parts.length > 0 ? parts.join(", ") : "No physical address provided";
    };

    const getStatusBadge = (status) => {
        const s = status || "ACTIVE";
        if (s === "ACTIVE") {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Active Account
                </span>
            );
        }
        if (s === "SUSPENDED") {
            return (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/70 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />Suspended
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700 font-mono">Inactive</span>
        );
    };

    return (
        <div className="space-y-4 mx-auto pb-12">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Button variant="outline" size="sm" onClick={() => navigate("/customer")} className="px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft className="w-3.5 h-3.5 mr-1" />Dashboard
                    </Button>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">Customer Profile</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Authenticated client account details</p>
                    </div>
                </div>
                <div>{getStatusBadge(profile?.status)}</div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                            <User className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Client Information</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Your customer identity record</p>
                        </div>
                    </div>
                    <div className="space-y-3 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Full Name</span>
                            <span className="text-slate-800 dark:text-slate-100 font-semibold text-sm">{profile?.name || "Customer"}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1">
                                <Mail className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Email Address
                            </span>
                            <span className="text-slate-800 dark:text-slate-100 font-mono">{profile?.email}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Phone Number
                            </span>
                            <span className="text-slate-800 dark:text-slate-100">{profile?.phone || "Not recorded"}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Customer Classification</span>
                            <span className="text-slate-700 dark:text-slate-200 font-medium capitalize">{profile?.customerType?.toLowerCase() || "Standard"}</span>
                        </div>
                    </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                        <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                            <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Service Provider</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Assigned business workspace</p>
                        </div>
                    </div>
                    <div className="space-y-3 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Company Name</span>
                            <span className="text-slate-800 dark:text-slate-100 font-semibold text-sm">{profile?.organization?.name || "Assigned Workspace"}</span>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Industry Vertical</span>
                            <div className="mt-1 flex items-center gap-2">
                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${trade.badgeBg}`}>
                                    <TradeIcon className="w-3.5 h-3.5" />
                                    {profile?.organization?.businessTypeName || trade.name}
                                </span>
                            </div>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px] flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3 text-slate-500 dark:text-slate-400" /> Portal Authorization
                            </span>
                            <span className="text-blue-700 dark:text-blue-300 font-mono text-[11px]">Authenticated Tenant Customer</span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                        <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Registered Service Location</h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Primary service delivery address</p>
                    </div>
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-200 py-1">{formatAddress()}</div>
            </div>
        </div>
    );
};

export default CustomerProfile;