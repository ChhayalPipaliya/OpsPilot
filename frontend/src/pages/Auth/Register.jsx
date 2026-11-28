import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Building2, Mail, Phone, ArrowRight, CheckCircle2, Check, SlidersHorizontal } from 'lucide-react';
import { Input, PasswordInput, Button, Alert, Card, Modal } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { validateEmail, validatePhone, validatePassword, evaluatePasswordStrength } from '../../utils/validation';

const BUSINESS_TYPES = [
    { id: 'ac_hvac', name: 'AC / HVAC', desc: 'Cooling, heating & refrigeration' },
    { id: 'solar', name: 'Solar', desc: 'Rooftop & commercial solar installations' },
    { id: 'ro_purifier', name: 'RO / Water Purifier', desc: 'Domestic & commercial filtration' },
    { id: 'cctv_security', name: 'CCTV / Security', desc: 'Surveillance, alarms & access control' },
    { id: 'appliance_repair', name: 'Appliance Repair', desc: 'White goods, kitchen & home appliances' },
    { id: 'plumbing', name: 'Plumbing', desc: 'Pipes, leaks, drainage & fixtures' },
    { id: 'electrical', name: 'Electrical', desc: 'Panels, wiring, lighting & load balance' },
    { id: 'cleaning', name: 'Cleaning', desc: 'Deep cleaning, sanitization & commercial' },
];

