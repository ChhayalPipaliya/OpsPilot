import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, MapPin, Camera, Shield, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button, Badge } from "../../components/ui";

export const TechnicianProfile = () => {
    const { user, organization, logout } = useAuth();
    const navigate = useNavigate();
    const [geoStatus, setGeoStatus] = useState("Enabled");
    const [cameraStatus, setCameraStatus] = useState("Available");

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login");
        } catch {
            navigate("/login");
        }
    };

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Technician Profile</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Account details and mobile device capabilities.</p>
            </div>
            <div className="bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg">
                <div className="flex items-center gap-3.5 mb-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-xl font-black text-white shadow-lg shadow-blue-500/20">
                        {(user?.fullName || user?.name || user?.email || "T")[0].toUpperCase()}
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">{user?.fullName || user?.name || "Field Technician"}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{user?.email}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <Badge variant="blue" size="sm">FIELD TECHNICIAN</Badge>
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded-full">Active</span>
                        </div>
                    </div>
                </div>
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Organization:
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{organization?.name || "OpsPilot Workspace"}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />Security Role:
                        </span>
                        <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300">TECHNICIAN</span>
                    </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">Mobile Capabilities</h4>
                <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white block">GPS Geolocation</span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">HTML5 Geolocation API ready</span>
                            </div>
                        </div>
                        <span className="text-emerald-700 dark:text-emerald-300 font-bold font-mono text-[11px]">ACTIVE</span>
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <Camera className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white block">Camera / File Upload</span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">Photo evidence capture ready</span>
                            </div>
                        </div>
                        <span className="text-blue-700 dark:text-blue-300 font-bold font-mono text-[11px]">READY</span>
                    </div>
                </div>
            </div>
            <div className="pt-2">
                <Button variant="danger" onClick={handleLogout} className="w-full py-3 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-red-950/50">
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out from Device</span>
                </Button>
            </div>
            <div className="text-center pt-2">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">OpsPilot Field Agent v5.0.0 (Phase 5 Verified)</span>
            </div>
        </div>
    );
};

export default TechnicianProfile;
