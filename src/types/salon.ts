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
}
