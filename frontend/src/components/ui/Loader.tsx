import React from 'react';
import { Loader2 } from 'lucide-react';

export type LoaderSize = 'sm' | 'md' | 'lg';

export interface LoaderProps {
    size?: LoaderSize;
    text?: string;
    className?: string;
}

export const Loader: React.FC<LoaderProps> = ({ size = 'md', text = 'Loading...', className = '' }) => {
    const sizeMap: Record<LoaderSize, string> = {
        sm: 'w-4 h-4',
        md: 'w-6 h-6',
        lg: 'w-10 h-10',
    };

    return (
        <div className={`flex flex-col items-center justify-center gap-2.5 p-6 text-slate-500 ${className}`}>
            <Loader2 className={`${sizeMap[size] || sizeMap.md} animate-spin text-blue-600`} />
            {text && <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">{text}</p>}
        </div>
    );
};