export const Register = () => {
    const navigate = useNavigate();
    const { register, isAuthenticated } = useAuth();

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/dashboard', { replace: true });
        }
    }, [isAuthenticated, navigate]);

    const [formData, setFormData] = useState({
        ownerName: '',
        businessName: '',
        email: '',
        phone: '',
        businessType: 'ac_hvac',
        password: '',
        confirmPassword: '',
        agreeToTerms: true,
    });

    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);

    const passwordStrength = evaluatePasswordStrength(formData.password);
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
        if (name === 'phone') {
            const err = validatePhone(value);
            if (err) setFieldErrors((prev) => ({ ...prev, phone: err }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError(null);

        const errors = {};
        if (!formData.ownerName.trim()) errors.ownerName = 'Owner name is required';
        if (!formData.businessName.trim()) errors.businessName = 'Business name is required';
        const emailErr = validateEmail(formData.email);
        if (emailErr) errors.email = emailErr;
        const phoneErr = validatePhone(formData.phone);
        if (phoneErr) errors.phone = phoneErr;

        const passErr = validatePassword(formData.password);
        if (passErr) errors.password = passErr;

        if (formData.password !== formData.confirmPassword) {
            errors.confirmPassword = 'Passwords do not match';
        }

        if (!formData.agreeToTerms) {
            errors.agreeToTerms = 'You must accept the terms of service';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setLoading(true);
        try {
            await register(formData);
            setShowSuccessModal(true);
        } catch (err) {
            if (err.errors) {
                setFieldErrors(err.errors);
            }
            setFormError(err.message || 'Registration failed. Please check the entered information.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Card variant="default" className="p-4 sm:p-5 text-left border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900">
                <div className="mb-6">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 text-xs font-semibold mb-2">
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>SaaS Business Onboarding</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Create your account</h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Set up your organization, configure your trade, and begin dispatching today.</p>
                </div>
                {formError && (
                    <Alert variant="error" title="Registration Issue" onClose={() => setFormError(null)} className="mb-5">{formError}</Alert>
                )}
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Owner / Admin Name" name="ownerName" value={formData.ownerName} onChange={handleChange} error={fieldErrors.ownerName} placeholder="e.g. Alex Morgan" icon={User} required/>
                        <Input label="Business / Company Name" name="businessName" value={formData.businessName} onChange={handleChange} error={fieldErrors.businessName} placeholder="e.g. Apex Climate Tech" icon={Building2} required/>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label="Work Email" type="email" name="email" value={formData.email} onChange={handleChange} onBlur={handleBlur} error={fieldErrors.email} placeholder="owner@company.com" icon={Mail} required autoComplete="email"/>
                        <Input label="Phone Number" type="tel" name="phone" value={formData.phone} onChange={handleChange} onBlur={handleBlur} error={fieldErrors.phone} placeholder="+1 (555) 019-2834" icon={Phone} required autoComplete="tel"/>
                    </div>
                    <div className="space-y-1.5 text-left">
                        <label htmlFor="businessType" className="block text-xs font-medium text-slate-700 dark:text-slate-300 tracking-wide">Primary Business Type <span className="text-red-700 dark:text-red-400">*</span></label>
                        <div className="relative">
                            <select id="businessType" name="businessType" value={formData.businessType} onChange={handleChange}
                                className="w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors cursor-pointer"
                            >
                                {BUSINESS_TYPES.map((type) => (
                                    <option key={type.id} value={type.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">{type.name} — ({type.desc})</option>
                                ))}
                            </select>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">OpsPilot will initialize default services, equipment schemas, and workflow templates for this industry.</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <PasswordInput label="Password" name="password" value={formData.password} onChange={handleChange} error={fieldErrors.password} placeholder="Min. 8 characters" required autoComplete="new-password"/>
                        <PasswordInput label="Confirm Password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} error={fieldErrors.confirmPassword} placeholder="Repeat password" required autoComplete="new-password"/>
                    </div>
                    {formData.password && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Password Strength:</span>
                                <span className={`font-semibold ${passwordStrength.text}`}>{passwordStrength.label}</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden flex gap-1">
                                {[1, 2, 3, 4].map((step) => (
                                    <div key={step} className={`flex-1 h-full rounded-full transition-colors ${passwordStrength.score >= step ? passwordStrength.color : 'bg-transparent' }`}/>
                                ))}
                            </div>
                            <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                                <span className={`flex items-center gap-1 ${passwordStrength.checks.length ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                                    <Check className="w-3 h-3" /> 8+ Characters
                                </span>
                                <span className={`flex items-center gap-1 ${passwordStrength.checks.hasUpper && passwordStrength.checks.hasLower ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                                    <Check className="w-3 h-3" /> Upper & Lower Case
                                </span>
                                <span className={`flex items-center gap-1 ${passwordStrength.checks.hasNumber ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                                    <Check className="w-3 h-3" /> Number Included
                                </span>
                                <span className={`flex items-center gap-1 ${passwordStrength.checks.hasSpecial ? 'text-emerald-700 dark:text-emerald-400' : ''}`}>
                                    <Check className="w-3 h-3" /> Special Character
                                </span>
                            </div>
                        </div>
                    )}
                    <div>
                        <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                            <input type="checkbox" name="agreeToTerms" checked={formData.agreeToTerms} onChange={handleChange} className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-blue-600 focus:ring-blue-500 mt-0.5"/>
                            <span>I agree to the{' '}
                                <span className="text-blue-700 dark:text-blue-400 underline cursor-pointer">Terms of Service</span> and{' '}
                                <span className="text-blue-700 dark:text-blue-400 underline cursor-pointer">Privacy Policy</span>.
                            </span>
                        </label>
                        {fieldErrors.agreeToTerms && (
                            <p className="text-xs text-red-700 dark:text-red-400 mt-1">{fieldErrors.agreeToTerms}</p>
                        )}
                    </div>
                    <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} iconRight={ArrowRight} className="mt-2">Create Organization Account</Button>
                </form>
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">Already registered your service business?{' '}
                    <Link to="/login" className="font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-600 transition-colors">Sign in here</Link>
                </div>
            </Card>
            <Modal isOpen={showSuccessModal} title="Organization Created!"
                onClose={() => {
                    setShowSuccessModal(false);
                    navigate('/login');
                }}
            >
                <div className="text-center py-4 space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mx-auto">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div>
                        <h4 className="text-lg font-bold text-slate-900 dark:text-white">Welcome to OpsPilot</h4>
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">Your business workspace for <strong className="text-slate-900 dark:text-white">{formData.businessName}</strong> has been configured with initial service templates.</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-left space-y-1">
                        <div className="flex justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Account Owner:</span>
                            <span className="text-slate-900 dark:text-white font-medium">{formData.ownerName}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Industry:</span>
                            <span className="text-blue-700 dark:text-blue-400 font-medium uppercase text-[11px]">{formData.businessType}</span>
                        </div>
                    </div>
                    <Button variant="primary" fullWidth
                        onClick={() => {
                            setShowSuccessModal(false);
                            navigate('/login');
                        }}
                    >Continue to Login</Button>
                </div>
            </Modal>
        </>
    );
};

export default Register;