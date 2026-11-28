import React, { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { Badge } from "./Badge";

export interface SectionHeadingProps {
    badge?: ReactNode;
    badgeIcon?: LucideIcon;
    title: ReactNode;
    subtitle?: ReactNode;
    align?: "center" | "left" | "right";
    className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
    badge,
    badgeIcon,
    title,
    subtitle,
    align = "center",
    className = "",
}) => {
    const alignmentStyles: Record<string, string> = {
        center: "text-center mx-auto items-center",
        left: "text-left items-start",
        right: "text-right items-end",
    };

    return (
        <div className={`max-w-3xl flex flex-col ${alignmentStyles[align] || alignmentStyles.center} ${className}`}>
            {badge && (
                <div className="mb-3">
                    <Badge variant="blue" icon={badgeIcon}>
                        {badge}
                    </Badge>
                </div>
            )}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white font-heading">
                {title}
            </h2>
            {subtitle && (
                <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {subtitle}
                </p>
            )}
        </div>
    );
};
