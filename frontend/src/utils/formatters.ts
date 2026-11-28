export const formatCurrency = (amount: number, currency: string = 'INR'): string => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
    }).format(amount);
};

export const capitalize = (str?: string | null): string => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
};
