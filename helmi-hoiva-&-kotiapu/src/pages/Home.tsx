import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useAuth } from '../hooks/useAuth';
import { useSettings } from '../hooks/useSettings';
import { Link } from 'react-router-dom';
import { Phone, Mail, MessageSquare, ArrowRight, ShieldCheck, Loader2, Camera, X, Check, Plus, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, onSnapshot, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import Logo from '../components/Logo';

const Home: React.FC = () => {
  const { t, language } = useLanguage();
  const { isAdmin } = useAuth();
  const { settings } = useSettings();

  const getLogoUrl = (url: string | null | undefined) => {
    if (!url) return null;
    if (url.startsWith('data:')) return url;
    return `${url}${url.includes('?') ? '&' : '?'}v=3`;
  };

  const [heroImageUrl, setHeroImageUrl] = useState<string | null>(null);
  const [serviceImages, setServiceImages] = useState<{ [key: string]: string }>({
    cleaning: 'https://picsum.photos/seed/cleaning/800/600',
    caregiving: 'https://picsum.photos/seed/assistance/800/600',
    officeCleaning: 'https://picsum.photos/seed/office/800/600',
    windowCleaning: 'https://picsum.photos/seed/windows/800/600',
  });
  const [uploading, setUploading] = useState<string | null>(null); // target name
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showUploadUI, setShowUploadUI] = useState<string | null>(null); // target name
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info', text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showDiscussionModal, setShowDiscussionModal] = useState(false);
  const [submittingDiscussion, setSubmittingDiscussion] = useState(false);
  const [discussionSuccess, setDiscussionSuccess] = useState(false);
  const [discussionForm, setDiscussionForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    meetingType: '',
    preferredDate: '',
    preferredTime: '',
    notes: '',
  });
  const [discussionErrors, setDiscussionErrors] = useState<{ [key: string]: string }>({});

  const localT = {
    fi: {
      title: "Varaa ilmainen esittelykeskustelu",
      subtitle: "Valitse sopiva aika ja tapaamistapa, niin olemme sinuun yhteydessä.",
      fullName: "Nimesi",
      phone: "Puhelinnumero",
      email: "Sähköpostiosoite",
      meetingType: "Ensisijainen tapaamistapa",
      chooseMeetingType: "Valitse tapaamistapa...",
      meetingTypeInPerson: "Tapaaminen paikan päällä",
      meetingTypeWhatsApp: "WhatsApp",
      meetingTypeTeams: "Microsoft Teams",
      date: "Toivottu päivämäärä",
      time: "Toivottu kellonaika",
      notes: "Lisätietoja tai toiveita",
      submit: "Varaa keskustelu",
      successTitle: "Keskustelu varattu!",
      successText: "Kiitos yhteydenotostasi! Olemme sinuun yhteydessä valitsemanasi ajankohtana.",
      close: "Sulje",
      required: "Tämä kenttä on pakollinen",
      invalidEmail: "Virheellinen sähköpostiosoite",
    },
    en: {
      title: "Book a Free Discussion",
      subtitle: "Choose a suitable time and meeting type, and we will be in touch with you.",
      fullName: "Your Name",
      phone: "Phone Number",
      email: "Email Address",
      meetingType: "Preferred Meeting Type",
      chooseMeetingType: "Select meeting type...",
      meetingTypeInPerson: "In Person",
      meetingTypeWhatsApp: "WhatsApp",
      meetingTypeTeams: "Microsoft Teams",
      date: "Preferred Date",
      time: "Preferred Time",
      notes: "Additional information or wishes",
      submit: "Book Discussion",
      successTitle: "Discussion Booked!",
      successText: "Thank you for reaching out! We will be in touch with you at the selected time.",
      close: "Close",
      required: "This field is required",
      invalidEmail: "Invalid email address",
    }
  }[language === 'fi' ? 'fi' : 'en'];

  const validateDiscussionForm = () => {
    const errors: { [key: string]: string } = {};
    if (!discussionForm.fullName.trim()) {
      errors.fullName = localT.required;
    }
    if (!discussionForm.email.trim()) {
      errors.email = localT.required;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(discussionForm.email)) {
      errors.email = localT.invalidEmail;
    }
    if (!discussionForm.phone.trim()) {
      errors.phone = localT.required;
    }
    if (!discussionForm.meetingType) {
      errors.meetingType = localT.required;
    }
    if (!discussionForm.preferredDate) {
      errors.preferredDate = localT.required;
    }
    if (!discussionForm.preferredTime) {
      errors.preferredTime = localT.required;
    }
    setDiscussionErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleDiscussionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDiscussionForm()) return;

    setSubmittingDiscussion(true);
    try {
      const typeLabel = discussionForm.meetingType === 'in_person' ? localT.meetingTypeInPerson :
                        discussionForm.meetingType === 'whatsapp' ? localT.meetingTypeWhatsApp :
                        discussionForm.meetingType === 'teams' ? localT.meetingTypeTeams :
                        '';

      const combinedNotes = `[${localT.meetingType}: ${typeLabel}]\n${discussionForm.notes}`;

      await addDoc(collection(db, 'bookings'), {
        userId: auth.currentUser?.uid || null,
        fullName: discussionForm.fullName,
        email: discussionForm.email,
        phone: discussionForm.phone || '',
        address: 'N/A (Esittelykeskustelu)',
        area: 'N/A',
        serviceType: 'discussion',
        meetingType: discussionForm.meetingType,
        hours: 1,
        frequency: 'once',
        preferredDate: discussionForm.preferredDate,
        preferredTime: discussionForm.preferredTime,
        notes: combinedNotes,
        languagePreference: language,
        totalPrice: 0,
        status: 'pending',
        paymentStatus: 'pending',
        createdAt: serverTimestamp()
      });

      setDiscussionSuccess(true);
      setDiscussionForm({
        fullName: '',
        phone: '',
        email: '',
        meetingType: '',
        preferredDate: '',
        preferredTime: '',
        notes: '',
      });
    } catch (err) {
      console.error("Error scheduling discussion:", err);
      setStatusMessage({ type: 'error', text: language === 'fi' ? 'Varauksen tallentaminen epäonnistui.' : 'Failed to save schedule.' });
    } finally {
      setSubmittingDiscussion(false);
    }
  };

  useEffect(() => {
    // Safety timeout: if hero image is still null after 3s, use fallback
    const timer = setTimeout(() => {
      setHeroImageUrl(prev => prev || 'https://picsum.photos/seed/caregiving/1920/1080');
    }, 3000);

    // Listen for hero image
    const unsubscribeHero = onSnapshot(doc(db, 'settings', 'hero'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.url) setHeroImageUrl(data.url);
        else if (data.heroImageUrl) setHeroImageUrl(data.heroImageUrl); // Fallback for old format
      } else {
        setHeroImageUrl('https://picsum.photos/seed/caregiving/1920/1080');
      }
    }, (error) => {
      console.error("Hero image load error:", error);
      setHeroImageUrl('https://picsum.photos/seed/caregiving/1920/1080');
    });

    // Listen for service images
    const serviceTargets = ['cleaning', 'caregiving', 'officeCleaning', 'windowCleaning'];
    const unsubscribes = serviceTargets.map(target => {
      return onSnapshot(doc(db, 'settings', `service_${target}`), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.url) {
            setServiceImages(prev => ({ ...prev, [target]: data.url }));
          }
        }
      });
    });

    // Fallback for old images document
    const unsubscribeOld = onSnapshot(doc(db, 'settings', 'images'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.serviceImages) {
          setServiceImages(prev => ({ ...prev, ...data.serviceImages }));
        }
      }
    });

    return () => {
      clearTimeout(timer);
      unsubscribeHero();
      unsubscribeOld();
      unsubscribes.forEach(unsub => unsub());
    };
  }, []);

  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setStatusMessage({ type: 'error', text: t.home.invalidType });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: t.home.fileTooLarge });
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const compressImage = (base64Str: string, maxWidth = 1280, maxHeight = 720): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.7)); // Compress to 70% quality JPEG
      };
    });
  };

  const handleUpload = async (target: string) => {
    if (!selectedFile) return;

    setUploading(target);
    setUploadProgress(0);
    setStatusMessage({ type: 'info', text: t.home.uploadingImage });

    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const rawUrl = reader.result as string;
        
        // Compress image before saving
        const url = await compressImage(rawUrl);
        setUploadProgress(100);

        try {
          // Save to separate documents to avoid 1MB limit
          let docId = target === 'hero' ? 'hero' : `service_${target}`;
          if (target === 'logo') docId = 'app';
          
          const imageDocRef = doc(db, 'settings', docId);
          
          const payload: any = {
            url,
            target,
            updatedAt: new Date().toISOString()
          };

          if (target === 'logo') {
            payload.logoUrl = url;
            delete payload.url;
          }
          
          await setDoc(imageDocRef, payload, { merge: true });
          
          if (target === 'hero') {
            setHeroImageUrl(url);
          } else if (target === 'logo') {
            // Settings hook will handle the update
          } else {
            setServiceImages(prev => ({ ...prev, [target]: url }));
          }
          
          setUploading(null);
          setShowUploadUI(null);
          setSelectedFile(null);
          setPreviewUrl(null);
          setStatusMessage({ type: 'success', text: t.home.uploadSuccess });
        } catch (err) {
          console.error('Firestore save error:', err);
          setStatusMessage({ type: 'error', text: t.home.saveError });
          setUploading(null);
        }
      };
      reader.onerror = () => {
        console.error("Error reading file");
        setStatusMessage({ type: 'error', text: t.home.uploadError });
        setUploading(null);
      };
      reader.readAsDataURL(selectedFile);
    } catch (err) {
      console.error('Upload initiation error:', err);
      setStatusMessage({ type: 'error', text: t.home.initError });
      setUploading(null);
    }
  };

  const UploadOverlay = ({ target, title, compact = false }: { target: string, title: string, compact?: boolean }) => (
    <div className="absolute inset-0 z-20 pointer-events-none">
      <div className={`absolute ${compact ? '-top-2 -right-2' : 'top-4 right-4'} pointer-events-auto`}>
        <AnimatePresence>
          {showUploadUI !== target ? (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => setShowUploadUI(target)}
              className={`${compact ? 'w-6 h-6' : 'w-10 h-10'} bg-white/20 backdrop-blur-md border-2 border-dashed border-white/40 rounded-xl text-white hover:bg-white/30 hover:border-white transition-all shadow-2xl flex items-center justify-center group`}
              title={title}
            >
              <Plus className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} group-hover:scale-110 transition-transform`} />
            </motion.button>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              className={`bg-white p-4 rounded-2xl shadow-2xl w-64 border border-gray-100 absolute ${compact ? 'left-0 top-8' : 'right-0 top-0'} z-50`}
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-sm text-gray-900">{title}</h3>
              <button 
                onClick={() => {
                  setShowUploadUI(null);
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-full text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div 
              onClick={() => uploading !== target && fileInputRef.current?.click()}
              className="aspect-video rounded-lg bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-all overflow-hidden relative"
            >
              {previewUrl && showUploadUI === target ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center p-2">
                  <Camera className="w-6 h-6 text-gray-300 mx-auto mb-1" />
                  <p className="text-[10px] text-gray-400">{t.home.clickToSelect}</p>
                </div>
              )}

              {uploading === target && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center p-3">
                  <Loader2 className="w-6 h-6 text-blue-600 animate-spin mb-1" />
                  <div className="w-full bg-gray-200 rounded-full h-1">
                    <div 
                      className="bg-blue-600 h-1 rounded-full transition-all" 
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>

            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileSelect} 
              className="hidden" 
              accept="image/*" 
            />

            {selectedFile && showUploadUI === target && uploading !== target && (
              <button
                onClick={() => handleUpload(target)}
                className="w-full mt-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold flex items-center justify-center hover:bg-blue-700 transition-all"
              >
                <Check className="w-4 h-4 mr-1" />
                {t.common.save}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col min-h-screen">
      {/* Status Messages */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 20 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-0 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-full shadow-2xl font-bold text-white flex items-center space-x-2 ${
              statusMessage.type === 'success' ? 'bg-green-600' : 
              statusMessage.type === 'error' ? 'bg-red-600' : 'bg-blue-600'
            }`}
          >
            {statusMessage.type === 'success' && <Check className="w-5 h-5" />}
            {statusMessage.type === 'error' && <X className="w-5 h-5" />}
            {statusMessage.type === 'info' && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{statusMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0 z-0 bg-gray-200">
          {heroImageUrl ? (
            <img 
              key={heroImageUrl}
              src={heroImageUrl} 
              alt="Home assistance background" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
              onError={() => {
                if (heroImageUrl !== 'https://picsum.photos/seed/caregiving/1920/1080') {
                  setHeroImageUrl('https://picsum.photos/seed/caregiving/1920/1080');
                }
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
            </div>
          )}
          <div className="absolute inset-0 bg-black/50" /> {/* Dark overlay for readability */}
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full py-20">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="max-w-4xl"
          >
            {/* Company Name Badge removed */}
            
            <h1 className="text-5xl lg:text-8xl font-bold text-white leading-[1.1] mb-4">
              {t.home.heroTitle}
            </h1>
            
            <p className="text-xl lg:text-3xl text-white font-bold mb-12">
              {t.home.heroPriceInfo}
            </p>
            
            {t.home.heroSubtitle && (
              <p className="text-xl lg:text-2xl text-white/90 mb-24 max-w-2xl leading-relaxed">
                {t.home.heroSubtitle}
              </p>
            )}
            
            <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-4 mb-12 mt-8 flex-wrap gap-y-4">
              <Link 
                to="/booking" 
                className="group inline-flex items-center justify-center px-10 py-5 bg-blue-600 text-white font-bold rounded-full hover:bg-blue-700 transition-all shadow-2xl shadow-blue-600/20 hover:scale-105 active:scale-95"
              >
                {t.common.bookNow}
                <ArrowRight className="ml-2 w-6 h-6 group-hover:translate-x-1 transition-transform" />
              </Link>

              <button 
                onClick={() => {
                  setDiscussionSuccess(false);
                  setShowDiscussionModal(true);
                }}
                className="inline-flex items-center justify-center px-10 py-5 bg-blue-600 text-white font-bold rounded-full hover:bg-blue-700 transition-all shadow-2xl shadow-blue-600/20 hover:scale-105 active:scale-95"
              >
                {t.common.scheduleDiscussion}
              </button>
              
              <a 
                href="#contact" 
                className="inline-flex items-center justify-center px-10 py-5 bg-white/10 backdrop-blur-md text-white font-bold rounded-full border border-white/30 hover:bg-white/20 transition-all active:scale-95"
              >
                {t.common.contact}
              </a>
            </div>

            {/* Trust badges removed */}
          </motion.div>

          {/* Admin Upload UI */}
          {isAdmin && (
            <div className="absolute top-10 right-4 lg:right-8 z-20">
              <AnimatePresence>
                {showUploadUI !== 'hero' ? (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => setShowUploadUI('hero')}
                    className="w-12 h-12 bg-white/20 backdrop-blur-md border-2 border-dashed border-white/40 rounded-xl text-white hover:bg-white/30 hover:border-white transition-all shadow-2xl flex items-center justify-center group"
                    title={t.home.changeHeroImage}
                  >
                    <Plus className="w-8 h-8 group-hover:scale-110 transition-transform" />
                  </motion.button>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 20, scale: 0.9 }}
                    className="bg-white p-6 rounded-3xl shadow-2xl w-80 border border-gray-100"
                  >
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-gray-900">{t.home.changeHeroImage}</h3>
                      <button 
                        onClick={() => {
                          setShowUploadUI(null);
                          setSelectedFile(null);
                          setPreviewUrl(null);
                        }}
                        className="p-1 hover:bg-gray-100 rounded-full text-gray-400"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div 
                      onClick={() => uploading !== 'hero' && fileInputRef.current?.click()}
                      className="aspect-video rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-all overflow-hidden relative group"
                    >
                      {previewUrl && showUploadUI === 'hero' ? (
                        <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-center p-4">
                          <Camera className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                          <p className="text-xs text-gray-400">{t.home.clickToSelect}</p>
                        </div>
                      )}

                      {uploading === 'hero' && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center p-4">
                          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-2" />
                          <div className="w-full bg-gray-200 rounded-full h-1.5">
                            <div 
                              className="bg-blue-600 h-1.5 rounded-full transition-all" 
                              style={{ width: `${uploadProgress}%` }}
                            ></div>
                          </div>
                        </div>
                      )}
                    </div>

                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileSelect} 
                      className="hidden" 
                      accept="image/*" 
                    />

                    {selectedFile && showUploadUI === 'hero' && uploading !== 'hero' && (
                      <button
                        onClick={() => handleUpload('hero')}
                        className="w-full mt-4 py-3 bg-blue-600 text-white rounded-xl font-bold flex items-center justify-center hover:bg-blue-700 transition-all"
                      >
                        <Check className="w-5 h-5 mr-2" />
                        {t.home.saveNewImage}
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </section>

      {/* Intro Section */}
      <section className="pt-6 pb-4 bg-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">{t.home.introTitle}</h2>
          <p className="text-lg text-gray-600 leading-relaxed">
            {t.home.introText}
          </p>
        </div>
      </section>

      {/* Services Section */}
      <section className="pt-4 pb-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-12">
            {/* Cleaning */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group relative"
            >
              <div className="h-64 overflow-hidden relative">
                <img 
                  src={serviceImages.cleaning} 
                  alt="Cleaning service" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {isAdmin && <UploadOverlay target="cleaning" title={t.home.changeCleaningImage} />}
              </div>
              <div className="p-8">
                <div className="flex items-center mb-4">
                  <h3 className="text-2xl font-bold text-gray-900">{t.home.cleaningTitle}</h3>
                </div>
                <p className="text-gray-600 mb-6">{t.home.cleaningText}</p>
                <Link to="/booking" className="text-blue-600 font-semibold hover:underline flex items-center">
                  {t.common.bookNow}
                </Link>
              </div>
            </motion.div>

            {/* Caregiving */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group relative"
            >
              <div className="h-64 overflow-hidden relative">
                <img 
                  src={serviceImages.caregiving} 
                  alt="Caregiving service" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {isAdmin && <UploadOverlay target="caregiving" title={t.home.changeCaregivingImage} />}
              </div>
              <div className="p-8">
                <div className="flex items-center mb-4">
                  <h3 className="text-2xl font-bold text-gray-900">{t.home.caregivingTitle}</h3>
                </div>
                <p className="text-gray-600 mb-6">{t.home.caregivingText}</p>
                <Link to="/booking" className="text-blue-600 font-semibold hover:underline flex items-center">
                  {t.common.bookNow}
                </Link>
              </div>
            </motion.div>

            {/* Office Cleaning */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group relative"
            >
              <div className="h-64 overflow-hidden relative">
                <img 
                  src={serviceImages.officeCleaning} 
                  alt="Office cleaning service" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {isAdmin && <UploadOverlay target="officeCleaning" title={t.home.changeOfficeCleaningImage} />}
              </div>
              <div className="p-8">
                <div className="flex items-center mb-4">
                  <h3 className="text-2xl font-bold text-gray-900">{t.home.officeCleaningTitle}</h3>
                </div>
                <p className="text-gray-600 mb-6">{t.home.officeCleaningText}</p>
                <Link to="/booking" className="text-blue-600 font-semibold hover:underline flex items-center">
                  {t.common.bookNow}
                </Link>
              </div>
            </motion.div>

            {/* Window Cleaning */}
            <motion.div 
              whileHover={{ y: -5 }}
              className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group relative"
            >
              <div className="h-64 overflow-hidden relative">
                <img 
                  src={serviceImages.windowCleaning} 
                  alt="Window cleaning service" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {isAdmin && <UploadOverlay target="windowCleaning" title={t.home.changeWindowCleaningImage} />}
              </div>
              <div className="p-8">
                <div className="flex items-center mb-4">
                  <h3 className="text-2xl font-bold text-gray-900">{t.home.windowCleaningTitle}</h3>
                </div>
                <p className="text-gray-600 mb-6">{t.home.windowCleaningText}</p>
                <Link to="/booking" className="text-blue-600 font-semibold hover:underline flex items-center">
                  {t.common.bookNow}
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-12">{t.contact.title}</h2>
          <div className="grid sm:grid-cols-3 gap-8">
            <a 
              href="tel:+358449567377" 
              className="flex flex-col items-center p-8 rounded-3xl bg-gray-800 hover:bg-gray-700 transition-all"
            >
              <div className="bg-blue-600 p-4 rounded-full mb-4">
                <Phone className="w-8 h-8" />
              </div>
              <span className="text-xl font-bold mb-2">{t.contact.call}</span>
              <span className="text-gray-400">+358 44 956 7377</span>
            </a>
            <a 
              href="https://wa.me/358449567377" 
              className="flex flex-col items-center p-8 rounded-3xl bg-gray-800 hover:bg-gray-700 transition-all"
            >
              <div className="bg-green-600 p-4 rounded-full mb-4">
                <MessageSquare className="w-8 h-8" />
              </div>
              <span className="text-xl font-bold mb-2">{t.contact.whatsapp}</span>
              <span className="text-gray-400">WhatsApp</span>
            </a>
            <a 
              href="mailto:info@helmihoiva.fi" 
              className="flex flex-col items-center p-8 rounded-3xl bg-gray-800 hover:bg-gray-700 transition-all"
            >
              <div className="bg-red-600 p-4 rounded-full mb-4">
                <Mail className="w-8 h-8" />
              </div>
              <span className="text-xl font-bold mb-2">{t.contact.email}</span>
              <span className="text-gray-400">info@helmihoiva.fi</span>
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-gray-900 text-gray-500 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex flex-col items-center mb-8">
            <Logo src={getLogoUrl(settings?.logoUrl)} className="w-12 h-12 mb-4 opacity-80 hover:opacity-100 transition-opacity" />
            <div className="flex justify-center space-x-8">
              <Link to="/" className="hover:text-white transition-colors">{t.footer.home}</Link>
              <Link to="/booking" className="hover:text-white transition-colors">{t.footer.book}</Link>
            </div>
          </div>
          <p>© 2026. {t.footer.rights}</p>
        </div>
      </footer>

      {/* Discussion Scheduling Modal */}
      <AnimatePresence>
        {showDiscussionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDiscussionModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />

            {/* Modal Content */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden relative z-10 border border-gray-100"
            >
              <button
                onClick={() => setShowDiscussionModal(false)}
                className="absolute top-5 right-5 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="p-6">
                {discussionSuccess ? (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 text-green-600">
                      <Check className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-1">
                      {localT.successTitle}
                    </h3>
                    <p className="text-sm text-gray-600 mb-6 max-w-xs mx-auto">
                      {localT.successText}
                    </p>
                    <button
                      onClick={() => setShowDiscussionModal(false)}
                      className="px-6 py-2 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-md text-sm"
                    >
                      {localT.close}
                    </button>
                  </div>
                ) : (
                  <>
                    <h3 className="text-xl font-bold text-gray-900 mb-1 pr-6">
                      {localT.title}
                    </h3>
                    <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                      {localT.subtitle}
                    </p>

                    <form onSubmit={handleDiscussionSubmit} className="space-y-3">
                      {/* Name */}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                          {localT.fullName} *
                        </label>
                        <input
                          type="text"
                          required
                          value={discussionForm.fullName}
                          onChange={(e) => setDiscussionForm(prev => ({ ...prev, fullName: e.target.value }))}
                          className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all ${
                            discussionErrors.fullName ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                          }`}
                        />
                        {discussionErrors.fullName && (
                          <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.fullName}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Email */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                            {localT.email} *
                          </label>
                          <input
                            type="email"
                            required
                            value={discussionForm.email}
                            onChange={(e) => setDiscussionForm(prev => ({ ...prev, email: e.target.value }))}
                            className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all ${
                              discussionErrors.email ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                            }`}
                          />
                          {discussionErrors.email && (
                            <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.email}</p>
                          )}
                        </div>

                        {/* Phone */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                            {localT.phone} *
                          </label>
                          <input
                            type="text"
                            required
                            value={discussionForm.phone}
                            onChange={(e) => setDiscussionForm(prev => ({ ...prev, phone: e.target.value }))}
                            className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all ${
                              discussionErrors.phone ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                            }`}
                          />
                          {discussionErrors.phone && (
                            <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.phone}</p>
                          )}
                        </div>
                      </div>

                      {/* Preferred Meeting Type */}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                          {localT.meetingType} *
                        </label>
                        <select
                          required
                          value={discussionForm.meetingType}
                          onChange={(e) => setDiscussionForm(prev => ({ ...prev, meetingType: e.target.value }))}
                          className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all bg-white ${
                            discussionErrors.meetingType ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                          }`}
                        >
                          <option value="" disabled>{localT.chooseMeetingType}</option>
                          <option value="in_person">{localT.meetingTypeInPerson}</option>
                          <option value="whatsapp">{localT.meetingTypeWhatsApp}</option>
                          <option value="teams">{localT.meetingTypeTeams}</option>
                        </select>
                        {discussionErrors.meetingType && (
                          <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.meetingType}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Date */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                            {localT.date} *
                          </label>
                          <input
                            type="date"
                            required
                            value={discussionForm.preferredDate}
                            onChange={(e) => setDiscussionForm(prev => ({ ...prev, preferredDate: e.target.value }))}
                            min={new Date().toLocaleDateString('sv-SE')}
                            className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all ${
                              discussionErrors.preferredDate ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                            }`}
                          />
                          {discussionErrors.preferredDate && (
                            <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.preferredDate}</p>
                          )}
                        </div>

                        {/* Time */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                            {localT.time} *
                          </label>
                          <input
                            type="time"
                            required
                            value={discussionForm.preferredTime}
                            onChange={(e) => setDiscussionForm(prev => ({ ...prev, preferredTime: e.target.value }))}
                            className={`w-full px-3 py-2 border rounded-lg text-xs focus:outline-none focus:ring-2 transition-all ${
                              discussionErrors.preferredTime ? 'border-red-500 focus:ring-red-200' : 'border-gray-200 focus:border-blue-500 focus:ring-blue-100'
                            }`}
                          />
                          {discussionErrors.preferredTime && (
                            <p className="text-red-500 text-[10px] mt-0.5">{discussionErrors.preferredTime}</p>
                          )}
                        </div>
                      </div>

                      {/* Notes */}
                      <div>
                        <label className="block text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                          {localT.notes}
                        </label>
                        <textarea
                          rows={2}
                          value={discussionForm.notes}
                          onChange={(e) => setDiscussionForm(prev => ({ ...prev, notes: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingDiscussion}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-all shadow-md flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed mt-3 text-xs"
                      >
                        {submittingDiscussion ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>{t.common.loading || 'Loading...'}</span>
                          </>
                        ) : (
                          <span>{localT.submit}</span>
                        )}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Home;
