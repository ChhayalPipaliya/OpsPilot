export const validateEmail = (email?: string | null): string | null => {
    if (!email || typeof email !== 'string') return 'Email is required';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
        return 'Please enter a valid email address';
    }
    return null;
};

export const validatePhone = (phone?: string | null): string | null => {
    if (!phone || typeof phone !== 'string') return 'Phone number is required';
    const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{7,15}$/;
    if (!phoneRegex.test(phone.trim())) {
        return 'Please enter a valid phone number';
    }
    return null;
};

export const validatePassword = (password?: string | null): string | null => {
    if (!password) return 'Password is required';
    if (password.length < 8) return 'Password must be at least 8 characters long';
    if (!/(?=.*[a-z])/.test(password)) return 'Password must contain at least one lowercase letter';
    if (!/(?=.*[A-Z])/.test(password)) return 'Password must contain at least one uppercase letter';
    if (!/(?=.*\d)/.test(password)) return 'Password must contain at least one number';
    if (!/(?=.*[^A-Za-z0-9])/.test(password)) return 'Password must contain at least one special character';
    return null;
};

export interface PasswordStrength {
    score: number;
    label: string;
    color: string;
    text: string;
    checks: {
        length: boolean;
        hasLower: boolean;
        hasUpper: boolean;
        hasNumber: boolean;
        hasSpecial: boolean;
    };
}

export const evaluatePasswordStrength = (password: string = ''): PasswordStrength => {
    const checks = {
        length: password.length >= 8,
        hasLower: /[a-z]/.test(password),
        hasUpper: /[A-Z]/.test(password),
        hasNumber: /\d/.test(password),
        hasSpecial: /[^A-Za-z0-9]/.test(password),
    };

    let score = 0;
    if (checks.length) score += 1;
    if (checks.hasLower && checks.hasUpper) score += 1;
    if (checks.hasNumber) score += 1;
    if (checks.hasSpecial) score += 1;

    const strengthMap = [
        { label: 'Very Weak', color: 'bg-red-500', text: 'text-red-400' },
        { label: 'Weak', color: 'bg-orange-500', text: 'text-orange-400' },
        { label: 'Fair', color: 'bg-amber-500', text: 'text-amber-400' },
        { label: 'Good', color: 'bg-blue-500', text: 'text-blue-400' },
        { label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-400' },
    ];

    return { score, ...strengthMap[score], checks };
};
