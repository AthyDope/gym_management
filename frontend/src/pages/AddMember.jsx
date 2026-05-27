import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { add, format } from 'date-fns';
import { UploadCloud, Calendar, User, Phone, Mail, MapPin, Shield, CreditCard } from 'lucide-react';
import { addMember, uploadPhoto } from '../services/api';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { motion } from 'framer-motion';
import { Badge } from '../components/ui/Badge';

const FormSection = ({ title, subtitle, icon: Icon, children, delay = 0 }) => (
  <Card animate delay={delay}>
    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border">
      <div className="p-2 bg-primary/10 rounded-xl">
        <Icon size={20} className="text-primary" />
      </div>
      <div>
        <h2 className="text-base font-semibold text-textPrimary">{title}</h2>
        {subtitle && <p className="text-xs text-textSecondary mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {children}
  </Card>
);

const selectClass = "w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all";

export default function AddMember() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: {
      joining_date: format(new Date(), 'yyyy-MM-dd'),
      duration_months: 1,
      gender: 'Male',
      membership_plan: 'Standard',
      payment_method: 'Card',
      payment_status: 'Paid',
    }
  });

  const duration_months = watch('duration_months');
  const joining_date = watch('joining_date');

  const expiryDatePreview = joining_date && duration_months
    ? format(add(new Date(joining_date), { months: parseInt(duration_months) }), 'MMM dd, yyyy')
    : '--';

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      let photoUrl = null;
      if (selectedFile) {
        const uploadRes = await uploadPhoto(selectedFile);
        photoUrl = uploadRes.url;
      }
      const payload = {
        ...data,
        age: parseInt(data.age) || null,
        duration_months: parseInt(data.duration_months),
        profile_photo: photoUrl,
      };
      await addMember(payload);
      toast.success('Member enrolled successfully!');
      navigate('/members');
    } catch (error) {
      console.error(error);
      toast.error('Failed to enroll member. Please check details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-12">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="text-2xl font-bold text-textPrimary">Add New Member</h1>
        <p className="text-textSecondary mt-1">Enroll a new member into the GymFlow system.</p>
      </motion.div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

        {/* Profile Photo */}
        <Card animate delay={0.05}>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative group">
              <div className="h-24 w-24 rounded-2xl bg-background border-2 border-dashed border-border flex flex-col items-center justify-center overflow-hidden cursor-pointer group-hover:border-primary transition-colors">
                {photoPreview ? (
                  <img src={photoPreview} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-textSecondary group-hover:text-primary transition-colors">
                    <UploadCloud size={28} />
                    <span className="text-xs font-medium">Upload</span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={handleFileChange}
                />
              </div>
            </div>
            <div>
              <h3 className="text-base font-semibold text-textPrimary">Profile Photo</h3>
              <p className="text-sm text-textSecondary mb-3 mt-1">Upload a clear photo (optional, max 5MB)</p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary font-medium rounded-xl cursor-pointer hover:bg-primary/20 transition-colors text-sm">
                <UploadCloud size={16} /> Choose File
                <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              </label>
            </div>
          </div>
        </Card>

        {/* Personal Details */}
        <FormSection title="Personal Details" subtitle="Member's basic contact information" icon={User} delay={0.1}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Input
              label="Full Name *"
              placeholder="e.g. John Doe"
              error={errors.full_name?.message}
              {...register("full_name", { required: "Name is required" })}
            />
            <Input
              label="Phone Number *"
              placeholder="e.g. +91 9876543210"
              error={errors.phone_number?.message}
              icon={Phone}
              {...register("phone_number", { required: "Phone is required", pattern: { value: /^[0-9-+]{8,15}$/, message: "Invalid phone" } })}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="e.g. john@example.com"
              error={errors.email?.message}
              icon={Mail}
              {...register("email", { pattern: { value: /^\S+@\S+$/i, message: "Invalid email" } })}
            />
            <Input
              label="Age"
              type="number"
              placeholder="e.g. 25"
              error={errors.age?.message}
              {...register("age", { min: { value: 10, message: "Must be older than 10" } })}
            />
            <div>
              <label className="block text-sm font-medium text-textSecondary mb-1.5">Gender</label>
              <select {...register("gender")} className={selectClass}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <Input
              label="Emergency Contact"
              placeholder="e.g. +91 9876543210"
              icon={Shield}
              {...register("emergency_contact")}
            />
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-textSecondary mb-1.5">Address</label>
              <textarea
                {...register("address")}
                rows="3"
                placeholder="Member's full address..."
                className="w-full px-4 py-2.5 bg-white border border-border rounded-xl text-sm text-textPrimary placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
              />
            </div>
          </div>
        </FormSection>

        {/* Membership Details */}
        <FormSection title="Membership Details" subtitle="Plan, duration, and payment configuration" icon={CreditCard} delay={0.15}>
          <div className="flex items-center justify-between mb-5">
            <p className="text-sm text-textSecondary">Calculated Expiry Date:</p>
            <Badge variant="info" className="text-sm font-bold px-4 py-1.5">{expiryDatePreview}</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Input
              label="Joining Date *"
              type="date"
              icon={Calendar}
              error={errors.joining_date?.message}
              {...register("joining_date", { required: "Required" })}
            />
            <div>
              <label className="block text-sm font-medium text-textSecondary mb-1.5">Duration *</label>
              <select {...register("duration_months")} className={selectClass}>
                <option value={1}>1 Month</option>
                <option value={3}>3 Months</option>
                <option value={6}>6 Months</option>
                <option value={12}>1 Year</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-textSecondary mb-1.5">Membership Plan</label>
              <select {...register("membership_plan")} className={selectClass}>
                <option value="Basic">Basic</option>
                <option value="Standard">Standard</option>
                <option value="Premium">Premium</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-textSecondary mb-1.5">Payment Method</label>
              <select {...register("payment_method")} className={selectClass}>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>
        </FormSection>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/members')}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={isSubmitting}
            size="lg"
          >
            Enroll Member
          </Button>
        </div>
      </form>
    </div>
  );
}
