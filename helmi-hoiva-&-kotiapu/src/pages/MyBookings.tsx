import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useAuth } from '../hooks/useAuth';
import { collection, query, where, onSnapshot, orderBy, updateDoc, doc, serverTimestamp, or } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Clock, MapPin, Tag, Info, CheckCircle2, Clock3, AlertCircle, Phone, Star, Send, Loader2, LogIn, User, CreditCard } from 'lucide-react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { processRecurringBookings } from '../utils/recurringBookings';

const MyBookings: React.FC = () => {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const processingRef = useRef<Set<string>>(new Set());

  const getDueDate = (preferredDateStr: string) => {
    if (!preferredDateStr) return '';
    try {
      const dateParts = preferredDateStr.split('-');
      if (dateParts.length !== 3) return preferredDateStr;
      const year = parseInt(dateParts[0], 10);
      const month = parseInt(dateParts[1], 10) - 1;
      const day = parseInt(dateParts[2], 10);
      const workDate = new Date(year, month, day);
      const dueDate = new Date(workDate.getTime() + 14 * 24 * 60 * 60 * 1000);
      return dueDate.toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-US');
    } catch (e) {
      console.error(e);
      return preferredDateStr;
    }
  };

  const isPlaceholderAddress = (addr: string | undefined | null) => {
    if (!addr) return true;
    const clean = addr.trim().toLowerCase().replace(/[\s,\n\r/]/g, '');
    return ['na', 'nana', '0', 'nana0', 'naesittelykeskustelu', 'na(esittelykeskustelu)', ''].includes(clean);
  };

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

  useEffect(() => {
    if (!user) return;

    const normalizedEmail = user.email?.toLowerCase();
    const unsubscribeBookings = onSnapshot(query(
      collection(db, 'bookings'),
      or(
        where('userId', '==', user.uid),
        where('email', '==', normalizedEmail)
      ),
      orderBy('createdAt', 'desc')
    ), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setBookings(data);
      setLoading(false);
      processRecurringBookings(data, processingRef);
    }, (error) => {
      console.error("Error fetching my bookings:", error);
      setLoading(false);
    });

    return () => {
      unsubscribeBookings();
    };
  }, [user]);

  const handleReviewSubmit = async (booking: any) => {
    if (!rating) return;
    setSubmittingReview(true);
    try {
      const reviewData = {
        rating,
        comment,
        createdAt: new Date().toISOString()
      };

      // 1. Update the booking record
      await updateDoc(doc(db, 'bookings', booking.id), {
        review: reviewData
      });

      setReviewingId(null);
      setRating(5);
      setComment('');
    } catch (error) {
      console.error("Error submitting review:", error);
    } finally {
      setSubmittingReview(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'accepted': return 'bg-green-100 text-green-700 border-green-200';
      case 'assigned': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'completed': return 'bg-green-100 text-green-700 border-green-200';
      case 'cancelled': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock3 className="w-4 h-4" />;
      case 'accepted': return <CheckCircle2 className="w-4 h-4" />;
      case 'assigned': return <Calendar className="w-4 h-4" />;
      case 'completed': return <CheckCircle2 className="w-4 h-4" />;
      case 'cancelled': return <AlertCircle className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };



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
            {language === 'fi' 
              ? "Sinun on kirjauduttava sisään Google-tililläsi nähdäksesi varauksesi." 
              : "You must sign in with your Google account to view your bookings."}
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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-500 font-medium">{t.common.loading}</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t.common.myBookings}</h1>
          <p className="text-gray-500 mt-1">{language === 'fi' ? 'Hallitse ja seuraa varauksiasi' : 'Manage and track your bookings'}</p>
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Calendar className="w-10 h-10 text-gray-300" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">{language === 'fi' ? 'Ei varauksia vielä' : 'No bookings yet'}</h2>
          <p className="text-gray-500 mb-8 max-w-md mx-auto">
            {language === 'fi' 
              ? 'Et ole vielä tehnyt yhtään varausta. Aloita varaamalla ensimmäinen palvelusi!' 
              : "You haven't made any bookings yet. Start by booking your first service!"}
          </p>
          <a 
            href="/booking" 
            className="inline-flex items-center px-8 py-3 bg-blue-600 text-white rounded-full font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
          >
            {t.common.bookNow}
          </a>
        </div>
      ) : (
        <div className="grid gap-6">
          <AnimatePresence mode="popLayout">
            {bookings.map((booking) => (
              <motion.div
                key={booking.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:border-blue-100 transition-all group"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="flex-1 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(booking.status)}`}>
                        {getStatusIcon(booking.status)}
                        <span className="uppercase tracking-wider">
                          {language === 'fi' 
                            ? (booking.status === 'pending' ? 'Odottaa' : booking.status === 'accepted' ? 'Hyväksytty' : booking.status === 'assigned' ? 'Vahvistettu' : booking.status === 'completed' ? 'Valmis' : 'Peruttu')
                            : booking.status.toUpperCase()}
                        </span>
                      </span>
                      <span className="text-sm text-gray-400 font-medium">
                        ID: {booking.id.slice(-6).toUpperCase()}
                      </span>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="flex items-start space-x-3">
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                          <Tag className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.serviceType}</p>
                          <p className="text-sm font-bold text-gray-900">{t.booking.services[booking.serviceType as keyof typeof t.booking.services] || booking.serviceType}</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.date}</p>
                          <p className="text-sm font-bold text-gray-900">{booking.preferredDate}</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3">
                        <div className="p-2 bg-orange-50 rounded-lg text-orange-600">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.time}</p>
                          <p className="text-sm font-bold text-gray-900">{booking.preferredTime}</p>
                        </div>
                      </div>

                      {booking.serviceType !== 'discussion' && !isPlaceholderAddress(booking.address) && (
                        <div className="flex items-start space-x-3">
                          <div className="p-2 bg-green-50 rounded-lg text-green-600">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.address}</p>
                            <p className="text-sm font-bold text-gray-900 line-clamp-1">
                              {booking.area ? `${t.booking.areas[booking.area as keyof typeof t.booking.areas] || booking.area}, ` : ''}
                              {booking.address}
                            </p>
                          </div>
                        </div>
                      )}

                      {booking.totalPrice && (
                        <>
                          <div className="flex items-start space-x-3">
                            <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                              <Tag className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.booking.totalPrice}</p>
                              <p className="text-sm font-bold text-gray-900">{booking.totalPrice.toFixed(2)} €</p>
                            </div>
                          </div>

                          <div className="flex items-start space-x-3">
                            <div className={`p-2 rounded-lg ${booking.paymentStatus === 'paid' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                              <CreditCard className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.dashboard.paymentStatus}</p>
                              <p className={`text-sm font-bold ${booking.paymentStatus === 'paid' ? 'text-green-600' : 'text-red-600'}`}>
                                {booking.paymentStatus === 'paid' ? t.dashboard.paid : t.dashboard.pendingPayment}
                              </p>
                            </div>
                          </div>
                        </>
                      )}

                      {booking.preferredDate && booking.serviceType !== 'discussion' && (
                        <div className="flex items-start space-x-3">
                          <div className="p-2 bg-amber-50 rounded-lg text-amber-600">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.invoice.dueDate}</p>
                            <p className="text-sm font-bold text-gray-900">
                              {getDueDate(booking.preferredDate)}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {booking.assignedStaffName && (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="mt-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex items-center gap-4 group-hover:bg-blue-50 transition-colors"
                      >
                        {booking.assignedStaffPhotoUrl ? (
                          <img 
                            src={booking.assignedStaffPhotoUrl} 
                            alt={booking.assignedStaffName}
                            className="w-14 h-14 rounded-full object-cover border-2 border-blue-200 shadow-sm"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center border-2 border-blue-200 shadow-sm">
                            <User className="w-7 h-7 text-blue-600" />
                          </div>
                        )}
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">
                              {language === 'fi' ? 'Määritetty työntekijä' : 'Assigned Staff'}
                            </p>
                            {booking.status === 'assigned' && (
                              <span className="flex h-2 w-2 rounded-full bg-blue-500 animate-pulse"></span>
                            )}
                          </div>
                          <p className="text-base font-bold text-blue-900">{booking.assignedStaffName}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                            {booking.assignedStaffPhone && (
                              <p className="text-xs text-blue-600/70 flex items-center gap-1 font-medium">
                                <Phone className="w-3 h-3" />
                                {booking.assignedStaffPhone}
                              </p>
                            )}
                            {booking.assignedStaffFinnishSkill && (
                              <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider bg-blue-100/50 px-2 py-0.5 rounded-md">
                                {language === 'fi' ? 'Kieli:' : 'Lang:'} {t.dashboard.skillLevels[booking.assignedStaffFinnishSkill as keyof typeof t.dashboard.skillLevels] || booking.assignedStaffFinnishSkill}
                              </p>
                            )}
                          </div>
                          {booking.assignedStaffExperience && (
                            <p className="text-[10px] text-gray-500 mt-1 italic line-clamp-1">
                              {booking.assignedStaffExperience}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </div>

                  <div className="lg:w-64 flex flex-col justify-center items-end border-t lg:border-t-0 lg:border-l border-gray-100 pt-4 lg:pt-0 lg:pl-6 space-y-4">
                    {!booking.assignedStaffName && booking.serviceType !== 'discussion' && (
                      <div className="text-right w-full mb-4">
                        <p className="text-xs text-gray-400 italic">
                          {language === 'fi' ? 'Odottaa työntekijää' : 'Waiting for assignment'}
                        </p>
                      </div>
                    )}

                    <div className="w-full space-y-3">
                      {booking.status === 'completed' && (
                        <>
                          {!booking.review && reviewingId !== booking.id && (
                            <button 
                              onClick={() => setReviewingId(booking.id)}
                              className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-white border border-blue-600 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-50 transition-all"
                            >
                              <Star className="w-4 h-4" />
                              <span>{t.dashboard.review.title}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Review Form */}
                <AnimatePresence>
                  {reviewingId === booking.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-6 pt-6 border-t border-gray-100 overflow-hidden"
                    >
                      <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100">
                        <h4 className="font-bold text-gray-900 mb-4 flex items-center">
                          <Star className="w-5 h-5 mr-2 text-yellow-500 fill-yellow-500" />
                          {t.dashboard.review.title}
                        </h4>
                        
                        <div className="flex space-x-2 mb-6">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => setRating(star)}
                              className="focus:outline-none transition-transform hover:scale-110"
                            >
                              <Star 
                                className={`w-8 h-8 ${star <= rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'}`} 
                              />
                            </button>
                          ))}
                        </div>

                        <textarea
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder={t.dashboard.review.placeholder}
                          className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white mb-4"
                          rows={3}
                        />

                        <div className="flex justify-end space-x-3">
                          <button
                            onClick={() => setReviewingId(null)}
                            className="px-6 py-2 text-gray-500 font-bold hover:text-gray-700 transition-all"
                          >
                            {t.common.cancel}
                          </button>
                          <button
                            onClick={() => handleReviewSubmit(booking)}
                            disabled={submittingReview}
                            className="px-6 py-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all flex items-center shadow-lg shadow-blue-100 disabled:opacity-50"
                          >
                            {submittingReview ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
                            {t.dashboard.review.submit}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Existing Review */}
                {booking.review && (
                  <div className="mt-6 pt-6 border-t border-gray-100">
                    <div className="flex items-start space-x-4">
                      <div className="flex flex-col items-center p-3 bg-yellow-50 rounded-xl border border-yellow-100 min-w-[80px]">
                        <span className="text-2xl font-black text-yellow-600">{booking.review.rating}</span>
                        <div className="flex">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star 
                              key={star} 
                              className={`w-2.5 h-2.5 ${star <= booking.review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'}`} 
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex-1">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          {language === 'fi' ? 'Arvostelusi' : 'Your Review'}
                        </p>
                        <p className="text-gray-700 text-sm italic">"{booking.review.comment}"</p>
                        <p className="text-[10px] text-gray-400 mt-2">
                          {new Date(booking.review.createdAt).toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-US')}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default MyBookings;
