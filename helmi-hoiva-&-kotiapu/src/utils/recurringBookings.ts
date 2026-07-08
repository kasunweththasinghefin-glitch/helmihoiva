import React from 'react';
import { addDoc, collection, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

const getDayBefore = (dateStr: string): string => {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  const date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  date.setDate(date.getDate() - 1);
  return date.toLocaleDateString('sv-SE');
};

const getNextOccurrenceDate = (dateStr: string, frequency: string): string => {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  const date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  if (frequency === 'weekly') {
    date.setDate(date.getDate() + 7);
  } else if (frequency === 'biweekly') {
    date.setDate(date.getDate() + 14);
  } else if (frequency === 'monthly') {
    date.setMonth(date.getMonth() + 1);
  }
  return date.toLocaleDateString('sv-SE');
};

export const processRecurringBookings = async (
  bookings: any[],
  processingRef: React.MutableRefObject<Set<string>>
) => {
  const todayStr = new Date().toLocaleDateString('sv-SE');

  for (const b of bookings) {
    if (
      b.frequency &&
      ['weekly', 'biweekly', 'monthly'].includes(b.frequency) &&
      !b.nextInstanceGenerated &&
      b.status !== 'cancelled' &&
      b.status !== 'rejected'
    ) {
      const triggerDate = getDayBefore(b.preferredDate);
      if (triggerDate && todayStr >= triggerDate) {
        if (processingRef.current.has(b.id)) {
          continue;
        }
        processingRef.current.add(b.id);

        try {
          const nextDate = getNextOccurrenceDate(b.preferredDate, b.frequency);
          console.log(`Auto-generating next ${b.frequency} occurrence for booking ${b.id} on date ${nextDate}`);

          await updateDoc(doc(db, 'bookings', b.id), {
            nextInstanceGenerated: true
          });

          await addDoc(collection(db, 'bookings'), {
            userId: b.userId || null,
            fullName: b.fullName || '',
            email: b.email || '',
            phone: b.phone || '',
            address: b.address || '',
            area: b.area || '',
            serviceType: b.serviceType || '',
            hours: b.hours || 1,
            frequency: b.frequency,
            preferredDate: nextDate,
            preferredTime: b.preferredTime || '',
            notes: b.notes || '',
            languagePreference: b.languagePreference || 'fi',
            totalPrice: b.totalPrice || 0,
            status: 'pending',
            paymentStatus: 'pending',
            createdAt: serverTimestamp()
          });

          console.log(`Successfully generated next occurrence for booking ${b.id}`);
        } catch (error) {
          console.error(`Failed to process recurring booking ${b.id}:`, error);
          processingRef.current.delete(b.id);
        }
      }
    }
  }
};
