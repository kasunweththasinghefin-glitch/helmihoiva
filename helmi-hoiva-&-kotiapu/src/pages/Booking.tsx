import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../hooks/useLanguage';
import { useAuth } from '../hooks/useAuth';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, LogIn, Loader2 } from 'lucide-react';
import { jsPDF } from 'jspdf';

interface BookingForm {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  area: string;
  serviceType: string;
  hours: number;
  frequency: string;
  preferredDate: string;
  preferredTime: string;
  notes?: string;
  languagePreference: string;
  totalPrice?: number;
}

const Booking: React.FC = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [submitted, setSubmitted] = useState(false);
  const [lastBooking, setLastBooking] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().split('T')[0];

  const bookingSchema = z.object({
    fullName: z.string().min(2, language === 'fi' ? "Nimi on pakollinen" : "Name is required"),
    phone: z.string().min(5, language === 'fi' ? "Puhelinnumero (WhatsApp) on pakollinen" : "Phone number (WhatsApp) is required"),
    email: z.string().email(language === 'fi' ? "Virheellinen sähköposti" : "Invalid email"),
    address: z.string().min(5, language === 'fi' ? "Osoite on pakollinen" : "Address is required"),
    area: z.string().min(1, language === 'fi' ? "Valitse alue" : "Select an area"),
    serviceType: z.string().min(1, language === 'fi' ? "Valitse palvelu" : "Select a service"),
    hours: z.number().min(1, language === 'fi' ? "Vähintään 1 tunti" : "Minimum 1 hour"),
    frequency: z.string().min(1, language === 'fi' ? "Valitse tiheys" : "Select frequency"),
    preferredDate: z.string().min(1, language === 'fi' ? "Valitse päivämäärä" : "Select a date")
      .refine((date) => date >= today, {
        message: language === 'fi' ? "Päivämäärä ei voi olla menneisyydessä" : "Date cannot be in the past"
      }),
    preferredTime: z.string().min(1, language === 'fi' ? "Valitse kellonaika" : "Select a time"),
    notes: z.string().optional(),
    languagePreference: z.string(),
    totalPrice: z.number().optional(),
  });

  const { register, handleSubmit, formState: { errors }, reset, watch, setValue } = useForm<BookingForm>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      languagePreference: language,
      hours: 1,
      frequency: 'once',
      fullName: user?.displayName || '',
      email: user?.email || '',
    }
  });

  useEffect(() => {
    if (user) {
      setValue('fullName', user.displayName || '');
      setValue('email', user.email || '');
    }
  }, [user, setValue]);

  const selectedService = watch('serviceType');
  const hours = watch('hours');

  const calculatePrice = () => {
    const h = Number(hours) || 0;
    if (selectedService === 'cleaning' || selectedService === 'office_cleaning') {
      return h * 35;
    } else if (selectedService === 'caregiving') {
      return h * 40;
    } else if (selectedService === 'window_cleaning') {
      return h * 35;
    }
    return 0;
  };

  const totalPrice = calculatePrice();

  const handleGoogleLogin = async () => {
    setLoginLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login error:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setError(t.home.popupClosed);
      } else {
        setError(t.home.loginError || (language === 'fi' ? "Kirjautuminen epäonnistui" : "Login failed"));
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const onSubmit = async (data: BookingForm) => {
    console.log("Form submitted:", data);
    setLoading(true);
    setError(null);
    
    const collectionName = 'bookings';
    try {
      const docRef = await addDoc(collection(db, collectionName), {
        ...data,
        userId: user?.uid || null,
        totalPrice,
        status: 'pending',
        paymentStatus: 'pending',
        createdAt: serverTimestamp(),
      });
      
      console.log("Firestore success! Document ID:", docRef.id);
      setLastBooking({ ...data, id: docRef.id, totalPrice });
      setSubmitted(true);
      reset();
    } catch (err: any) {
      console.error("Firestore error details:", err);
      console.error("Error code:", err.code);
      console.error("Error message:", err.message);
      
      setError(err.message || "Unknown error occurred");
      
      try {
        handleFirestoreError(err, OperationType.WRITE, collectionName);
      } catch (wrappedError) {
        // Error already logged by handleFirestoreError
      }
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white p-12 rounded-3xl shadow-xl border border-gray-100"
        >
          <CheckCircle2 className="w-20 h-20 text-green-500 mx-auto mb-6" />
          <h2 className="text-3xl font-bold text-gray-900 mb-4">{t.common.success}</h2>
          <p className="text-lg text-gray-600 mb-8">{t.booking.confirmation}</p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => navigate('/')}
              className="px-8 py-3 bg-blue-600 text-white rounded-full font-bold hover:bg-blue-700 transition-all shadow-lg"
            >
              {t.common.home}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 md:p-12 rounded-3xl shadow-xl border border-gray-100 text-center"
        >
          <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-8">
            <LogIn className="w-10 h-10 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            {t.booking.loginRequired}
          </h2>
          <p className="text-gray-600 mb-8">
            {t.booking.loginSubtitle}
          </p>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl flex items-center space-x-3 text-sm font-medium border border-red-100"
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>
          
          <button 
            onClick={handleGoogleLogin}
            disabled={loginLoading}
            className="w-full py-4 bg-white border border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 transition-all flex items-center justify-center shadow-sm disabled:opacity-50"
          >
            {loginLoading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <>
                <img 
                  src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                  alt="Google" 
                  className="w-6 h-6 mr-3"
                />
                {t.login.googleSignIn}
              </>
            )}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="bg-white p-8 md:p-12 rounded-3xl shadow-xl border border-gray-100">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 text-center">{t.booking.title}</h1>
        <p className="text-blue-600 font-medium text-center mb-8">{t.booking.priceInfo}</p>
        
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center text-red-700 text-sm"
              >
                <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.fullName}</label>
              <input 
                {...register('fullName')}
                placeholder={t.booking.placeholderName}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
              {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.phone}</label>
              <input 
                {...register('phone')}
                placeholder={t.booking.placeholderPhone}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
              {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.email}</label>
              <input 
                {...register('email')}
                placeholder={t.booking.placeholderEmail}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.area}</label>
              <select 
                {...register('area')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              >
                <option value="">{t.booking.select}</option>
                <option value="helsinki">{t.booking.areas.helsinki}</option>
                <option value="vantaa">{t.booking.areas.vantaa}</option>
                <option value="espoo">{t.booking.areas.espoo}</option>
              </select>
              {errors.area && <p className="text-red-500 text-xs mt-1">{errors.area.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.address}</label>
            <input 
              {...register('address')}
              placeholder={t.booking.placeholderAddress}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            />
            {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address.message}</p>}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.serviceType}</label>
              <select 
                {...register('serviceType')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              >
                <option value="">{t.booking.select}</option>
                <option value="cleaning">{t.booking.services.cleaning}</option>
                <option value="office_cleaning">{t.booking.services.office_cleaning}</option>
                <option value="caregiving">{t.booking.services.caregiving}</option>
                <option value="window_cleaning">{t.booking.services.window_cleaning}</option>
              </select>
              {errors.serviceType && <p className="text-red-500 text-xs mt-1">{errors.serviceType.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.hours}</label>
              <select 
                {...register('hours', { valueAsNumber: true })}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              >
                {[...Array(23)].map((_, i) => {
                  const val = 1 + i * 0.5;
                  return (
                    <option key={val} value={val}>
                      {val} {language === 'fi' ? 'tuntia' : 'hours'}
                    </option>
                  );
                })}
              </select>
              {errors.hours && <p className="text-red-500 text-xs mt-1">{errors.hours.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.frequency}</label>
            <select 
              {...register('frequency')}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            >
              <option value="once">{t.booking.frequencies.once}</option>
              <option value="weekly">{t.booking.frequencies.weekly}</option>
              <option value="biweekly">{t.booking.frequencies.biweekly}</option>
              <option value="monthly">{t.booking.frequencies.monthly}</option>
            </select>
            {errors.frequency && <p className="text-red-500 text-xs mt-1">{errors.frequency.message}</p>}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.date}</label>
              <input 
                type="date"
                min={today}
                {...register('preferredDate')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              />
              {errors.preferredDate && <p className="text-red-500 text-xs mt-1">{errors.preferredDate.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.time}</label>
              <select 
                {...register('preferredTime')}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              >
                <option value="">{t.booking.select}</option>
                {Array.from({ length: 27 }).map((_, i) => {
                  const hour = Math.floor(i / 2) + 5; // Start from 05:00
                  const minute = (i % 2) * 30;
                  const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
                  return (
                    <option key={timeStr} value={timeStr}>
                      {timeStr}
                    </option>
                  );
                })}
              </select>
              {errors.preferredTime && <p className="text-red-500 text-xs mt-1">{errors.preferredTime.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">{t.booking.notes}</label>
            <textarea 
              {...register('notes')}
              placeholder={t.booking.placeholderNotes}
              rows={4}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
            ></textarea>
          </div>

          {totalPrice > 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-6 bg-blue-50 rounded-2xl border border-blue-100 space-y-2"
            >
              <div className="flex justify-between items-center">
                <span className="text-blue-800 font-bold text-lg">{t.booking.totalPrice}</span>
                <span className="text-blue-600 font-black text-3xl">{totalPrice.toFixed(2)} €</span>
              </div>
              
              {(selectedService === 'cleaning' || selectedService === 'window_cleaning') && (
                <div className="flex justify-between items-center pt-2 border-t border-blue-200/50">
                  <span className="text-blue-700 text-sm font-medium">{t.booking.afterDeduction}</span>
                  <span className="text-blue-600 font-bold text-xl">{(totalPrice * 0.65).toFixed(2)} €</span>
                </div>
              )}
            </motion.div>
          )}

          <button 
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg disabled:opacity-50"
          >
            {loading ? t.common.loading : t.booking.submit}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Booking;
