import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, ArrowRight, Wind, Sun, Droplets, Video, Wrench, Droplet, Zap, Sparkles, ShieldAlert, Loader2, Building2, ShieldCheck, Headphones, UserCheck } from 'lucide-react';
import { Input, PasswordInput, Button, Alert, Card } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { validateEmail } from '../../utils/validation';

const DEMO_OPTIONS = [
    {
        key: 'ac_hvac',
        name: 'AC / HVAC',
        description: 'HVAC service operations demo',
        icon: Wind,
    },
    {
        key: 'solar',
        name: 'Solar',
        description: 'Solar installation & maintenance demo',
        icon: Sun,
    },
    {
        key: 'ro_water_purifier',
        name: 'RO / Water Purifier',
        description: 'Water purifier service demo',
        icon: Droplets,
    },
    {
        key: 'cctv_security',
        name: 'CCTV / Security',
        description: 'Security & surveillance service demo',
        icon: Video,
    },
    {
        key: 'appliance_repair',
        name: 'Appliance Repair',
        description: 'Home appliance repair demo',
        icon: Wrench,
    },
    {
        key: 'plumbing',
        name: 'Plumbing',
        description: 'Plumbing service operations demo',
        icon: Droplet,
    },
    {
        key: 'electrical',
        name: 'Electrical',
        description: 'Electrical service & maintenance demo',
        icon: Zap,
    },
    {
        key: 'cleaning',
        name: 'Cleaning',
        description: 'Cleaning service operations demo',
        icon: Sparkles,
    },
];

const ROLE_DEMO_OPTIONS = [
    {
        key: 'role_owner',
        name: 'Business Owner',
        role: 'OWNER',
        description: 'Full business & financial access',
        icon: Building2,
        badge: 'OWNER',
        badgeColor: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20',
    },
    {
        key: 'role_admin',
        name: 'Administrator',
        role: 'ADMIN',
        description: 'Operations & service management',
        icon: ShieldCheck,
        badge: 'ADMIN',
        badgeColor: 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border-indigo-500/20',
    },
    {
        key: 'role_dispatcher',
        name: 'Dispatcher',
        role: 'DISPATCHER',
        description: 'Queue scheduling & job dispatch',
        icon: Headphones,
        badge: 'DISPATCHER',
        badgeColor: 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/20',
    },
    {
        key: 'role_technician',
        name: 'Field Technician',
        role: 'TECHNICIAN',
        description: 'Mobile execution & job completion',
        icon: Wrench,
        badge: 'TECHNICIAN',
        badgeColor: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20',
    },
    {
        key: 'role_platform_admin',
        name: 'Platform Administrator',
        role: 'PLATFORM_ADMIN',
        description: 'Multi-tenant SaaS oversight',
        icon: ShieldAlert,
        badge: 'PLATFORM_ADMIN',
        badgeColor: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20',
    },
    {
        key: 'role_customer',
        name: 'Tenant Customer',
        role: 'CUSTOMER',
        description: 'Service portal & job review',
        icon: UserCheck,
        badge: 'CUSTOMER',
        badgeColor: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
    },
];

const getRoleDashboardPath = (role, fallbackPath = '/dashboard') => {
    switch (role) {
        case 'TECHNICIAN':
            return '/technician';
        case 'PLATFORM_ADMIN':
            return '/platform';
        case 'CUSTOMER':
            return '/customer';
        default:
            return fallbackPath === '/login' ? '/dashboard' : fallbackPath;
    }
};

