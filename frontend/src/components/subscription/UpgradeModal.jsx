import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Check, ArrowRight, X } from "lucide-react";
import { Button } from "../ui/Button";
import apiClient from "../../services/api";

export const UpgradeModal = ({
  isOpen,
  onClose,
  featureName = "This Feature",
  requiredPlan = "Growth",
  onSuccess,
}) => {
  const navigate = useNavigate();
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const isBusiness = requiredPlan.toLowerCase() === "business";
  const targetPlanKey = isBusiness ? "business" : "growth";
  const targetPrice = isBusiness ? "1,999" : "999";

  const featuresList = isBusiness
    ? [
        "Multi-Branch & Territory Operations",
        "Advanced Workflow Automation Engine",
        "Unlimited / 50 Field Technicians",
        "Up to 25,000 Customers & Assets",
        "API Access & Custom Webhook Integrations",
        "Dedicated 24/7 Priority Manager",
      ]
    : [
        "Live GPS Technician Tracking & Routes",
        "Customer OTP Completion Sign-Off",
        "Automated AMC & Service Reminders",
        "Dynamic Technical Specifications Fields",
        "Up to 10 Field Technicians",
        "5,000 Customers & Equipment Profiles",
      ];

  const handleQuickUpgrade = async () => {
    setUpgrading(true);
    setError(null);
    try {
      await apiClient.post("/subscriptions/change-plan", {
        newPlanKey: targetPlanKey,
        billingInterval: "monthly",
      });
      if (onSuccess) onSuccess();
      onClose();
      window.location.reload();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Failed to upgrade plan",
      );
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-4 sm:p-5 text-slate-900 dark:text-white">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-400 shadow-lg shadow-violet-500/10">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              Plan Feature Restricted
            </span>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {featureName}
            </h2>
          </div>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-200 mb-6">
          This capability is exclusively available on the{" "}
          <span className="text-slate-900 dark:text-white font-semibold">{requiredPlan}</span> plan
          and above. Upgrade your workspace to unlock it immediately.
        </p>
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        <div className="bg-white/70 border border-slate-200 dark:border-slate-800 rounded-xl p-4 mb-6">
          <div className="flex items-baseline justify-between mb-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                Target Tier
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {requiredPlan} Plan
              </h3>
            </div>
            <div className="text-right">
              <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                ₹{targetPrice}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400"> /month</span>
            </div>
          </div>
          <div className="space-y-2">
            {featuresList.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
              >
                <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full sm:w-auto"
            onClick={() => {
              onClose();
              navigate("/settings/subscription");
            }}
          >
            View All Plans
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            loading={upgrading}
            onClick={handleQuickUpgrade}
            iconRight={ArrowRight}
            className="w-full sm:w-auto bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 border-none font-semibold shadow-lg shadow-violet-600/30"
          >
            Upgrade to {requiredPlan}
          </Button>
        </div>
      </div>
    </div>
  );
};
