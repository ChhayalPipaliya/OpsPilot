import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowRight, ArrowLeft, KeyRound, CheckCircle2, Lock, RefreshCw } from 'lucide-react';
import { Input, PasswordInput, Button, Alert, Card } from '../../components/ui';
import { authService } from '../../services/authService';
import { validateEmail, validatePassword } from '../../utils/validation';

export const ForgotPassword = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState(null);
    const [infoMessage, setInfoMessage] = useState(null);
    const [loading, setLoading] = useState(false);
    const [resendTimer, setResendTimer] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const [devOtp, setDevOtp] = useState(null);

    useEffect(() => {
        let interval = null;
        if (step === 2 && resendTimer > 0) {
            interval = setInterval(() => {
                setResendTimer((prev) => prev - 1);
            }, 1000);
        } else if (resendTimer === 0) {
            setCanResend(true);
        }
        return () => clearInterval(interval);
    }, [step, resendTimer]);

    const handleRequestOtp = async (e) => {
        e.preventDefault();
        if (loading) return;
        setFormError(null);

        const emailErr = validateEmail(email);
        if (emailErr) {
            setFieldErrors({ email: emailErr });
            return;
        }

        setLoading(true);
        try {
            const res = await authService.forgotPassword(email);
            setInfoMessage(
                res?.message || 'If an account exists, a 6-digit verification code has been dispatched.'
            );
            if (res?.data?.devOtp) {
                setDevOtp(res.data.devOtp);
            }
            setStep(2);
            setResendTimer(60);
            setCanResend(false);
        } catch (err) {
            setFormError(err.message || 'Failed to process request. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (!canResend) return;
        setLoading(true);
        setFormError(null);
        try {
            const res = await authService.forgotPassword(email);
            setInfoMessage('A fresh verification code has been dispatched to your email.');
            if (res?.data?.devOtp) {
                setDevOtp(res.data.devOtp);
            }
            setResendTimer(60);
            setCanResend(false);
        } catch (err) {
            setFormError(err.message || 'Failed to resend code.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (loading) return;
        setFormError(null);

        const errors = {};
        if (!otp || otp.length !== 6) {
            errors.otp = 'Please enter the 6-digit verification code';
        }
        const passErr = validatePassword(newPassword);
        if (passErr) {
            errors.newPassword = passErr;
        }
        if (newPassword !== confirmPassword) {
            errors.confirmPassword = 'Passwords do not match';
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setLoading(true);
        try {
            await authService.resetPassword({ email, otp, newPassword, confirmPassword});
            setStep(3);
        } catch (err) {
            if (err.errors) {
                setFieldErrors(err.errors);
            }
            setFormError(err.message || 'Verification failed. Please check the code.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card variant="default" className="w-full max-w-md mx-auto p-4 sm:p-5 text-left border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900">
            {step === 1 && (
                <>
                    <div className="mb-6">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400 mb-3">
                            <KeyRound className="w-5 h-5" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Reset your password</h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Enter your registered work email and we will send you a 6-digit verification code.</p>
                    </div>

                    {formError && (
                        <Alert variant="error" title="Request Failed" onClose={() => setFormError(null)} className="mb-5">{formError}</Alert>
                    )}
                    <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
                        <Input label="Work Email Address" type="email" name="email" value={email} error={fieldErrors.email} placeholder="owner@company.com" icon={Mail} autoComplete="email" required
                            onChange={(e) => {
                                setEmail(e.target.value);
                                if (fieldErrors.email) setFieldErrors({});
                            }}
                        />
                        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} iconRight={ArrowRight} className="mt-2">Send Reset Code</Button>
                    </form>
                    <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center">
                        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back to Login</span>
                        </Link>
                    </div>
                </>
            )}
            {step === 2 && (
                <>
                    <div className="mb-6">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400 mb-3">
                            <Lock className="w-5 h-5" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Enter Verification Code</h2>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                            We dispatched a 6-digit security code to{' '}
                            <strong className="text-slate-900 dark:text-white">{email}</strong>.
                        </p>
                    </div>
                    {infoMessage && (
                        <Alert variant="info" onClose={() => setInfoMessage(null)} className="mb-5">{infoMessage}</Alert>
                    )}
                    {formError && (
                        <Alert variant="error" title="Reset Error" onClose={() => setFormError(null)} className="mb-5">{formError}</Alert>
                    )}
                    {devOtp && (
                        <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between">
                            <span className="text-amber-800 dark:text-amber-300 font-medium">
                                Development Test OTP: <strong className="font-mono text-amber-700 dark:text-amber-300 tracking-wider text-sm ml-1">{devOtp}</strong>
                            </span>
                            <button type="button" onClick={() => setOtp(devOtp)}
                                className="text-xs bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                            >
                                Auto-fill
                            </button>
                        </div>
                    )}
                    <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
                        <div className="space-y-1.5">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 tracking-wide">
                                6-Digit Code <span className="text-red-700 dark:text-red-400">*</span>
                            </label>
                            <input type="text" maxLength={6} value={otp} placeholder="123456"
                                onChange={(e) => {
                                    setOtp(e.target.value.replace(/\D/g, ''));
                                    if (fieldErrors.otp) setFieldErrors((prev) => ({ ...prev, otp: null }));
                                }}
                                className="w-full text-center text-2xl tracking-[0.4em] font-mono py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                            />
                            {fieldErrors.otp && (
                                <p className="text-xs text-red-700 dark:text-red-400 mt-1">{fieldErrors.otp}</p>
                            )}
                        </div>
                        <PasswordInput label="New Password" name="newPassword" value={newPassword} error={fieldErrors.newPassword} placeholder="Min. 8 characters" required
                            onChange={(e) => {
                                setNewPassword(e.target.value);
                                if (fieldErrors.newPassword) setFieldErrors((prev) => ({ ...prev, newPassword: null }));
                            }}
                        />
                        <PasswordInput label="Confirm New Password" name="confirmPassword" value={confirmPassword} error={fieldErrors.confirmPassword} placeholder="Repeat new password" required
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                if (fieldErrors.confirmPassword) setFieldErrors((prev) => ({ ...prev, confirmPassword: null }));
                            }}
                        />
                        <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} iconRight={ArrowRight} className="mt-2">Update Password</Button>
                    </form>
                    <div className="mt-5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive code?</span>
                        {canResend ? (
                            <button type="button" onClick={handleResendOtp} className="text-blue-700 dark:text-blue-400 hover:text-blue-600 font-semibold cursor-pointer inline-flex items-center gap-1">
                                <RefreshCw className="w-3 h-3" /> Resend Code
                            </button>
                        ) : (
                            <span className="text-slate-500 dark:text-slate-400">Resend in {resendTimer}s</span>
                        )}
                    </div>

                    <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                        <button type="button" onClick={() => setStep(1)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">← Change Email</button>
                        <Link to="/login" className="text-blue-700 dark:text-blue-400 hover:text-blue-600 font-semibold">Return to Login</Link>
                    </div>
                </>
            )}
            {step === 3 && (
                <div className="text-center py-4 space-y-5 animate-in fade-in duration-200">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mx-auto">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div>
                        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Password Updated!</h3>
                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">Your OpsPilot account password has been reset successfully. You can now log in to your business console.</p>
                    </div>
                    <Button variant="primary" size="lg" fullWidth onClick={() => navigate('/login')} iconRight={ArrowRight}>Proceed to Login</Button>
                </div>
            )}
        </Card>
    );
};

export default ForgotPassword;