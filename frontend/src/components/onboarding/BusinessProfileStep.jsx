import React, { useState } from 'react';
import { Building2, User, Phone, Mail, MapPin, ArrowRight } from 'lucide-react';
import { Input, Button } from '../ui';

export const BusinessProfileStep = ({ initialData, onNext, loading }) => {
    const [formData, setFormData] = useState({
        businessName: initialData?.organization?.businessName || '',
        ownerName: initialData?.owner?.full_name || '',
        phone: initialData?.owner?.phone || '',
        email: initialData?.owner?.email || '',
        address: initialData?.settings?.address_line1 || '',
    });

    const [errors, setErrors] = useState({});

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const newErrors = {};
        if (!formData.businessName.trim()) newErrors.businessName = 'Business name is required';
        if (!formData.ownerName.trim()) newErrors.ownerName = 'Owner name is required';
        if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        onNext(formData);
    };
    return (
        <form onSubmit={handleSubmit} className="space-y-5 text-left">
            <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Step 1: Business Profile</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Confirm your registered business identity and dispatch contact details.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Company / Business Name" name="businessName" value={formData.businessName} onChange={handleChange} error={errors.businessName} icon={Building2} placeholder="e.g. Apex Cooling Solutions" required />
                <Input label="Owner / Managing Director Name" name="ownerName" value={formData.ownerName} onChange={handleChange} error={errors.ownerName} icon={User} placeholder="e.g. Alex Morgan" required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Operations Phone Number" name="phone" value={formData.phone} onChange={handleChange} error={errors.phone} icon={Phone} placeholder="+91 98765 43210" required />
                <Input label="Registered Work Email" name="email" value={formData.email} icon={Mail} disabled helperText="Email is permanently bound to your organization account"/>
            </div>
            <Input label="Business Office / Workshop Address" name="address" value={formData.address} onChange={handleChange} icon={MapPin} placeholder="Unit number, Building name, Street, City"/>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <Button type="submit" variant="primary" size="lg" loading={loading} iconRight={ArrowRight} >Save & Continue</Button>
            </div>
        </form>
    );
};

export default BusinessProfileStep;