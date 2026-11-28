import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Alert, Loader } from "../../components/ui";
import { OnboardingProgress } from "../../components/onboarding/OnboardingProgress";
import { BusinessProfileStep } from "../../components/onboarding/BusinessProfileStep";
import { BusinessTypeStep } from "../../components/onboarding/BusinessTypeStep";
import { ServicesStep } from "../../components/onboarding/ServicesStep";
import { SettingsStep } from "../../components/onboarding/SettingsStep";
import { CompletionStep } from "../../components/onboarding/CompletionStep";
import { onboardingService } from "../../services/onboardingService";
import { useAuth } from "../../context/AuthContext";

export const Onboarding = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [step, setStep] = useState(1);
    const [onboardingData, setOnboardingData] = useState(null);
    const [servicesList, setServicesList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        loadOnboardingState();
    }, []);

    const loadOnboardingState = async () => {
        try {
            setLoading(true);
            setError(null);
            const state = await onboardingService.getStatus();
            setOnboardingData(state);

            const stepMap = {
                profile: 1,
                business_type: 2,
                services: 3,
                settings: 4,
                completion: 5,
                completed: 5,
            };
            if (
                state?.organization?.onboardingStep &&
                stepMap[state.organization.onboardingStep]
            ) {
                setStep(stepMap[state.organization.onboardingStep]);
            }
        } catch (err) {
            setError(err.message || "Failed to retrieve onboarding state.");
        } finally {
            setLoading(false);
        }
    };

    const handleProfileSubmit = async (formData) => {
        try {
            setActionLoading(true);
            setError(null);
            const updated = await onboardingService.updateBusiness(formData);
            setOnboardingData(updated);
            setStep(2);
        } catch (err) {
            setError(err.message || "Failed to update business profile.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleBusinessTypeSubmit = async (selectedTradeKey) => {
        try {
            setActionLoading(true);
            setError(null);
            const updated = await onboardingService.updateBusinessType(selectedTradeKey);
            setOnboardingData(updated);

            const svcs = await onboardingService.getServices();
            setServicesList(svcs);
            setStep(3);
        } catch (err) {
            setError(err.message || "Failed to switch industry trade.");
        } finally {
            setActionLoading(false);
        }
    };

    useEffect(() => {
        if (step === 3 && servicesList.length === 0) {
            onboardingService
                .getServices()
                .then(setServicesList)
                .catch((e) => setError(e.message));
        }
    }, [step]);

    const handleServicesSubmit = async (payload) => {
        try {
            setActionLoading(true);
            setError(null);
            const updated = await onboardingService.updateServices(payload);
            setServicesList(updated);
            setStep(4);
        } catch (err) {
            setError(err.message || "Failed to save service customizations.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleSettingsSubmit = async (settingsPayload) => {
        try {
            setActionLoading(true);
            setError(null);
            const updated = await onboardingService.updateSettings(settingsPayload);
            setOnboardingData(updated);
            setStep(5);
        } catch (err) {
            setError(err.message || "Failed to save preferences.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleComplete = async () => {
        try {
            setActionLoading(true);
            setError(null);
            await onboardingService.complete();
            navigate("/dashboard");
        } catch (err) {
            setError(err.message || "Failed to complete onboarding.");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3">
                <Loader size="lg" />
                <p className="text-xs text-slate-500 dark:text-slate-400">Loading your workspace configuration...</p>
            </div>
        );
    }

    return (
        <div className=" mx-auto px-4 pt-6 pb-12">
            <OnboardingProgress currentStep={step} completed={onboardingData?.organization?.onboardingCompleted}/>
            {error && (
                <Alert variant="error" title="Onboarding Notice" onClose={() => setError(null)} className="mb-6 text-left">
                    {" "}
                    {error}{" "}
                </Alert>
            )}
            {onboardingData?.organization?.onboardingCompleted && (
                <Alert variant="info" title="Onboarding Already Completed" className="mb-6 text-left">
                    Your workspace is initialized. You can continue reviewing your settings below or jump straight to the{" "}
                    <button onClick={() => navigate("/dashboard")} className="text-blue-700 dark:text-blue-300 underline font-semibold cursor-pointer">Dashboard</button>.
                </Alert>
            )}
            <Card variant="glass" className="p-4 sm:p-5 border-slate-200 dark:border-slate-800 shadow-2xl">
                {step === 1 && (
                    <BusinessProfileStep initialData={onboardingData} onNext={handleProfileSubmit} loading={actionLoading}/>
                )}
                {step === 2 && (
                    <BusinessTypeStep currentTradeKey={onboardingData?.businessType?.key} onNext={handleBusinessTypeSubmit} onBack={() => setStep(1)} loading={actionLoading}/>
                )}
                {step === 3 && (
                    <ServicesStep services={servicesList} onNext={handleServicesSubmit} onBack={() => setStep(2)} loading={actionLoading}/>
                )}
                {step === 4 && (
                    <SettingsStep initialSettings={onboardingData?.settings} onNext={handleSettingsSubmit} onBack={() => setStep(3)} loading={actionLoading}/>
                )}
                {step === 5 && (
                    <CompletionStep summary={onboardingData} onComplete={handleComplete} loading={actionLoading}/>
                )}
            </Card>
        </div>
    );
};

export default Onboarding;