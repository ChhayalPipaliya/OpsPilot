import React from 'react';

export const Pagination = ({
    currentPage = 1,
    totalPages = 1,
    totalItems = 0,
    pageSize = 10,
    onPageChange,
    className = '',
}) => {
    if (totalPages <= 1 && totalItems <= pageSize) {
        return null;
    }

    const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalItems);

    return (
        <div className={`flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 sm:px-6 mt-4 ${className}`}>
            <div className="flex flex-1 justify-between sm:hidden">
                <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1}
                    className="relative inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    Previous
                </button>
                <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= totalPages}
                    className="relative ml-3 inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    Next
                </button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{startItem}</span> to{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{totalItems}</span> results
                    </p>
                </div>
                <div className="flex items-center space-x-2">
                    <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition shadow-xs"
                    >
                        ← Previous
                    </button>
                    <span className="text-xs text-slate-500 dark:text-slate-400 px-2">Page {currentPage} of {totalPages || 1}</span>
                    <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= totalPages}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition shadow-xs"
                    >
                        Next →
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Pagination;
