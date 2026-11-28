import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import apiClient from "../services/api";

export interface ModalState {
    isOpen: boolean;
    featureKey: string | null;
    featureName: string;
    requiredPlan: string;
}

export interface UseEntitlementsReturn {
    planKey: string;
    planName: string;
    status: string;
    features: Record<string, boolean>;
    limits: Record<string, number>;
    loading: boolean;
    isPlatformAdmin: boolean;
    hasFeature: (featureKey: string) => boolean;
    getLimit: (limitKey: string) => number;
    refreshEntitlements: () => Promise<void>;
    modalState: ModalState;
    openUpgradeModal: (featureKey: string, featureName?: string, requiredPlan?: string) => void;
    closeUpgradeModal: () => void;
}

export const useEntitlements = (): UseEntitlementsReturn => {
    const { user, organization } = useAuth();
    const [planData, setPlanData] = useState<any>(() => organization?.plan || null);
    const [loading, setLoading] = useState<boolean>(false);
    const [modalState, setModalState] = useState<ModalState>({
        isOpen: false,
        featureKey: null,
        featureName: "",
        requiredPlan: "Growth",
    });

    const isPlatformAdmin = Boolean(user?.role === "PLATFORM_ADMIN" || (user as any)?.isPlatformAdmin);

    const refreshEntitlements = useCallback(async () => {
        if (isPlatformAdmin || !user) return;
        setLoading(true);
        try {
            const res: any = await apiClient.get("/subscription/entitlements");
            const data = res?.data?.data || res?.data || res;
            if (data?.planKey || data?.features) {
                setPlanData(data);
            }
        } catch (err) {
            console.error("Failed to refresh entitlements:", err);
        } finally {
            setLoading(false);
        }
    }, [isPlatformAdmin, user]);

    useEffect(() => {
        if (organization?.plan) {
            setPlanData(organization.plan);
        }
    }, [organization?.plan]);

    const planKey = (planData?.planKey || "starter").toLowerCase();
    const planName = planData?.planName || (planKey === "growth" ? "Growth" : planKey === "business" ? "Business" : "Starter");
    const features: Record<string, boolean> = planData?.features || {};
    const limits: Record<string, number> = planData?.limits || {};

    const hasFeature = useCallback(
        (featureKey: string): boolean => {
            if (isPlatformAdmin) return true;
            if (features[featureKey] !== undefined) {
                return !!features[featureKey];
            }
            if (planKey === "business") return true;
            if (planKey === "growth") {
                const growthAllowed = [
                    "live_tracking", "otp_verification", "dynamic_fields",
                    "automated_reminders", "basic_reports", "service_proof",
                    "priority_support", "inventory_enabled", "expenses_enabled", "ratings_enabled"
                ];
                return growthAllowed.includes(featureKey);
            }
            const starterAllowed = ["basic_reports", "service_proof", "ratings_enabled"];
            return starterAllowed.includes(featureKey);
        },
        [isPlatformAdmin, features, planKey]
    );

    const getLimit = useCallback(
        (limitKey: string): number => {
            if (isPlatformAdmin) return Infinity;
            if (limits[limitKey] !== undefined && limits[limitKey] !== null) {
                return limits[limitKey];
            }
            if (planKey === "business") return 50;
            if (planKey === "growth") return 10;
            return 3;
        },
        [isPlatformAdmin, limits, planKey]
    );

    const openUpgradeModal = useCallback((featureKey: string, featureName: string = "This Feature", requiredPlan: string = "Growth") => {
        setModalState({
            isOpen: true,
            featureKey,
            featureName,
            requiredPlan,
        });
    }, []);

    const closeUpgradeModal = useCallback(() => {
        setModalState((prev) => ({ ...prev, isOpen: false }));
    }, []);

    return {
        planKey,
        planName,
        status: planData?.status || "ACTIVE",
        features,
        limits,
        loading,
        isPlatformAdmin,
        hasFeature,
        getLimit,
        refreshEntitlements,
        modalState,
        openUpgradeModal,
        closeUpgradeModal,
    };
};

export default useEntitlements;
