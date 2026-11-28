import React from 'react';

export const DynamicFieldRenderer = ({ field, value, onChange, error, disabled = false, className = '' }) => {
    if (!field) return null;

    const { key, name, field_type, is_required, placeholder, options = [], default_value } = field;
    const currentValue = value !== undefined && value !== null ? value : default_value || '';

    const handleChange = (e) => {
        const val = field_type === 'boolean' ? e.target.checked : e.target.value;
        onChange(key, val);
    };

    const handleMultiSelectToggle = (optionValue) => {
        const currentArray = Array.isArray(currentValue) ? currentValue : [];
        const exists = currentArray.includes(optionValue);
        const newArray = exists ? currentArray.filter((v) => v !== optionValue) : [...currentArray, optionValue];
        onChange(key, newArray);
    };

    const baseInputStyles ='w-full rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-colors placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed';
    return (
        <div className={`space-y-1.5 text-left ${className}`}>
            {field_type !== 'boolean' && (
                <label htmlFor={`field-${key}`} className="block text-xs font-medium text-slate-700 dark:text-slate-200 tracking-wide">{name} {is_required && <span className="text-red-700 dark:text-red-300">*</span>}</label>
            )}
            {field_type === 'select' && (
                <div className="relative">
                    <select id={`field-${key}`} name={key} value={currentValue} onChange={handleChange} disabled={disabled} className={`${baseInputStyles} cursor-pointer`}>
                        <option value="" disabled className="text-slate-500 dark:text-slate-400">{placeholder || `Select ${name}...`}</option>
                        {(Array.isArray(options) ? options : []).map((opt) => {
                            const optVal = typeof opt === 'object' ? opt.value || opt.label : opt;
                            const optLabel = typeof opt === 'object' ? opt.label || opt.value : opt;
                            return (
                                <option key={optVal} value={optVal} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">{optLabel}</option>
                            );
                        })}
                    </select>
                </div>
            )}
            {field_type === 'multi_select' && (
                <div className="flex flex-wrap gap-2 pt-1">
                    {(Array.isArray(options) ? options : []).map((opt) => {
                        const optVal = typeof opt === 'object' ? opt.value || opt.label : opt;
                        const isSelected = Array.isArray(currentValue) && currentValue.includes(optVal);
                        return (
                            <button key={optVal} type="button" disabled={disabled} onClick={() => handleMultiSelectToggle(optVal)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${isSelected
                                        ? 'bg-blue-50 dark:bg-blue-600/20 border-blue-500 text-blue-700 dark:text-blue-300' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                            >
                                {optVal}
                            </button>
                        );
                    })}
                </div>
            )}
            {field_type === 'textarea' && (
                <textarea id={`field-${key}`} name={key} value={currentValue} onChange={handleChange} disabled={disabled} placeholder={placeholder || `Enter ${name}...`} rows={3} className={`${baseInputStyles} resize-y`}/>
            )}
            {field_type === 'boolean' && (
                <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                    <input id={`field-${key}`} type="checkbox" name={key} checked={!!currentValue} onChange={handleChange} disabled={disabled} className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 bg-white text-blue-600 focus:ring-blue-500 focus:ring-offset-white cursor-pointer"/>
                    <span className="font-medium">{name} {is_required && <span className="text-red-700 dark:text-red-300">*</span>}</span>
                </label>
            )}
            {(field_type === 'number' || field_type === 'decimal') && (
                <input id={`field-${key}`} type="number" step={field_type === 'decimal' ? '0.01' : '1'} name={key} value={currentValue} onChange={handleChange} disabled={disabled} placeholder={placeholder || '0'} className={baseInputStyles}/>
            )}
            {field_type === 'date' && (
                <input id={`field-${key}`} type="date" name={key} value={currentValue} onChange={handleChange} disabled={disabled} className={baseInputStyles}/>
            )}
            {field_type === 'datetime' && (
                <input id={`field-${key}`} type="datetime-local" name={key} value={currentValue} onChange={handleChange} disabled={disabled} className={baseInputStyles}/>
            )}
            {field_type === 'phone' && (
                <input id={`field-${key}`} type="tel" name={key} value={currentValue} onChange={handleChange} disabled={disabled} placeholder={placeholder || '+91 98765 43210'} className={baseInputStyles}/>
            )}
            {field_type === 'email' && (
                <input id={`field-${key}`} type="email" name={key} value={currentValue} onChange={handleChange} disabled={disabled} placeholder={placeholder || 'client@example.com'} className={baseInputStyles}/>
            )}
            {field_type === 'text' && (
                <input id={`field-${key}`} type="text" name={key} value={currentValue} onChange={handleChange} disabled={disabled} placeholder={placeholder || `Enter ${name}...`} className={baseInputStyles}/>
            )}
            {error && <p className="text-[11px] text-red-700 dark:text-red-300 mt-1">{error}</p>}
        </div>
    );
};

export default DynamicFieldRenderer;