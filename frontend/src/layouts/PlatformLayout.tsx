import React, { useState } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader } from '../components/ui';
import PlatformSidebar from '../components/platform/PlatformSidebar';
import PlatformHeader from '../components/platform/PlatformHeader';

export const PlatformLayout: React.FC = () => {
    const { isAuthenticated, user, loading } = useAuth();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100">
                <Loader size="lg" />
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (user?.role !== 'PLATFORM_ADMIN') {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100 flex">
            {sidebarOpen && (
                <div className="fixed inset-0 z-40 bg-slate-900/40 dark:bg-black/70 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)} />
            )}

            <PlatformSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <div className="flex-1 flex flex-col min-h-screen lg:ml-64 bg-slate-50 dark:bg-[#030712]">
                <PlatformHeader onMenuClick={() => setSidebarOpen(true)} />
                <main className="flex-1 p-2 sm:p-3 lg:p-4 overflow-auto">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default PlatformLayout;
