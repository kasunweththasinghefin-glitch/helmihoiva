import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { Link } from 'react-router-dom';
import { collection, query, onSnapshot, updateDoc, doc, deleteDoc, getDocs, setDoc, serverTimestamp, where, runTransaction, addDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDate } from '../lib/utils';
import { Check, X, Trash2, UserPlus, FileText, Filter, Database, Loader2, AlertCircle, LayoutDashboard, Upload, Camera, Edit, Phone, Star, Plus, RefreshCw, Download, Save, Send, Clock, Calendar } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { motion, AnimatePresence } from 'motion/react';
import Logo from '../components/Logo';
import { processRecurringBookings } from '../utils/recurringBookings';

const AdminDashboard: React.FC = () => {
  const { t, language } = useLanguage();
  const [bookings, setBookings] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [view, setView] = useState<'bookings' | 'staff' | 'users' | 'settings' | 'salary'>('bookings');
  const [appSettings, setAppSettings] = useState({
    companyName: 'Helmi Hoiva & Kotiapu',
    logoUrl: ''
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [filter, setFilter] = useState('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initialDataLoaded, setInitialDataLoaded] = useState({
    bookings: false,
    users: false,
    profiles: false
  });
  const [openAssignId, setOpenAssignId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const processingRef = useRef<Set<string>>(new Set());
  const [confirmRemoveAllStaff, setConfirmRemoveAllStaff] = useState(false);
  const [staffProfiles, setStaffProfiles] = useState<any[]>([]);
  const [staffInvites, setStaffInvites] = useState<any[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<any | null>(null);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: '',
    phone: '',
    experience: '',
    finnishSkill: 'basic',
    photoUrl: ''
  });
  const [directStaffForm, setDirectStaffForm] = useState({
    displayName: '',
    email: '',
    phone: '',
    experience: '',
    finnishSkill: 'basic',
    photoUrl: '',
    role: 'staff' as 'staff' | 'admin'
  });

  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  useEffect(() => {
    const q = query(collection(db, 'bookings'));
    const unsubscribeBookings = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setBookings(data);
      setInitialDataLoaded(prev => ({ ...prev, bookings: true }));
      processRecurringBookings(data, processingRef);
    }, (error) => {
      console.error("Bookings snapshot error:", error);
      setInitialDataLoaded(prev => ({ ...prev, bookings: true }));
    });

    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAllUsers(usersData);
      setStaff(usersData.filter((u: any) => u.role === 'staff'));
      setInitialDataLoaded(prev => ({ ...prev, users: true }));
    }, (error) => {
      console.error("Users snapshot error:", error);
      setInitialDataLoaded(prev => ({ ...prev, users: true }));
    });

    const unsubscribeProfiles = onSnapshot(collection(db, 'staffProfiles'), (snapshot) => {
      const profilesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStaffProfiles(profilesData);
      setInitialDataLoaded(prev => ({ ...prev, profiles: true }));
    }, (error) => {
      console.error("Profiles snapshot error:", error);
      setInitialDataLoaded(prev => ({ ...prev, profiles: true }));
    });

    const unsubscribeInvites = onSnapshot(collection(db, 'staff_invites'), (snapshot) => {
      const invitesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStaffInvites(invitesData);
    }, (error) => {
      console.error("Invites snapshot error:", error);
    });

    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'app'), (docSnap) => {
      if (docSnap.exists()) {
        setAppSettings(docSnap.data() as any);
      }
    });

    return () => {
      unsubscribeBookings();
      unsubscribeUsers();
      unsubscribeProfiles();
      unsubscribeInvites();
      unsubscribeSettings();
    };
  }, []);

  useEffect(() => {
    if (initialDataLoaded.bookings && initialDataLoaded.users && initialDataLoaded.profiles) {
      setLoading(false);
    }
  }, [initialDataLoaded]);

  const seedData = async () => {
    try {
      const sampleBookings = [
        {
          fullName: "Matti Meikäläinen",
          phone: "0401234567",
          email: "matti@example.com",
          address: "Mannerheimintie 1, Helsinki",
          serviceType: "cleaning",
          preferredDate: "2026-04-10",
          preferredTime: "10:00",
          notes: "Viikkosiivous, 3h",
          status: "pending",
          paymentStatus: "pending",
          languagePreference: "fi",
          createdAt: serverTimestamp()
        },
        {
          fullName: "Liisa Lukkari",
          phone: "0509876543",
          email: "liisa@example.com",
          address: "Aleksanterinkatu 10, Tampere",
          serviceType: "caregiving",
          preferredDate: "2026-04-12",
          preferredTime: "14:00",
          notes: "Ulkoiluapu ja kaupassa käynti",
          status: "pending",
          paymentStatus: "pending",
          languagePreference: "fi",
          createdAt: serverTimestamp()
        },
        {
          fullName: "Yritys",
          phone: "010555666",
          email: "office@yritys.fi",
          address: "Teollisuustie 5, Vantaa",
          serviceType: "office_cleaning",
          preferredDate: "2026-04-15",
          preferredTime: "18:00",
          notes: "Toimistosiivous, 500m2",
          status: "pending",
          paymentStatus: "pending",
          languagePreference: "fi",
          createdAt: serverTimestamp()
        },
        {
          fullName: "Ikkuna Isäntä",
          phone: "040111222",
          email: "ikkuna@example.fi",
          address: "Ikkunatie 1, Espoo",
          serviceType: "window_cleaning",
          preferredDate: "2026-04-18",
          preferredTime: "12:00",
          notes: "Kaikki ikkunat puhtaaksi",
          status: "pending",
          paymentStatus: "pending",
          languagePreference: "fi",
          createdAt: serverTimestamp()
        },
        {
          fullName: "Anna Andersson",
          phone: "045111222",
          email: "anna@example.com",
          address: "Kauppakatu 5, Turku",
          serviceType: "cleaning",
          preferredDate: "2026-04-20",
          preferredTime: "09:00",
          notes: "Muuttosiivous",
          status: "pending",
          paymentStatus: "pending",
          languagePreference: "fi",
          createdAt: serverTimestamp()
        }
      ];

      const sampleStaff = [
        {
          email: "staff1@helmihoiva.fi",
          displayName: "Sari Siivooja",
          role: "staff",
          finnishSkill: "native",
          experience: "10 vuotta siivouskokemusta",
          createdAt: serverTimestamp()
        },
        {
          email: "staff2@helmihoiva.fi",
          displayName: "Kalle Kotiavustaja",
          role: "staff",
          finnishSkill: "fluent",
          experience: "Hoitoalan opiskelija",
          createdAt: serverTimestamp()
        },
        {
          email: "staff3@helmihoiva.fi",
          displayName: "Maria Moniosaaja",
          role: "staff",
          finnishSkill: "intermediate",
          experience: "Kotiapu ja asiointipalvelut",
          createdAt: serverTimestamp()
        }
      ];

      for (const b of sampleBookings) {
        await setDoc(doc(collection(db, 'bookings')), b);
      }

      setStatusMessage({ type: 'success', text: language === 'fi' ? "Esimerkkitiedot lisätty!" : "Sample data added!" });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed');
    }
  };

  const getStaffSalaryRate = (serviceType: string) => {
    switch (serviceType) {
      case 'caregiving': return 13.50;
      case 'window_cleaning': return 13.00;
      default: return 10.70;
    }
  };

  const updateStatus = async (id: string, status: string) => {
    console.log(`Action: Update Status to ${status} for booking ${id}`);
    setActionLoading(id);
    try {
      const booking = bookings.find(b => b.id === id);
      const payload: any = { status };
      
      // Calculate staff salary if completing
      if (status === 'completed' && booking && booking.hours && booking.assignedStaffId) {
        const salaryRate = getStaffSalaryRate(booking.serviceType);
        payload.staffSalary = Number(booking.hours) * salaryRate;
      }

      console.log("Firestore update payload:", payload);
      await updateDoc(doc(db, 'bookings', id), payload);
      console.log("Firestore success: Status updated");
      setStatusMessage({ type: 'success', text: `${t.dashboard.statusUpdated}: ${status}` });
    } catch (error: any) {
      console.error("Firestore error updating status:", error);
      console.error("Error code:", error.code);
      console.error("Error message:", error.message);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${id}`);
    } finally {
      setActionLoading(null);
    }
  };

  const togglePaymentStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'paid' ? 'pending' : 'paid';
    console.log(`Action: Toggle Payment Status to ${newStatus} for booking ${id}`);
    setActionLoading(id);
    try {
      await updateDoc(doc(db, 'bookings', id), { paymentStatus: newStatus });
      setStatusMessage({ type: 'success', text: t.dashboard.statusUpdated });
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${id}`);
    } finally {
      setActionLoading(null);
    }
  };

  const assignStaff = async (bookingId: string, staffMember: any) => {
    console.log(`Action: Assign Staff ${staffMember.displayName} to booking ${bookingId}`);
    setActionLoading(bookingId);
    try {
      // Find staff profile to get phone number
      const profile = staffProfiles.find(p => p.uid === staffMember.id || p.email === staffMember.email);
      
      const payload = { 
        assignedStaffId: staffMember.id || staffMember.email,
        assignedStaffName: staffMember.displayName,
        assignedStaffPhone: profile?.phone || staffMember.phone || '',
        assignedStaffExperience: profile?.experience || staffMember.experience || '',
        assignedStaffFinnishSkill: profile?.finnishSkill || staffMember.finnishSkill || '',
        assignedStaffPhotoUrl: profile?.photoUrl || staffMember.photoUrl || '',
        staffSalary: (bookings.find(b => b.id === bookingId)?.hours || 0) * getStaffSalaryRate(bookings.find(b => b.id === bookingId)?.serviceType || ''),
        status: 'assigned'
      };
      console.log("Firestore update payload:", payload);
      await updateDoc(doc(db, 'bookings', bookingId), payload);
      console.log("Firestore success: Staff assigned");
      setStatusMessage({ type: 'success', text: `${staffMember.displayName} ${t.dashboard.staffAssigned}.` });
    } catch (error: any) {
      console.error("Firestore error assigning staff:", error);
      console.error("Error code:", error.code);
      console.error("Error message:", error.message);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
    } finally {
      setActionLoading(null);
    }
  };

  const deleteBooking = async (id: string) => {
    console.log(`Action: Delete Booking ${id}`);
    setActionLoading(id);
    try {
      console.log(`Calling deleteDoc for bookings/${id}`);
      await deleteDoc(doc(db, 'bookings', id));
      console.log("Firestore success: Booking deleted");
      setStatusMessage({ type: 'success', text: t.dashboard.bookingDeleted });
      setConfirmDeleteId(null);
    } catch (error: any) {
      console.error("Firestore error deleting booking:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.DELETE, `bookings/${id}`);
    } finally {
      setActionLoading(null);
    }
  };

  const updateUserRole = async (userId: string, role: string, userData?: any) => {
    console.log(`Action: Update User ${userId} role to ${role}`);
    setActionLoading(userId);
    try {
      await setDoc(doc(db, 'users', userId), { role }, { merge: true });
      
      // If promoting to staff, ensure a profile exists
      if (role === 'staff') {
        const profileRef = doc(db, 'staffProfiles', userId);
        const profileSnap = await getDocs(query(collection(db, 'staffProfiles'), where('uid', '==', userId)));
        
        if (profileSnap.empty) {
          await setDoc(profileRef, {
            uid: userId,
            displayName: userData?.displayName || 'Staff Member',
            photoUrl: '',
            experience: '',
            finnishSkill: 'basic',
            phone: '',
            availability: ''
          });
        }
      }

      setStatusMessage({ type: 'success', text: `${t.dashboard.roleUpdated}: ${role}` });
    } catch (error: any) {
      console.error("Error updating user role:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    } finally {
      setActionLoading(null);
    }
  };



  const generateBookingPdf = (booking: any) => {
    const doc = new jsPDF();
    const margin = 20;
    let y = 20;

    // Header
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text(language === 'fi' ? 'Varaustiedot' : 'Booking Details', margin, y);
    y += 15;

    // Booking Status
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(`${t.dashboard.status}:`, margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(t.dashboard[booking.status as keyof typeof t.dashboard] || booking.status, margin + 40, y);
    y += 10;

    // Booking ID
    doc.setFont("helvetica", "bold");
    doc.text("ID:", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text(booking.id, margin + 40, y);
    y += 15;

    // Customer Info Section
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(t.invoice.customer, margin, y);
    y += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`${t.booking.fullName}: ${booking.fullName}`, margin, y);
    y += 6;
    doc.text(`${t.booking.phone}: ${booking.phone}`, margin, y);
    y += 6;
    if (booking.serviceType !== 'discussion') {
      doc.text(`${t.booking.address}: ${booking.address}`, margin, y);
      y += 6;
    }
    y += 9;

    // Service Details Section
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(language === 'fi' ? 'Palvelun tiedot' : 'Service Details', margin, y);
    y += 8;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`${t.booking.serviceType}: ${t.booking.services[booking.serviceType as keyof typeof t.booking.services] || booking.serviceType}`, margin, y);
    y += 6;
    doc.text(`${t.booking.date}: ${booking.preferredDate}`, margin, y);
    y += 6;
    doc.text(`${t.booking.time}: ${booking.preferredTime}`, margin, y);
    y += 6;
    if (booking.hours && booking.serviceType !== 'discussion') {
      doc.text(`${language === 'fi' ? 'Tunnit' : 'Hours'}: ${booking.hours}`, margin, y);
      y += 6;
    }
    y += 10;

    // Notes
    if (booking.notes) {
      doc.setFont("helvetica", "bold");
      doc.text(`${t.invoice.notes}:`, margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      const splitNotes = doc.splitTextToSize(booking.notes, 170);
      doc.text(splitNotes, margin, y);
      y += (splitNotes.length * 6) + 10;
    }

    // Assigned Staff
    if (booking.assignedStaffName) {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(language === 'fi' ? 'Määritetty työntekijä' : 'Assigned Staff', margin, y);
      y += 8;
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`${booking.assignedStaffName}`, margin, y);
      if (booking.assignedStaffPhone) {
        y += 6;
        doc.text(`${booking.assignedStaffPhone}`, margin, y);
      }
      y += 15;
    }

    // Review
    if (booking.review) {
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text(language === 'fi' ? 'Asiakkaan arvostelu' : 'Customer Review', margin, y);
      y += 8;
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`${language === 'fi' ? 'Arvosana' : 'Rating'}: ${booking.review.rating}/5`, margin, y);
      y += 6;
      const splitComment = doc.splitTextToSize(booking.review.comment, 170);
      doc.text(splitComment, margin, y);
    }

    doc.save(`varaus_${booking.id.slice(-6).toUpperCase()}.pdf`);
  };



  const handleUpdateStaffProfile = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (!editingStaff) return;
    
    const id = editingStaff.uid;
    const isInvite = !allUsers.some(u => u.id === id);
    
    setActionLoading(id);
    try {
      if (isInvite) {
        // Update staff invite record
        await updateDoc(doc(db, 'staff_invites', id), {
          displayName: editForm.displayName,
          phone: editForm.phone,
          experience: editForm.experience,
          finnishSkill: editForm.finnishSkill,
          photoUrl: editForm.photoUrl
        });
      } else {
        // Update user display name
        await setDoc(doc(db, 'users', id), {
          displayName: editForm.displayName
        }, { merge: true });

        // Update staff profile
        await setDoc(doc(db, 'staffProfiles', id), {
          uid: id,
          displayName: editForm.displayName,
          phone: editForm.phone,
          experience: editForm.experience,
          finnishSkill: editForm.finnishSkill,
          photoUrl: editForm.photoUrl
        }, { merge: true });
      }

      setStatusMessage({ 
        type: 'success', 
        text: language === 'fi' ? "Profiili päivitetty" : "Profile updated" 
      });
      setEditingStaff(null);
    } catch (error: any) {
      console.error("Error updating staff profile:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, isInvite ? OperationType.UPDATE : OperationType.UPDATE, isInvite ? `staff_invites/${id}` : `staffProfiles/${id}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuva on liian suuri (max 2MB)" : "Image is too large (max 2MB)" });
      return;
    }

    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        const compressed = await compressImage(base64, 400, 400); // Profile photos don't need to be huge
        setEditForm(prev => ({ ...prev, photoUrl: compressed }));
        setUploadingImage(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      setUploadingImage(false);
    }
  };

  const handleUpdateSettings = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setSettingsLoading(true);
    try {
      await setDoc(doc(db, 'settings', 'app'), appSettings, { merge: true });
      setStatusMessage({ 
        type: 'success', 
        text: language === 'fi' ? "Asetukset tallennettu" : "Settings saved" 
      });
    } catch (error: any) {
      console.error("Error updating settings:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.UPDATE, 'settings/app');
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleForceRefresh = async () => {
    if (window.confirm(language === 'fi' ? "Tämä tyhjentää sovelluksen välimuistin ja lataa sivun uudelleen. Haluatko jatkaa?" : "This will clear the app cache and reload the page. Do you want to continue?")) {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const registration of registrations) {
          await registration.unregister();
        }
      }
      
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }
      
      window.location.reload();
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size before processing
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuva on liian suuri (max 2MB)" : "Image is too large (max 2MB)" });
      return;
    }

    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        
        // Compress the image to ensure it fits in Firestore (max 1MB)
        // We target 512x512 for logos which is plenty and keeps size very small
        const compressed = await compressImage(base64, 512, 512);
        
        setAppSettings(prev => ({ ...prev, logoUrl: compressed }));
        setUploadingImage(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      setUploadingImage(false);
    }
  };

  const compressImage = (base64Str: string, maxWidth = 800, maxHeight = 800): Promise<string> => {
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
        resolve(canvas.toDataURL('image/jpeg', 0.8)); // 80% quality
      };
    });
  };

  const deleteUser = async (userId: string) => {
    console.log(`Action: Delete User ${userId}`);
    if (userId === auth.currentUser?.uid) {
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Et voi poistaa itseäsi" : "You cannot delete yourself" });
      return;
    }
    try {
      await deleteDoc(doc(db, 'users', userId));
      // Also try to delete staff profile if it exists
      await deleteDoc(doc(db, 'staffProfiles', userId));
      setStatusMessage({ type: 'success', text: language === 'fi' ? "Käyttäjä poistettu" : "User deleted" });
      setConfirmDeleteUserId(null);
    } catch (error: any) {
      console.error("Error deleting user:", error);
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
    }
  };

  const deleteInvite = async (email: string) => {
    try {
      await deleteDoc(doc(db, 'staff_invites', email.toLowerCase()));
      setStatusMessage({ type: 'success', text: language === 'fi' ? "Kutsu poistettu" : "Invite deleted" });
      setConfirmDeleteUserId(null);
    } catch (error: any) {
      console.error("Error deleting invite:", error);
      handleFirestoreError(error, OperationType.DELETE, `staff_invites/${email}`);
    }
  };

  const handleMarkPayoutAsPaid = async (staffId: string) => {
    setActionLoading(staffId);
    try {
      const pendingBookings = bookings.filter(b => 
        b.assignedStaffId === staffId && 
        b.status === 'completed' && 
        b.staffPaymentStatus !== 'paid'
      );

      if (pendingBookings.length === 0) {
        setStatusMessage({ 
          type: 'error', 
          text: language === 'fi' ? "Ei maksettavia palkkoja" : "No pending salaries to pay" 
        });
        return;
      }

      await Promise.all(pendingBookings.map(b => 
        updateDoc(doc(db, 'bookings', b.id), { staffPaymentStatus: 'paid' })
      ));

      setStatusMessage({ 
        type: 'success', 
        text: language === 'fi' ? "Palkat merkitty maksetuiksi" : "Salaries marked as paid" 
      });
    } catch (error: any) {
      console.error("Error marking payout as paid:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDirectImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: language === 'fi' ? "Kuva on liian suuri (max 2MB)" : "Image is too large (max 2MB)" });
      return;
    }

    setUploadingImage(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        const compressed = await compressImage(base64, 400, 400);
        setDirectStaffForm(prev => ({ ...prev, photoUrl: compressed }));
        setUploadingImage(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      setUploadingImage(false);
    }
  };

  const handleDirectAddStaff = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setLoading(true);
    try {
      const email = directStaffForm.email.toLowerCase().trim();
      const inviteRef = doc(db, 'staff_invites', email);
      
      await setDoc(inviteRef, {
        ...directStaffForm,
        email,
        createdAt: serverTimestamp()
      });

      setStatusMessage({ 
        type: 'success', 
        text: language === 'fi' ? "Työntekijä kutsuttu onnistuneesti" : "Staff member invited successfully" 
      });
      
      setDirectStaffForm({
        displayName: '',
        email: '',
        phone: '',
        experience: '',
        finnishSkill: 'basic',
        photoUrl: '',
        role: 'staff'
      });
      setShowAddStaff(false);
    } catch (error: any) {
      console.error("Error inviting staff:", error);
      setStatusMessage({ type: 'error', text: `${t.common.error}: ${error.message}` });
      handleFirestoreError(error, OperationType.WRITE, 'staff_invites');
    } finally {
      setLoading(false);
    }
  };

  const removeAllStaff = async () => {
    setLoading(true);
    try {
      const staffUsers = allUsers.filter(u => u.role === 'staff');
      for (const staffUser of staffUsers) {
        await deleteDoc(doc(db, 'users', staffUser.id));
        await deleteDoc(doc(db, 'staffProfiles', staffUser.id));
      }
      setStatusMessage({ 
        type: 'success', 
        text: language === 'fi' ? "Kaikki työntekijät poistettu" : "All staff members removed" 
      });
      setConfirmRemoveAllStaff(false);
    } catch (error: any) {
      console.error("Error removing all staff:", error);
      handleFirestoreError(error, OperationType.DELETE, 'all_staff');
    } finally {
      setLoading(false);
    }
  };

  const filteredBookings = bookings.filter(b => b.status === filter);

  const activeStaff = allUsers.filter(u => u.role === 'staff' || u.role === 'admin');
  const pendingInvites = staffInvites.filter(invite => !allUsers.some(u => u.email === invite.email));
  const combinedStaff = [
    ...activeStaff,
    ...pendingInvites
  ].sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
        <p className="text-gray-500 font-medium">{language === 'fi' ? 'Ladataan hallintapaneelia...' : 'Loading dashboard...'}</p>
      </div>
    );
  }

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

      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center space-x-6">
          <div className="flex flex-col">
            <h1 className="text-3xl font-bold text-gray-900">{t.dashboard.adminTitle}</h1>
            <div className="flex items-center mt-1">
              <span className="text-xs text-gray-400 font-medium mr-2">{auth.currentUser?.email}</span>
              <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-bold rounded uppercase tracking-wider">
                Admin
              </span>
            </div>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-xl">
            <button 
              onClick={() => setView('bookings')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'bookings' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {t.dashboard.bookings}
            </button>
            <button 
              onClick={() => setView('staff')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'staff' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {t.dashboard.staff}
            </button>
            <button 
              onClick={() => setView('users')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'users' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {language === 'fi' ? 'Käyttäjät' : 'Users'}
            </button>
            <button 
              onClick={() => setView('salary')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'salary' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {language === 'fi' ? 'Palkat' : 'Salary'}
            </button>
            <button 
              onClick={() => setView('settings')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${view === 'settings' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
            >
              {language === 'fi' ? 'Asetukset' : 'Settings'}
            </button>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={seedData}
            className="flex items-center px-4 py-2 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 transition-all text-sm font-bold"
          >
            <Database className="w-4 h-4 mr-2" />
            Seed Data
          </button>
        </div>
      </div>

      {editingStaff && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-start z-[110] p-4 overflow-y-auto">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white p-8 rounded-3xl shadow-2xl max-w-xl w-full my-8"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">{language === 'fi' ? 'Muokkaa työntekijää' : 'Edit Staff Member'}</h2>
              <button onClick={() => setEditingStaff(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleUpdateStaffProfile} className="space-y-6">
              <div className="flex justify-center mb-6">
                <div className="relative">
                  <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-4 border-white shadow-lg">
                    {editForm.photoUrl ? (
                      <img src={editForm.photoUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-12 h-12 text-gray-300" />
                    )}
                    {uploadingImage && (
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 bg-blue-600 p-2 rounded-full text-white cursor-pointer shadow-lg hover:bg-blue-700 transition-all">
                    <Upload className="w-4 h-4" />
                    <input type="file" className="hidden" onChange={handleEditImageUpload} accept="image/*" />
                  </label>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{t.dashboard.name}</label>
                    <input 
                      required
                      value={editForm.displayName}
                      onChange={e => setEditForm(prev => ({ ...prev, displayName: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{language === 'fi' ? 'Puhelinnumero' : 'Phone Number'}</label>
                    <input 
                      value={editForm.phone}
                      onChange={e => setEditForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{t.dashboard.experience}</label>
                    <textarea 
                      value={editForm.experience}
                      onChange={e => setEditForm(prev => ({ ...prev, experience: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none"
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{t.dashboard.finnishSkill}</label>
                    <select 
                      value={editForm.finnishSkill}
                      onChange={e => setEditForm(prev => ({ ...prev, finnishSkill: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                    >
                      <option value="basic">{t.dashboard.skillLevels.basic}</option>
                      <option value="intermediate">{t.dashboard.skillLevels.intermediate}</option>
                      <option value="fluent">{t.dashboard.skillLevels.fluent}</option>
                      <option value="native">{t.dashboard.skillLevels.native}</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex space-x-4 pt-6 border-t border-gray-100">
                <button 
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200"
                >
                  {t.common.cancel}
                </button>
                <button 
                  type="submit"
                  disabled={!!actionLoading || uploadingImage}
                  className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg disabled:opacity-50"
                >
                  {actionLoading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : t.common.save}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {showAddStaff && (
        <div className="fixed inset-0 bg-black/50 flex justify-center items-start z-[110] p-4 overflow-y-auto">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white p-8 rounded-3xl shadow-2xl max-w-xl w-full my-8"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">{language === 'fi' ? 'Lisää työntekijä' : 'Add Staff Member'}</h2>
              <button onClick={() => setShowAddStaff(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                <X className="w-6 h-6 text-gray-400" />
              </button>
            </div>

            <form onSubmit={handleDirectAddStaff} className="space-y-4">
              <div className="flex flex-col items-center mb-4">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden border-2 border-dashed border-gray-300 group-hover:border-blue-400 transition-colors">
                    {directStaffForm.photoUrl ? (
                      <img src={directStaffForm.photoUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <UserPlus className="w-8 h-8 text-gray-400" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 bg-blue-600 p-1.5 rounded-full text-white cursor-pointer shadow-lg hover:bg-blue-700 transition-all">
                    <Upload className="w-3 h-3" />
                    <input type="file" className="hidden" onChange={handleDirectImageUpload} accept="image/*" />
                  </label>
                </div>
                <p className="text-[10px] text-gray-400 mt-1">{language === 'fi' ? 'Profiilikuva (valinnainen)' : 'Profile Picture (optional)'}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t.dashboard.name}</label>
                  <input 
                    required
                    value={directStaffForm.displayName}
                    onChange={e => setDirectStaffForm(prev => ({ ...prev, displayName: e.target.value }))}
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    placeholder="Matti Meikäläinen"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t.dashboard.email}</label>
                  <input 
                    required
                    type="email"
                    value={directStaffForm.email}
                    onChange={e => setDirectStaffForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    placeholder="matti@helmihoiva.fi"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{language === 'fi' ? 'Puhelinnumero' : 'Phone Number'}</label>
                <input 
                  required
                  value={directStaffForm.phone}
                  onChange={e => setDirectStaffForm(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  placeholder="040 123 4567"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t.dashboard.finnishSkill}</label>
                <select 
                  value={directStaffForm.finnishSkill}
                  onChange={e => setDirectStaffForm(prev => ({ ...prev, finnishSkill: e.target.value }))}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"
                >
                  <option value="basic">{t.dashboard.skillLevels.basic}</option>
                  <option value="intermediate">{t.dashboard.skillLevels.intermediate}</option>
                  <option value="fluent">{t.dashboard.skillLevels.fluent}</option>
                  <option value="native">{t.dashboard.skillLevels.native}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{language === 'fi' ? 'Rooli' : 'Role'}</label>
                <select 
                  value={directStaffForm.role}
                  onChange={e => setDirectStaffForm(prev => ({ ...prev, role: e.target.value as any }))}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"
                >
                  <option value="staff">{language === 'fi' ? 'Työntekijä' : 'Staff'}</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t.dashboard.experience}</label>
                <textarea 
                  required
                  value={directStaffForm.experience}
                  onChange={e => setDirectStaffForm(prev => ({ ...prev, experience: e.target.value }))}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  rows={3}
                  placeholder={language === 'fi' ? 'Kerro työkokemuksesta...' : 'Tell about working experience...'}
                />
              </div>
              <button 
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 shadow-lg disabled:opacity-50 transition-all mt-4"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : (language === 'fi' ? 'Lisää työntekijä suoraan' : 'Add Staff Member Directly')}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-gray-100">
              <button 
                onClick={() => setShowAddStaff(false)}
                className="w-full py-3 bg-gray-100 text-gray-600 font-bold rounded-xl hover:bg-gray-200"
              >
                {t.common.cancel}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2">
          {view === 'bookings' ? (
            <>
              <div className="flex items-center space-x-4 mb-6 overflow-x-auto pb-2">
                <Filter className="w-5 h-5 text-gray-400" />
                {['pending', 'accepted', 'assigned', 'completed', 'rejected'].map(s => (
                  <button 
                    key={s}
                    onClick={() => setFilter(s)}
                    className={`px-4 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap ${
                      filter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {t.dashboard[s as keyof typeof t.dashboard]}
                  </button>
                ))}
              </div>

              <div className="grid gap-6">
                {filteredBookings.map((booking) => (
                  <div key={booking.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
                      <div>
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-xl font-bold text-gray-900">{booking.fullName}</h3>
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            booking.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                            booking.status === 'accepted' ? 'bg-green-100 text-green-700' :
                            booking.status === 'assigned' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {t.dashboard[booking.status as keyof typeof t.dashboard]}
                          </span>
                          {booking.serviceType !== 'discussion' && (
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                              booking.paymentStatus === 'paid' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {booking.paymentStatus === 'paid' ? t.dashboard.paid : t.dashboard.pendingPayment}
                            </span>
                          )}
                        </div>
                        <p className="text-gray-500 text-sm">
                          {booking.serviceType !== 'discussion' && booking.area ? `${t.booking.areas[booking.area as keyof typeof t.booking.areas] || booking.area} • ` : ''}
                          {booking.serviceType !== 'discussion' ? `${booking.address} • ` : ''}{booking.phone}
                        </p>
                        <p className="text-gray-900 font-medium mt-2">
                          {t.booking.services[booking.serviceType as keyof typeof t.booking.services] || booking.serviceType} - {booking.preferredDate} klo {booking.preferredTime}
                        </p>
                        {booking.notes && <p className="text-gray-500 text-sm mt-2 italic">"{booking.notes}"</p>}
                        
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
                            <p className="text-[10px] text-gray-400 mt-2">
                              {new Date(booking.review.createdAt).toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-US')}
                            </p>
                          </div>
                        )}

                        {booking.assignedStaffName && (
                          <div className="mt-3 p-3 bg-blue-50 rounded-xl border border-blue-100 inline-block">
                            <p className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">
                              {language === 'fi' ? 'Määritetty työntekijä' : 'Assigned Staff'}
                            </p>
                            <div className="flex items-center gap-3">
                              {booking.assignedStaffPhotoUrl && (
                                <img 
                                  src={booking.assignedStaffPhotoUrl} 
                                  alt={booking.assignedStaffName}
                                  className="w-8 h-8 rounded-full object-cover border border-blue-200"
                                  referrerPolicy="no-referrer"
                                />
                              )}
                              <div className="flex flex-col">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-bold text-gray-900">{booking.assignedStaffName}</span>
                                  {booking.assignedStaffPhone && (
                                    <span className="text-xs text-gray-500 flex items-center">
                                      <Phone className="w-3 h-3 mr-1" />
                                      {booking.assignedStaffPhone}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            {booking.assignedStaffExperience && (
                              <p className="text-[10px] text-gray-500 mt-1 italic">
                                {language === 'fi' ? 'Kokemus:' : 'Experience:'} {booking.assignedStaffExperience}
                              </p>
                            )}
                            {booking.assignedStaffFinnishSkill && (
                              <p className="text-[10px] font-bold text-blue-500 uppercase tracking-wider mt-1">
                                {language === 'fi' ? 'Suomen kieli:' : 'Finnish:'} {t.dashboard.skillLevels[booking.assignedStaffFinnishSkill as keyof typeof t.dashboard.skillLevels] || booking.assignedStaffFinnishSkill}
                              </p>
                            )}
                            {booking.status === 'completed' && booking.staffSalary && (
                              <div className="mt-2 pt-2 border-t border-blue-100">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                                  {t.dashboard.salary}
                                </p>
                                <p className="text-sm font-black text-green-600">{booking.staffSalary.toFixed(2)} €</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {actionLoading === booking.id && (
                          <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                        )}



                        <button 
                          onClick={() => generateBookingPdf(booking)}
                          className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200"
                          title={language === 'fi' ? 'Lataa varauksen tiedot' : 'Download booking details'}
                        >
                          <Download className="w-5 h-5" />
                        </button>

                        {booking.status !== 'rejected' && booking.status !== 'cancelled' && booking.serviceType !== 'discussion' && (
                          <button 
                            onClick={() => togglePaymentStatus(booking.id, booking.paymentStatus)}
                            disabled={!!actionLoading}
                            className={`flex items-center space-x-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                              booking.paymentStatus === 'paid' 
                                ? 'bg-green-600 text-white hover:bg-green-700' 
                                : 'bg-red-100 text-red-600 hover:bg-red-200 border border-red-200'
                            } disabled:opacity-50`}
                            title={booking.paymentStatus === 'paid' ? t.dashboard.markAsPending : t.dashboard.markAsPaid}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            <span>
                              {booking.paymentStatus === 'paid' ? t.dashboard.paid : t.dashboard.markAsPaid}
                            </span>
                          </button>
                        )}

                        {(booking.status === 'pending' || booking.status === 'accepted') && (
                          <button 
                            onClick={() => updateStatus(booking.id, 'rejected')}
                            disabled={!!actionLoading}
                            className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 disabled:opacity-50"
                            title={t.dashboard.reject}
                          >
                            <X className="w-5 h-5" />
                          </button>
                        )}

                        {booking.status === 'pending' && (
                          <button 
                            onClick={() => updateStatus(booking.id, 'accepted')}
                            disabled={!!actionLoading}
                            className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                            title={t.dashboard.accept}
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        )}

                        {booking.status === 'assigned' && (
                          <button 
                            onClick={() => updateStatus(booking.id, 'completed')}
                            disabled={!!actionLoading}
                            className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 disabled:opacity-50"
                            title={t.dashboard.complete}
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        )}

                        {(booking.status === 'accepted' || booking.status === 'assigned') && (
                          <div className="relative">
                            <button 
                              onClick={() => setOpenAssignId(openAssignId === booking.id ? null : booking.id)}
                              disabled={!!actionLoading}
                              className={`p-2 rounded-lg transition-all ${openAssignId === booking.id ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-600 hover:bg-blue-200'} disabled:opacity-50`}
                              title={t.dashboard.assign}
                            >
                              <UserPlus className="w-5 h-5" />
                            </button>
                            
                            <AnimatePresence>
                              {openAssignId === booking.id && (
                                <motion.div 
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 10 }}
                                  className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 z-20 overflow-hidden"
                                >
                                  {combinedStaff.length > 0 ? (
                                    combinedStaff.map(s => (
                                      <button 
                                        key={s.id}
                                        onClick={() => {
                                          assignStaff(booking.id, s);
                                          setOpenAssignId(null);
                                        }}
                                        className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0"
                                      >
                                        <div className="font-bold">{s.displayName}</div>
                                        <div className="text-[10px] text-gray-400">{s.email}</div>
                                      </button>
                                    ))
                                  ) : (
                                    <div className="px-4 py-3 text-sm text-gray-500 italic">
                                      {t.dashboard.noStaff}
                                    </div>
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        <div className="relative">
                          <button 
                            onClick={() => setConfirmDeleteId(confirmDeleteId === booking.id ? null : booking.id)}
                            disabled={!!actionLoading}
                            className={`p-2 rounded-lg transition-all ${confirmDeleteId === booking.id ? 'bg-red-600 text-white' : 'bg-gray-100 text-red-600 hover:bg-red-200'} disabled:opacity-50`}
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>

                          <AnimatePresence>
                            {confirmDeleteId === booking.id && (
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="absolute right-0 mt-2 w-48 bg-white p-4 rounded-xl shadow-xl border border-red-100 z-20"
                              >
                                <p className="text-xs font-bold text-gray-900 mb-3 text-center">{t.dashboard.deleteConfirm}</p>
                                <div className="flex space-x-2">
                                  <button 
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="flex-1 py-1.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg"
                                  >
                                    {t.dashboard.no}
                                  </button>
                                  <button 
                                    onClick={() => deleteBooking(booking.id)}
                                    className="flex-1 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg"
                                  >
                                    {t.dashboard.yes}
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : view === 'staff' ? (
            <div className="grid gap-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">{t.dashboard.staffManagement}</h2>
                <div className="flex items-center space-x-3">
                  {allUsers.filter(u => u.role === 'staff').length > 0 && (
                    <div className="relative">
                      <button 
                        onClick={() => setConfirmRemoveAllStaff(!confirmRemoveAllStaff)}
                        className="flex items-center px-4 py-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-all text-sm font-bold"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        {language === 'fi' ? 'Poista kaikki' : 'Remove All'}
                      </button>

                      <AnimatePresence>
                        {confirmRemoveAllStaff && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 10 }}
                            className="absolute right-0 mt-2 w-64 bg-white p-6 rounded-2xl shadow-2xl border border-red-100 z-50"
                          >
                            <p className="text-sm font-bold text-gray-900 mb-4 text-center">
                              {language === 'fi' ? 'Haluatko varmasti poistaa KAIKKI työntekijät?' : 'Are you sure you want to remove ALL staff members?'}
                            </p>
                            <div className="flex space-x-3">
                              <button 
                                onClick={() => setConfirmRemoveAllStaff(false)}
                                className="flex-1 py-2 bg-gray-100 text-gray-600 text-xs font-bold rounded-xl"
                              >
                                {t.dashboard.no}
                              </button>
                              <button 
                                onClick={removeAllStaff}
                                className="flex-1 py-2 bg-red-600 text-white text-xs font-bold rounded-xl"
                              >
                                {t.dashboard.yes}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                  <button 
                    onClick={() => setShowAddStaff(true)}
                    className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all text-sm font-bold shadow-lg"
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    {language === 'fi' ? 'Lisää työntekijä' : 'Add Staff Member'}
                  </button>
                </div>
              </div>
              
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">{language === 'fi' ? 'Henkilökunta' : 'Staff Members'}</h3>
              
              {/* Combined Staff & Pending Invites */}
              {combinedStaff.map((user: any) => {
                const isInvite = !allUsers.some(u => u.id === user.id);
                const profile = isInvite ? user : staffProfiles.find(p => p.uid === user.id);
                const assignedCount = bookings.filter(b => b.assignedStaffId === user.id && b.status !== 'completed').length;
                const totalPaid = bookings
                  .filter(b => b.assignedStaffId === user.id && b.status === 'completed' && b.staffPaymentStatus === 'paid')
                  .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);
                
                const totalPending = bookings
                  .filter(b => b.assignedStaffId === user.id && b.status === 'completed' && b.staffPaymentStatus !== 'paid')
                  .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);
                
                return (
                  <div key={user.id || user.email} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-4">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
                      <div className="flex items-center space-x-4 min-w-0">
                        <div className="w-12 h-12 flex-shrink-0 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                          {profile?.photoUrl ? (
                            <img src={profile.photoUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <UserPlus className="w-6 h-6 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="font-bold text-gray-900">{user.displayName || (language === 'fi' ? 'Nimetön' : 'Anonymous')}</h3>
                          </div>
                          <p className="text-gray-500 text-sm">{user.email} {profile?.phone && `• ${profile.phone}`}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                              user.role === 'staff' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {user.role}
                            </span>
                            {user.role === 'staff' && (
                              <>
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                                  {assignedCount} {t.dashboard.activeBookingsCount}
                                </span>
                                <span className="text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded">
                                  {t.dashboard.totalEarnings} ({t.dashboard.paid}): {totalPaid.toFixed(2)} €
                                </span>
                                {totalPending > 0 && (
                                  <span className="text-[10px] font-bold text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded">
                                    {language === 'fi' ? 'Odottaa maksua' : 'Pending Payment'}: {totalPending.toFixed(2)} €
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end space-y-2">
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => {
                              setEditingStaff({ uid: user.id || user.email, ...profile });
                              setEditForm({
                                displayName: user.displayName || '',
                                phone: profile?.phone || '',
                                experience: profile?.experience || '',
                                finnishSkill: profile?.finnishSkill || 'basic',
                                photoUrl: profile?.photoUrl || ''
                              });
                            }}
                            className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-all"
                            title={t.common.edit}
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => setSelectedStaff((user.id || user.email) === selectedStaff ? null : (user.id || user.email))}
                            className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 shadow-sm"
                          >
                            {selectedStaff === (user.id || user.email) ? t.dashboard.hideDetails : t.dashboard.showDetails}
                          </button>
                          {!isInvite && (
                            <button 
                              onClick={() => updateUserRole(user.id, 'customer')}
                              className="px-3 py-1 bg-gray-50 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-100"
                            >
                              {t.dashboard.removeStaff}
                            </button>
                          )}
                          <div className="relative">
                            <button 
                              onClick={() => setConfirmDeleteUserId(confirmDeleteUserId === (user.id || user.email) ? null : (user.id || user.email))}
                              className={`p-1.5 rounded-lg transition-all ${confirmDeleteUserId === (user.id || user.email) ? 'bg-red-600 text-white' : 'bg-gray-50 text-red-600 hover:bg-red-100'}`}
                              title={t.common.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            <AnimatePresence>
                              {confirmDeleteUserId === (user.id || user.email) && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.9 }}
                                  className="absolute right-0 mt-2 w-48 bg-white p-4 rounded-xl shadow-xl border border-red-100 z-20"
                                >
                                  <p className="text-xs font-bold text-gray-900 mb-3 text-center">{t.dashboard.deleteConfirm}</p>
                                  <div className="flex space-x-2">
                                    <button 
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="flex-1 py-1.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg"
                                    >
                                      {t.dashboard.no}
                                    </button>
                                    <button 
                                      onClick={() => isInvite ? deleteDoc(doc(db, 'staff_invites', user.email)) : deleteUser(user.id)}
                                      className="flex-1 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg"
                                    >
                                      {t.dashboard.yes}
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                    </div>

                    <AnimatePresence>
                      {selectedStaff === (user.id || user.email) && profile && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-6 pt-6 border-t border-gray-100 grid md:grid-cols-2 gap-6">
                            <div>
                              <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">{t.dashboard.experience}</h4>
                              <p className="text-sm text-gray-700">{profile.experience || (language === 'fi' ? 'Ei tietoja' : 'No details')}</p>
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">{t.dashboard.finnishSkill}</h4>
                              <p className="text-sm text-gray-700">{profile.finnishSkill ? t.dashboard.skillLevels[profile.finnishSkill] : (language === 'fi' ? 'Ei tietoja' : 'No details')}</p>
                            </div>
                            {profile.phone && (
                              <div>
                                <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">{language === 'fi' ? 'Puhelin' : 'Phone'}</h4>
                                <p className="text-sm text-gray-700">{profile.phone}</p>
                              </div>
                            )}
                            <div>
                              <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">{t.dashboard.activeJobs}</h4>
                              <div className="space-y-2">
                                {bookings.filter(b => b.assignedStaffId === user.id && b.status !== 'completed').map(b => (
                                  <div key={b.id} className="text-xs p-2 bg-blue-50 text-blue-700 rounded border border-blue-100">
                                    <span className="font-bold">{b.fullName}</span> • {b.preferredDate}
                                  </div>
                                ))}
                                {assignedCount === 0 && <p className="text-xs text-gray-500 italic">{t.dashboard.noActiveJobs}</p>}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

          ) : view === 'salary' ? (
            <div className="grid gap-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">{language === 'fi' ? 'Palkkojen hallinta' : 'Salary Management'}</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-1">
                    {language === 'fi' ? 'Kokonaistuotto (Maksettu)' : 'Total Revenue (Paid)'}
                  </p>
                  <p className="text-3xl font-black text-blue-700">
                    {bookings
                      .filter(b => b.paymentStatus === 'paid')
                      .reduce((sum, b) => sum + (b.totalPrice || 0), 0)
                      .toFixed(2)} €
                  </p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-orange-600 uppercase tracking-wider mb-1">
                    {language === 'fi' ? 'Odottaa asiakkaan maksua' : 'Awaiting Customer Payment'}
                  </p>
                  <p className="text-3xl font-black text-orange-700">
                    {bookings
                      .filter(b => b.paymentStatus !== 'paid' && b.status !== 'rejected' && b.status !== 'cancelled')
                      .reduce((sum, b) => sum + (b.totalPrice || 0), 0)
                      .toFixed(2)} €
                  </p>
                </div>

                {/* Salary Period Box */}
                <div className="sm:col-span-2 bg-gradient-to-br from-indigo-600 to-purple-700 p-8 rounded-[2.5rem] shadow-xl text-white relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                  <div className="relative z-10">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                      <div>
                        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-200 mb-2">
                          {language === 'fi' ? 'Palkanmaksukausi' : 'Current Salary Period'}
                        </h3>
                        <p className="text-3xl font-black">
                          {new Date().toLocaleDateString(language === 'fi' ? 'fi-FI' : 'en-US', { month: 'long', year: 'numeric' })}
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                          <div className="px-4 py-2 bg-white/15 backdrop-blur-md rounded-2xl border border-white/10 flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-indigo-200" />
                            <span className="text-xs font-bold">
                              {language === 'fi' ? 'Maksupäivä: 15. päivä' : 'Payout: 15th Day'}
                            </span>
                          </div>
                          <div className="px-4 py-2 bg-indigo-500/30 backdrop-blur-md rounded-2xl border border-white/5 flex items-center space-x-2">
                            <Calendar className="w-4 h-4 text-purple-200" />
                            <span className="text-xs font-bold italic">
                              {language === 'fi' ? 'Palkka pysyy odottavana tähän asti' : 'Salary stays pending until mark paid'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="w-full md:w-auto p-6 bg-white/10 backdrop-blur-xl rounded-[2rem] border border-white/20 text-center md:text-right">
                        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-100 mb-1 opacity-80">
                          {language === 'fi' ? 'Kertynyt palkanmaksuerä' : 'Total Pending Payout'}
                        </h3>
                        <p className="text-5xl font-black text-white">
                          {bookings
                            .filter(b => b.assignedStaffId && b.status === 'completed' && b.staffPaymentStatus !== 'paid')
                            .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0)
                            .toFixed(2)} €
                        </p>
                        <p className="text-[11px] text-indigo-200 mt-2 font-medium">
                          {bookings.filter(b => b.assignedStaffId && b.status === 'completed' && b.staffPaymentStatus !== 'paid').length} {language === 'fi' ? 'työtä odottaa maksua' : 'jobs awaiting payout'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-1 gap-4 mb-8">
                <div className="bg-green-50 p-6 rounded-3xl border border-green-100 shadow-sm">
                  <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider mb-1">
                    {language === 'fi' ? 'Maksetut palkat (Yhteensä)' : 'Total Paid to Staff (History)'}
                  </p>
                  <p className="text-3xl font-black text-green-700">
                    {bookings
                      .filter(b => b.assignedStaffId && b.status === 'completed' && b.staffPaymentStatus === 'paid')
                      .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0)
                      .toFixed(2)} €
                  </p>
                  <p className="text-[10px] text-green-600 mt-2 italic font-medium">
                    {language === 'fi' ? 'Historiallisesti maksetut palkat' : 'Historical total of paid salaries'}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{t.dashboard.staff}</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{t.dashboard.paid}</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{language === 'fi' ? 'Odottaa' : 'Pending'}</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{language === 'fi' ? 'Yhteensä' : 'Total'}</th>
                      <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider text-right">{language === 'fi' ? 'Toiminnot' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {combinedStaff.filter(u => u.role === 'staff' || u.role === 'admin').map((user: any) => {
                      const totalPaid = bookings
                        .filter(b => b.assignedStaffId === user.id && b.status === 'completed' && b.staffPaymentStatus === 'paid')
                        .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);
                      
                      const totalPending = bookings
                        .filter(b => b.assignedStaffId === user.id && b.status === 'completed' && b.staffPaymentStatus !== 'paid')
                        .reduce((sum, b) => sum + (Number(b.staffSalary) || (Number(b.hours) * getStaffSalaryRate(b.serviceType))), 0);

                      if (totalPaid === 0 && totalPending === 0) return null;

                      return (
                        <tr key={user.id || user.email} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs uppercase">
                                {user.displayName?.charAt(0) || user.email?.charAt(0) || 'U'}
                              </div>
                              <div>
                                <div className="font-bold text-gray-900 text-sm">{user.displayName || user.email}</div>
                                <div className="text-[10px] text-gray-500">{user.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-bold text-green-600">{totalPaid.toFixed(2)} €</span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-bold text-yellow-600">{totalPending.toFixed(2)} €</span>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm font-black text-gray-900">{(totalPaid + totalPending).toFixed(2)} €</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              disabled={totalPending === 0 || actionLoading === user.id}
                              onClick={() => handleMarkPayoutAsPaid(user.id)}
                              className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-all shadow-sm"
                            >
                              {actionLoading === user.id ? (
                                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                              ) : (
                                language === 'fi' ? 'Merkitse maksetuksi' : 'Mark Paid'
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : view === 'settings' ? (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
              <h2 className="text-2xl font-bold mb-6">{language === 'fi' ? 'Sovelluksen asetukset' : 'App Settings'}</h2>
              
              <form onSubmit={handleUpdateSettings} className="space-y-8">
                <div className="flex flex-col items-center p-6 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                  <div className="relative group">
                    <div className="w-32 h-32 bg-white rounded-2xl shadow-sm flex items-center justify-center overflow-hidden border border-gray-100">
                      <Logo src={appSettings.logoUrl} className="w-full h-full p-2" />
                      {uploadingImage && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                        </div>
                      )}
                    </div>
                    <label className="absolute -bottom-2 -right-2 bg-blue-600 p-2.5 rounded-xl text-white cursor-pointer shadow-lg hover:bg-blue-700 transition-all hover:scale-110">
                      <Upload className="w-4 h-4" />
                      <input type="file" className="hidden" onChange={handleLogoUpload} accept="image/*" />
                    </label>
                  </div>
                  <div className="mt-4 text-center">
                    <p className="text-sm font-bold text-gray-900">{language === 'fi' ? 'Sovelluksen logo' : 'App Logo'}</p>
                    <p className="text-xs text-gray-500 mt-1">{language === 'fi' ? 'Tämä logo näkyy yläpalkissa ja alatunnisteessa' : 'This logo appears in the header and footer'}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">{language === 'fi' ? 'Yrityksen nimi' : 'Company Name'}</label>
                    <input 
                      required
                      value={appSettings.companyName}
                      onChange={e => setAppSettings(prev => ({ ...prev, companyName: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      placeholder="Helmi Hoiva & Kotiapu"
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-gray-100">
                  <button 
                    type="submit"
                    disabled={settingsLoading || uploadingImage}
                    className="w-full py-4 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 shadow-lg disabled:opacity-50 transition-all flex items-center justify-center space-x-2"
                  >
                    {settingsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        <Check className="w-5 h-5" />
                        <span>{language === 'fi' ? 'Tallenna asetukset' : 'Save Settings'}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-8 pt-8 border-t border-gray-100">
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{language === 'fi' ? 'Sovelluksen päivitys' : 'App Refresh'}</h3>
                  <p className="text-sm text-gray-500 mb-4">
                    {language === 'fi' ? 'Jos sovelluksen logo tai nimi ei päivity mobiililaitteellasi, kokeile tätä.' : 'If the app logo or name is not updating on your mobile device, try this.'}
                  </p>
                  <button 
                    type="button"
                    onClick={handleForceRefresh}
                    className="w-full py-3 bg-gray-100 text-gray-700 font-bold rounded-2xl hover:bg-gray-200 transition-all flex items-center justify-center space-x-2"
                  >
                    <RefreshCw className="w-5 h-5" />
                    <span>{language === 'fi' ? 'Pakota sovelluksen päivitys' : 'Force App Refresh'}</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="grid gap-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">{language === 'fi' ? 'Käyttäjien hallinta' : 'User Management'}</h2>
              </div>
              
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">{language === 'fi' ? 'Kaikki käyttäjät' : 'All Users'}</h3>
              {allUsers.filter(u => u.role !== 'staff').map((user) => {
                const profile = staffProfiles.find(p => p.uid === user.id);
                
                return (
                  <div key={user.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
                      <div className="flex items-center space-x-4 min-w-0">
                        <div className="w-12 h-12 flex-shrink-0 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                          {profile?.photoUrl ? (
                            <img src={profile.photoUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <UserPlus className="w-6 h-6 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">{user.displayName || (language === 'fi' ? 'Nimetön' : 'Anonymous')}</h3>
                          <p className="text-gray-500 text-sm">{user.email} {profile?.phone && `• ${profile.phone}`}</p>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                              user.role === 'staff' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {user.role}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col items-end space-y-2">
                        <div className="flex space-x-2">
                          {user.role !== 'staff' && (
                            <button 
                              onClick={() => updateUserRole(user.id, 'staff', user)}
                              className="px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-100"
                            >
                              {language === 'fi' ? 'Tee työntekijä' : 'Make Staff'}
                            </button>
                          )}
                          {user.role !== 'admin' && (
                            <button 
                              onClick={() => updateUserRole(user.id, 'admin', user)}
                              className="px-3 py-1 bg-purple-50 text-purple-600 rounded-lg text-xs font-bold hover:bg-purple-100"
                            >
                              {language === 'fi' ? 'Tee Admin' : 'Make Admin'}
                            </button>
                          )}
                          <div className="relative">
                            <button 
                              onClick={() => setConfirmDeleteUserId(confirmDeleteUserId === user.id ? null : user.id)}
                              className={`p-1.5 rounded-lg transition-all ${confirmDeleteUserId === user.id ? 'bg-red-600 text-white' : 'bg-gray-50 text-red-600 hover:bg-red-100'}`}
                              title={t.common.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            <AnimatePresence>
                              {confirmDeleteUserId === user.id && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.9 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.9 }}
                                  className="absolute right-0 mt-2 w-48 bg-white p-4 rounded-xl shadow-xl border border-red-100 z-20"
                                >
                                  <p className="text-xs font-bold text-gray-900 mb-3 text-center">{t.dashboard.deleteConfirm}</p>
                                  <div className="flex space-x-2">
                                    <button 
                                      onClick={() => setConfirmDeleteUserId(null)}
                                      className="flex-1 py-1.5 bg-gray-100 text-gray-600 text-xs font-bold rounded-lg"
                                    >
                                      {t.dashboard.no}
                                    </button>
                                    <button 
                                      onClick={() => deleteUser(user.id)}
                                      className="flex-1 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg"
                                    >
                                      {t.dashboard.yes}
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-6">
          {/* Sidebar content removed per request */}
        </div>
      </div>


    </div>
  );
};

export default AdminDashboard;
