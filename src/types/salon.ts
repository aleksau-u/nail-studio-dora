export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceKm: number;
  tag?: string;
}

export interface StudioInfoItem {
  id: string;
  number: string;
  icon: 'calendar' | 'sparkles' | 'clock';
  title: string;
  subtitle: string;
  description: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'rejected';

export interface BookingRequest {
  id: string;
  token?: string;
  referenceCode: string;
  serviceIds: string[];
  serviceNames: string[];
  totalDurationMinutes: number;
  totalPriceKm: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  clientName: string;
  phone: string;
  email: string;
  note: string;
  inspirationImage?: string; // Compressed JPEG data URL (max 800px, quality 0.7)
  status: BookingStatus;
  createdAt: string;
  fromServer?: boolean;
  source?: 'web' | 'manual';
}

export interface StudioSettings {
  workingDays: number[]; // 0=Ned, 1=Pon ... 6=Sub
  timeSlots: string[]; // ['09:00', '10:30', ...]
}

export interface CalendarEventItem {
  id: string;
  bookingId?: string;
  clientName?: string;
  phone?: string;
  email?: string;
  services?: string;
  price?: string;
  title: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:mm or ''
  end: string; // HH:mm or ''
  allDay: boolean;
  description: string;
  isSalonBooking: boolean;
}

export interface ClientVisitItem {
  id: string;
  date: string;
  time: string;
  services: string;
  priceKm: number;
  status: BookingStatus;
}

export interface ClientProfile {
  key: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  totalBookings: number;
  confirmedVisits: number;
  totalSpentKm: number;
  lastDate: string;
  lastService: string;
  history: ClientVisitItem[];
}