export const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login, demoLogin, isAuthenticated, user } = useAuth();

    const from = location.state?.from?.pathname || '/dashboard';
    useEffect(() => {
        if (isAuthenticated) {
            navigate(getRoleDashboardPath(user?.role, from), { replace: true });
        }
    }, [isAuthenticated, user, navigate, from]);

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        rememberMe: false,
    });

    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loginSuccess, setLoginSuccess] = useState(false);
    const [demoEnabled, setDemoEnabled] = useState(true);
    const [demoLoadingKey, setDemoLoadingKey] = useState(null);
    const [demoTab, setDemoTab] = useState('business');

    useEffect(() => {
        let isMounted = true;
        authService
            .getDemoConfig()
            .then((cfg) => {
                const enabled = cfg?.data?.enabled ?? cfg?.enabled;
                if (isMounted && enabled !== undefined) {
                    setDemoEnabled(enabled);
                }
            })
            .catch(() => { });
        return () => {
            isMounted = false;
        };
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: null }));
        }
        if (formError) setFormError(null);
    };

    const handleBlur = (e) => {
        const { name, value } = e.target;
        if (name === 'email') {
            const err = validateEmail(value);
            if (err) setFieldErrors((prev) => ({ ...prev, email: err }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading || demoLoadingKey || loginSuccess) return;
        setFormError(null);

        const emailErr = validateEmail(formData.email);
        const passwordErr = !formData.password ? 'Password is required' : null;

        if (emailErr || passwordErr) {
            setFieldErrors({
                email: emailErr,
                password: passwordErr,
            });
            return;
        }

        setLoading(true);
        try {
            const res = await login(formData);
            setLoginSuccess(true);
            const targetRole = res?.data?.user?.role;
            setTimeout(() => {
                navigate(getRoleDashboardPath(targetRole, from), { replace: true });
            }, 500);
        } catch (err) {
            if (err?.errors && typeof err.errors === 'object') {
                setFieldErrors((prev) => ({ ...prev, ...err.errors }));
            }
            setFormError(err.message || 'Authentication failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    const handleDemoClick = async (demoKey) => {
        if (loading || demoLoadingKey || loginSuccess) return;
        setFormError(null);
        setDemoLoadingKey(demoKey);

        try {
            const res = await demoLogin(demoKey);
            const userRole = res?.data?.user?.role;
            if (!userRole) {
                throw new Error('Demo sign-in did not return a valid role. Please try again.');
            }
            setLoginSuccess(true);
            navigate(getRoleDashboardPath(userRole), { replace: true });
        } catch (err) {
            setFormError(err.message || 'Demo authentication failed. Please try again.');
        } finally {
            setDemoLoadingKey(null);
        }
    };

    return (
        <Card variant="default" className="w-full p-4 sm:p-5 md:p-5 text-left border-slate-200/90 dark:border-slate-800/90 shadow-xl shadow-slate-200/50 dark:shadow-2xl dark:shadow-black/50 bg-white dark:bg-slate-900 rounded-2xl transition-colors">
            <div className="mb-6 text-left">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight font-heading">Welcome back</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Sign in to your OpsPilot workspace to manage operations.</p>
            </div>
            {formError && (<Alert variant="error" title="Sign In Failed" onClose={() => setFormError(null)} className="mb-4 py-2.5 text-xs">{formError}</Alert>)}
            {loginSuccess && (<Alert variant="success" title="Authenticated" className="mb-4 py-2.5 text-xs">Access granted. Redirecting to your workspace...</Alert>)}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input label="Work Email Address" type="email" name="email" value={formData.email} onChange={handleChange} onBlur={handleBlur} error={fieldErrors.email} placeholder="name@company.com" icon={Mail} required autoComplete="email"/>
                <PasswordInput label="Password" name="password" value={formData.password} onChange={handleChange} error={fieldErrors.password} placeholder="••••••••" required autoComplete="current-password"/>
                <div className="flex items-center justify-between pt-0.5">
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer select-none transition-colors">
                        <input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange} className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500 cursor-pointer"/>
                        <span>Remember me</span>
                    </label>
                    <Link to="/forgot-password" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">Forgot password?</Link>
                </div>
                <Button type="submit" variant="primary" size="md" fullWidth loading={loading} disabled={loading || loginSuccess || !!demoLoadingKey} iconRight={ArrowRight} className="mt-2 py-3 text-sm font-semibold shadow-sm shadow-blue-600/20">Sign In</Button>
            </form>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 text-center text-xs text-slate-500 dark:text-slate-400">Don&apos;t have an OpsPilot organization account?{' '}
                <Link to="/register" className="font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">Register your business</Link>
            </div>
            {demoEnabled && (
                <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-3.5">
                        <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Demo Quick Login</h3>
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800">1-Click</span>
                        </div>
                        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/90 p-1 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                            <button type="button" onClick={() => setDemoTab('business')}
                                className={`px-3 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                                    demoTab === 'business' ? 'bg-blue-600 text-white shadow-xs font-semibold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                Business ({DEMO_OPTIONS.length})
                            </button>
                            <button type="button" onClick={() => setDemoTab('roles')}
                                className={`px-3 py-1 rounded-lg font-medium transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500/40 ${
                                    demoTab === 'roles' ? 'bg-purple-600 text-white shadow-xs font-semibold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                Roles ({ROLE_DEMO_OPTIONS.length})
                            </button>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(demoTab === 'business' ? DEMO_OPTIONS : ROLE_DEMO_OPTIONS).map((opt) => {
                            const Icon = opt.icon;
                            const isThisLoading = demoLoadingKey === opt.key;
                            const isAnyLoading = loading || !!demoLoadingKey || loginSuccess;
                            const isSuperAdmin = opt.key === 'platform_admin' || opt.key === 'role_platform_admin';
                            const isRoleTab = demoTab === 'roles';

                            return (
                                <button key={opt.key} type="button" onClick={() => handleDemoClick(opt.key)} disabled={isAnyLoading}
                                    className={`group p-2.5 sm:p-3 rounded-xl border text-left transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                                        isSuperAdmin
                                            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/80 hover:border-amber-500 hover:bg-amber-100/60 shadow-2xs'
                                            : isRoleTab
                                            ? 'bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-700/80 hover:border-purple-400 dark:hover:border-purple-500/60 shadow-2xs'
                                            : 'bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 border-slate-200/90 dark:border-slate-700/80 hover:border-blue-400 dark:hover:border-blue-500/60 shadow-2xs'
                                    }`}
                                >
                                    <div
                                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                                            isSuperAdmin
                                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                                : isRoleTab && opt.badgeColor
                                                ? opt.badgeColor
                                                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                        }`}
                                    >
                                        {isThisLoading ? (
                                            <Loader2 className="w-4 h-4 animate-spin text-current" />
                                        ) : (
                                            <Icon className="w-4 h-4" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className={`text-xs font-semibold ${isSuperAdmin ? 'text-amber-900 dark:text-amber-300' : 'text-slate-800 dark:text-slate-100'} truncate`}>
                                                {opt.name}
                                            </span>
                                            {opt.badge && (
                                                <span className={`text-[8.5px] font-mono font-bold uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                                                    isRoleTab && opt.badgeColor
                                                        ? opt.badgeColor
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                                }`}>
                                                    {opt.badge}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-snug">
                                            {isThisLoading ? 'Signing in...' : opt.description}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </Card>
    );
};

export default Login;
