import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useAuth } from '../hooks/useAuth';
import { doc, getDoc, setDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User, Clock, Calendar, Languages, Save, Upload, Check, AlertCircle, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { processRecurringBookings } from '../utils/recurringBookings';

const StaffDashboard: React.FC = () => {
  const { t, language } = useLanguage();
  const { profile, loading: authLoading } = useAuth();
  const [staffProfile, setStaffProfile] = useState<any>(null);
  const [assignedBookings, setAssignedBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const processingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  useEffect(() => {
    if (authLoading) return;
    if (!profile) {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      const docRef = doc(db, 'staffProfiles', profile.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setStaffProfile(docSnap.data());
      } else {
        setStaffProfile({
          uid: profile.uid,
          displayName: profile.displayName,
          experience: '',
          finnishSkill: 'basic',
          availability: '',
          photoUrl: ''
        });
      }
    };

    const q = query(collection(db, 'bookings'), where('assignedStaffId', '==', profile.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAssignedBookings(data);
      processRecurringBookings(data, processingRef);
    });

    fetchProfile().then(() => setLoading(false));
    return () => unsubscribe();
  }, [profile]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (!profile) return;
    setSaving(true);
    try {
      await setDoc(doc(db, 'staffProfiles', profile.uid), staffProfile);
      setStatusMessage({ type: 'success', text: t.common.success });
      setIsEditing(false);
    } catch (error) {
      console.error(error);
      setStatusMessage({ type: 'error', text: t.common.error });
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isEditing) return;
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    // Check file size (limit to 1MB for Firestore document limit)
    if (file.size > 1024 * 1024) {
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuva on liian suuri (max 1MB)" : "Image is too large (max 1MB)" });
      return;
    }

    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        setStaffProfile({ ...staffProfile, photoUrl: reader.result as string });
      };
      reader.onerror = () => {
        console.error("Error reading file");
        setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuvan luku epäonnistui" : "Failed to read image" });
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuvan käsittely epäonnistui" : "Image processing failed" });
    }
  };

  const handleComplete = async (bookingId: string) => {
    try {
      await setDoc(doc(db, 'bookings', bookingId), { status: 'completed' }, { merge: true });
      setStatusMessage({ type: 'success', text: language === 'fi' ? 'Varaus merkitty valmiiksi' : 'Booking marked as completed' });
    } catch (error) {
      console.error(error);
      setStatusMessage({ type: 'error', text: t.common.error });
    }
  };

  const getStaffSalaryRate = (serviceType: string) => {
    switch (serviceType) {
      case 'caregiving': return 13.50;
      case 'window_cleaning': return 13.00;
      default: return 10.70;
    }
  };

  const totalEarnings = assignedBookings
    .filter(b => b.status === 'completed' && b.staffPaymentStatus === 'paid')
    .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);

  const totalPending = assignedBookings
    .filter(b => b.status === 'completed' && b.staffPaymentStatus !== 'paid')
    .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);

  if (loading || authLoading) return <div className="p-12 text-center">{t.common.loading}</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      {/* Status Messages */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-0 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl font-bold text-white flex items-center space-x-2 ${
              statusMessage.type === 'success' ? 'bg-green-600' : 'bg-red-600'
            }`}
          >
            {statusMessage.type === 'success' ? <Check className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid lg:grid-cols-3 gap-12">
        
        {/* Profile Section */}
        <div className="lg:col-span-1">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100">
            <div className="text-center mb-8">
              <div className="relative inline-block">
                <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-100 mx-auto border-4 border-white shadow-lg">
                  {staffProfile.photoUrl ? (
                    <img src={staffProfile.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-full h-full p-6 text-gray-400" />
                  )}
                </div>
                {isEditing && (
                  <label className="absolute bottom-0 right-0 bg-blue-600 p-2 rounded-full text-white cursor-pointer shadow-lg hover:bg-blue-700 transition-all">
                    <Upload className="w-4 h-4" />
                    <input type="file" className="hidden" onChange={handleImageUpload} accept="image/*" />
                  </label>
                )}
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mt-4">{staffProfile.displayName}</h2>
              <p className="text-blue-600 font-medium">{t.common.staff}</p>
            </div>

            <form onSubmit={handleSave} className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">{t.dashboard.experience}</label>
                {isEditing ? (
                  <textarea 
                    value={staffProfile.experience}
                    onChange={e => setStaffProfile({...staffProfile, experience: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                    rows={3}
                  />
                ) : (
                  <p className="text-gray-600 text-sm bg-gray-50 p-4 rounded-xl italic">
                    {staffProfile.experience || (language === 'fi' ? 'Ei kokemusta lisätty' : 'No experience added')}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">{t.dashboard.finnishSkill}</label>
                {isEditing ? (
                  <select 
                    value={staffProfile.finnishSkill || 'basic'}
                    onChange={e => setStaffProfile({...staffProfile, finnishSkill: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                  >
                    <option value="basic">{t.dashboard.skillLevels.basic}</option>
                    <option value="intermediate">{t.dashboard.skillLevels.intermediate}</option>
                    <option value="fluent">{t.dashboard.skillLevels.fluent}</option>
                    <option value="native">{t.dashboard.skillLevels.native}</option>
                  </select>
                ) : (
                  <p className="text-gray-900 font-medium">
                    {t.dashboard.skillLevels[staffProfile.finnishSkill as keyof typeof t.dashboard.skillLevels] || staffProfile.finnishSkill}
                  </p>
                )}
              </div>
              
              {isEditing ? (
                <div className="flex space-x-3">
                  <button 
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="flex-1 py-4 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-all"
                  >
                    {t.common.cancel}
                  </button>
                  <button 
                    type="submit"
                    disabled={saving}
                    className="flex-2 py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center"
                  >
                    <Save className="w-5 h-5 mr-2" />
                    {saving ? t.common.loading : t.common.save}
                  </button>
                </div>
              ) : (
                <button 
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="w-full py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center"
                >
                  <Languages className="w-5 h-5 mr-2" />
                  {language === 'fi' ? 'Muokkaa profiilia' : 'Edit Profile'}
                </button>
              )}
            </form>

            <div className="mt-8 pt-8 border-t border-gray-100 space-y-4">
              <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                <p className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">{t.dashboard.totalEarnings}</p>
                <p className="text-3xl font-black text-blue-700">{totalEarnings.toFixed(2)} €</p>
                <p className="text-[10px] text-blue-500 mt-2 italic">
                  {language === 'fi' ? 'Palkka määräytyy palvelun mukaan' : 'Salary depends on service type'}
                </p>
              </div>
              
              {totalPending > 0 && (
                <div className="bg-yellow-50 p-6 rounded-2xl border border-yellow-100">
                  <p className="text-xs font-bold text-yellow-600 uppercase tracking-wider mb-1">
                    {language === 'fi' ? 'Odottaa maksua' : 'Pending Payment'}
                  </p>
                  <p className="text-2xl font-black text-yellow-700">{totalPending.toFixed(2)} €</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Assigned Bookings */}
        <div className="lg:col-span-2">
          <h2 className="text-2xl font-bold text-gray-900 mb-8 flex items-center">
            <Calendar className="w-6 h-6 mr-2 text-blue-600" />
            {t.dashboard.bookings}
          </h2>
          
          <div className="grid gap-6">
            {assignedBookings.length === 0 ? (
              <div className="bg-white p-12 rounded-3xl text-center border border-dashed border-gray-300 text-gray-500">
                {t.dashboard.noAssignedBookings}
              </div>
            ) : (
              assignedBookings.map(booking => (
                <div key={booking.id} className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">{booking.fullName}</h3>
                      {booking.serviceType !== 'discussion' && (
                        <p className="text-gray-500">
                          {booking.area ? `${t.booking.areas[booking.area as keyof typeof t.booking.areas] || booking.area}, ` : ''}
                          {booking.address}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="block px-4 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-bold mb-2">
                        {booking.preferredDate} klo {booking.preferredTime}
                      </span>
                      {(booking.staffSalary || booking.hours) && (
                        <div className={`${booking.staffPaymentStatus === 'paid' ? 'bg-green-50 border-green-100' : 'bg-yellow-50 border-yellow-100'} p-3 rounded-xl border`}>
                          <p className={`text-[10px] font-bold ${booking.staffPaymentStatus === 'paid' ? 'text-green-600' : 'text-yellow-600'} uppercase tracking-wider mb-1`}>
                            {booking.staffPaymentStatus === 'paid' ? t.dashboard.salary : t.dashboard.pendingPayment}
                          </p>
                          <p className={`text-xl font-black ${booking.staffPaymentStatus === 'paid' ? 'text-green-700' : 'text-yellow-700'}`}>
                            {(Number(booking.staffSalary) || (Number(booking.hours) * getStaffSalaryRate(booking.serviceType))).toFixed(2)} €
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-gray-100">
                    <div className="space-y-4">
                      <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.phone}</p>
                        <p className="text-sm font-bold text-gray-900">{booking.phone}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.email}</p>
                        <p className="text-sm font-bold text-gray-900">{booking.email}</p>
                      </div>
                      {booking.serviceType !== 'discussion' && (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.hours}</p>
                          <p className="text-sm font-bold text-gray-900">{booking.hours} h</p>
                        </div>
                      )}
                    </div>
                    <div className="space-y-4">
                      <div className="flex items-center text-gray-600">
                        <Clock className="w-4 h-4 mr-2" />
                        <span className="text-sm font-medium">
                          {t.booking.services[booking.serviceType as keyof typeof t.booking.services] || booking.serviceType}
                        </span>
                      </div>
                      {booking.notes && (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">{t.booking.notes}</p>
                          <div className="bg-gray-50 p-4 rounded-xl text-sm italic text-gray-600">
                            "{booking.notes}"
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  {booking.status === 'completed' ? (
                    <div className="w-full mt-6 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl flex items-center justify-center border border-gray-200">
                      <Check className="w-5 h-5 mr-2" />
                      {language === 'fi' ? 'Valmis' : 'Completed'}
                    </div>
                  ) : (
                    <button
                      onClick={() => handleComplete(booking.id)}
                      className="w-full mt-6 py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-all flex items-center justify-center"
                    >
                      <Check className="w-5 h-5 mr-2" />
                      {t.dashboard.complete}
                    </button>
                  )}
                  {booking.review && (
                    <div className="mt-4 p-4 bg-yellow-50 rounded-xl border border-yellow-100">
                      <p className="text-xs font-bold text-yellow-700 uppercase tracking-wider mb-2">
                        {language === 'fi' ? 'Asiakkaan arvostelu' : 'Customer Review'}
                      </p>
                      <div className="flex items-center mb-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star 
                            key={star} 
                            className={`w-4 h-4 ${star <= booking.review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-200'}`} 
                          />
                        ))}
                      </div>
                      <p className="text-sm text-gray-700 italic">"{booking.review.comment}"</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default StaffDashboard;
