import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Save,
  Smartphone,
  X,
} from 'lucide-react';
import type { StudioSettings } from '../../types/salon';

const WEEKDAYS_CONFIG = [
  { day: 1, label: 'Pon' },
  { day: 2, label: 'Uto' },
  { day: 3, label: 'Sri' },
  { day: 4, label: 'Čet' },
  { day: 5, label: 'Pet' },
  { day: 6, label: 'Sub' },
  { day: 0, label: 'Ned' },
] as const;

const CANDIDATE_SLOTS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
] as const;

interface SettingsTabProps {
  studioSettings: StudioSettings;
  onSaveSettings: (params: {
    workingDays: number[];
    timeSlots: string[];
    newPin?: string;
  }) => Promise<{ ok: boolean; pinChanged?: boolean }>;
}

export function SettingsTab({
  studioSettings,
  onSaveSettings,
}: SettingsTabProps) {
  const [workingDays, setWorkingDays] = useState<number[]>(
    studioSettings.workingDays
  );
  const [timeSlots, setTimeSlots] = useState<string[]>(studioSettings.timeSlots);
  const [slotToAdd, setSlotToAdd] = useState<string>('13:00');
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [isSavingPin, setIsSavingPin] = useState(false);

  const [copiedShortcut, setCopiedShortcut] = useState(false);

  useEffect(() => {
    setWorkingDays(studioSettings.workingDays);
    setTimeSlots(studioSettings.timeSlots);
  }, [studioSettings]);

  const adminShortcutUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#admin`
      : '#admin';

  const toggleWorkingDay = (day: number) => {
    setWorkingDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day]
    );
  };

  const addSlot = () => {
    if (timeSlots.includes(slotToAdd)) return;
    setTimeSlots((prev) => [...prev, slotToAdd].sort());
  };

  const removeSlot = (slot: string) => {
    if (timeSlots.length <= 1) return;
    setTimeSlots((prev) => prev.filter((s) => s !== slot));
  };

  const handleSaveSchedule = async () => {
    setIsSavingSchedule(true);
    await onSaveSettings({ workingDays, timeSlots });
    setIsSavingSchedule(false);
  };

  const handlePinChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg('PIN mora imati tačno 4 cifre.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg('Uneseni PIN kodovi se ne poklapaju.');
      return;
    }
    setIsSavingPin(true);
    const res = await onSaveSettings({ workingDays, timeSlots, newPin });
    setIsSavingPin(false);
    if (res.ok && res.pinChanged) {
      setNewPin('');
      setConfirmPin('');
      setPinMsg('PIN kod je uspješno promijenjen ✓');
    } else {
      setPinMsg('Promjena PIN-a nije uspjela. Provjerite novu verziju Google skripte.');
    }
  };

  const handleCopyShortcut = async () => {
    try {
      await navigator.clipboard.writeText(adminShortcutUrl);
    } catch {
      // Ignore
    }
    setCopiedShortcut(true);
    window.setTimeout(() => setCopiedShortcut(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Working Days & Time Slots */}
      <div className="rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] p-4 sm:p-5 space-y-5">
        <div>
          <h4 className="font-serif text-xl font-medium text-[#1F1D1B]">
            Radni dani i slobodne satnice
          </h4>
          <p className="mt-0.5 text-xs text-[#7A6D60]">
            Sve izmjene ovdje se odmah primjenjuju na kalendar za klijentkinje na sajtu.
          </p>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-2">
            Radni dani
          </p>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS_CONFIG.map((item) => {
              const active = workingDays.includes(item.day);
              return (
                <button
                  key={item.day}
                  type="button"
                  onClick={() => toggleWorkingDay(item.day)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                      : 'border border-[#C59B76]/35 bg-[#FAF7F2] text-[#8E7F72] line-through'
                  }`}
                >
                  {active && <Check className="h-3 w-3 text-[#DFC3A6]" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-2">
            Ponuđene satnice na sajtu
          </p>
          <div className="flex flex-wrap gap-2">
            {timeSlots.map((slot) => (
              <span
                key={slot}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/40 bg-[#FAF7F2] pl-3 pr-2 py-1.5 text-xs font-semibold text-[#1F1D1B]"
              >
                <Clock className="h-3 w-3 text-[#C59B76]" />
                <span>{slot}</span>
                <button
                  type="button"
                  onClick={() => removeSlot(slot)}
                  aria-label={`Ukloni satnicu ${slot}`}
                  className="flex h-4 w-4 items-center justify-center rounded-full text-[#8C7E70] hover:bg-[#B76E79]/20 hover:text-[#8C3D49] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              value={slotToAdd}
              onChange={(e) => setSlotToAdd(e.target.value)}
              className="rounded-full border border-[#C59B76]/40 bg-[#FAF7F2] px-3.5 py-1.5 text-xs text-[#1F1D1B]"
            >
              {CANDIDATE_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSlot}
              className="inline-flex items-center gap-1 rounded-full border border-[#C59B76]/45 bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-medium text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#C59B76]" />
              <span>Dodaj satnicu</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#C59B76]/15 pt-3.5">
          <button
            type="button"
            disabled={isSavingSchedule}
            onClick={() => void handleSaveSchedule()}
            className="inline-flex items-center gap-2 rounded-full bg-[#2E5E40] px-5 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#254D34] disabled:opacity-50 cursor-pointer"
          >
            {isSavingSchedule ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Sačuvaj radno vrijeme</span>
          </button>
        </div>
      </div>

      {/* PIN Code Change */}
      <form
        onSubmit={handlePinChange}
        className="rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EFE6DD] text-[#8E6A49]">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h4 className="font-serif text-xl font-medium text-[#1F1D1B]">
              Promjena pristupnog PIN koda
            </h4>
            <p className="text-xs text-[#7A6D60]">
              Novi PIN važi odmah na svim uređajima.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
              Novi PIN (4 cifre)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3.5 py-2 text-sm font-mono tracking-[0.35em] text-[#1F1D1B]"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
              Potvrdi novi PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3.5 py-2 text-sm font-mono tracking-[0.35em] text-[#1F1D1B]"
            />
          </div>
        </div>

        {pinMsg && (
          <p className="text-xs font-medium text-[#5E544B]">{pinMsg}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSavingPin || newPin.length !== 4}
            className="inline-flex items-center gap-2 rounded-full bg-[#1F1D1B] px-5 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#312C28] disabled:opacity-45 cursor-pointer"
          >
            {isSavingPin && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Promijeni PIN kod</span>
          </button>
        </div>
      </form>

      {/* Mobile Home Screen App Shortcut (#admin) */}
      <div className="rounded-2xl border border-[#C59B76]/35 bg-[#141210] p-4 sm:p-5 text-[#FAF7F2] space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C59B76]/45 bg-[#1F1D1B] text-[#DFC3A6]">
            <Smartphone className="h-4 w-4" />
          </div>
          <div>
            <h4 className="font-serif text-xl font-medium text-[#FAF7F2]">
              Aplikacija na početnom ekranu telefona
            </h4>
            <p className="text-xs text-[#C7BBB0]">
              Otvaraj Studio Panel jednim dodirom kao pravu aplikaciju
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
          <code className="flex-1 truncate text-[11px] text-[#DFC3A6]">
            {adminShortcutUrl}
          </code>
          <button
            type="button"
            onClick={() => void handleCopyShortcut()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-semibold text-[#141210] hover:bg-[#EFE6DD] cursor-pointer"
          >
            <Copy className="h-3 w-3" />
            <span>{copiedShortcut ? 'Kopirano ✓' : 'Kopiraj link'}</span>
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-[#B9ACA0]">
          <strong className="text-[#FAF7F2]">iPhone:</strong> Otvori link u Safari-ju → ikonica za dijeljenje → <em>Dodaj na početni ekran</em>.
          <br />
          <strong className="text-[#FAF7F2]">Android:</strong> Otvori link u Chrome-u → meni (⋮) → <em>Dodaj na početni ekran</em>.
        </p>
      </div>
    </div>
  );
}
