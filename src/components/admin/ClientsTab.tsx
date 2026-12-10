import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Save,
  Search,
  StickyNote,
  Users,
} from 'lucide-react';
import { SALON_CONFIG } from '../../data/salonData';
import type { ClientProfile } from '../../types/salon';
import {
  formatDateReadable,
  normalizePhoneForWhatsApp,
} from '../../utils/bookings';

interface ClientsTabProps {
  clients: ClientProfile[] | null;
  isLoading: boolean;
  onSaveNote: (key: string, note: string) => Promise<boolean>;
  onQuickBookClient: (client: {
    name: string;
    phone: string;
    email: string;
  }) => void;
}

export function ClientsTab({
  clients,
  isLoading,
  onSaveNote,
  onQuickBookClient,
}: ClientsTabProps) {
  const [query, setQuery] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!clients) return [];
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.note.toLowerCase().includes(q)
    );
  }, [clients, query]);

  const handleSave = async (client: ClientProfile) => {
    const draft = noteDrafts[client.key] ?? client.note;
    setSavingKey(client.key);
    const ok = await onSaveNote(client.key, draft);
    setSavingKey(null);
    if (ok) {
      setSavedKey(client.key);
      window.setTimeout(() => {
        setSavedKey((prev) => (prev === client.key ? null : prev));
      }, 2200);
    }
  };

  if (isLoading && clients === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#7B6E62]">
        <Loader2 className="h-4 w-4 animate-spin text-[#C59B76]" />
        <span>Učitavanje baze klijentkinja...</span>
      </div>
    );
  }

  if (clients === null) {
    return (
      <div className="rounded-2xl border border-dashed border-[#C59B76]/40 bg-[#FFFDF9] p-8 text-center">
        <Users className="mx-auto h-7 w-7 text-[#C59B76]" />
        <p className="mt-3 text-sm font-medium text-[#1F1D1B]">
          Baza klijentkinja još nije sinhronizovana
        </p>
        <p className="mt-1 text-xs text-[#7B6E62] max-w-md mx-auto">
          Objavite novu verziju Google skripte (Code.gs) pa kliknite „Osvježi“ u gornjem uglu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="font-serif text-xl font-medium text-[#1F1D1B]">
            Baza klijentkinja ({clients.length})
          </h4>
          <p className="text-xs text-[#7A6D60]">
            Istorija posjeta, potrošnja i lične bilješke salona
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7E70]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pretraži ime, broj, bilješku..."
            className="w-full rounded-full border border-[#C59B76]/35 bg-[#FFFDF9] pl-8 pr-3.5 py-2 text-xs text-[#1F1D1B] placeholder:text-[#9A8D80] focus:border-[#C59B76] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-12 text-center text-sm text-[#7B6E62]">
          {clients.length === 0
            ? 'Još nema evidentiranih klijentkinja. Svaki zakazani termin automatski dodaje klijentkinju ovdje.'
            : 'Nema rezultata za unesenu pretragu.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((client) => {
            const initials = client.name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join('');
            const isExpanded = expandedKey === client.key;
            const draftNote = noteDrafts[client.key] ?? client.note;
            const waPhone = normalizePhoneForWhatsApp(client.phone);

            return (
              <div
                key={client.key}
                className="rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1F1D1B] font-serif text-base font-medium text-[#DFC3A6]">
                      {initials || 'K'}
                    </div>
                    <div>
                      <h5 className="font-serif text-xl font-medium text-[#1F1D1B] leading-tight">
                        {client.name}
                      </h5>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B6056]">
                        {client.phone && (
                          <a
                            href={`tel:${client.phone}`}
                            className="inline-flex items-center gap-1 hover:text-[#1F1D1B]"
                          >
                            <Phone className="h-3 w-3 text-[#C59B76]" />
                            {client.phone}
                          </a>
                        )}
                        {client.email && (
                          <span className="inline-flex items-center gap-1 text-[#B76E79]">
                            <Mail className="h-3 w-3" />
                            {client.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#EFE6DD] px-2.5 py-1 text-[11px] font-semibold text-[#1F1D1B]">
                      {client.confirmedVisits}{' '}
                      {client.confirmedVisits === 1 ? 'posjeta' : 'posjeta'}
                    </span>
                    <span className="rounded-full bg-[#4E8360]/12 border border-[#4E8360]/25 px-2.5 py-1 text-[11px] font-semibold text-[#2F6241]">
                      {client.totalSpentKm} KM
                    </span>
                  </div>
                </div>

                {client.lastDate && (
                  <p className="mt-2.5 text-xs text-[#7A6D60]">
                    Posljednji termin:{' '}
                    <strong className="text-[#1F1D1B]">
                      {formatDateReadable(client.lastDate)}
                    </strong>
                    {client.lastService ? ` • ${client.lastService}` : ''}
                  </p>
                )}

                {/* Quick Client Actions */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onQuickBookClient({
                        name: client.name,
                        phone: client.phone,
                        email: client.email,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1F1D1B] px-3.5 py-1.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#312C28] cursor-pointer"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[#DFC3A6]" />
                    <span>+ Zakaži</span>
                  </button>

                  {client.phone && (
                    <a
                      href={`tel:${client.phone}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#5E544A] hover:bg-[#EFE6DD]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#C59B76]" />
                      <span>Pozovi</span>
                    </a>
                  )}

                  {waPhone && (
                    <a
                      href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                        `Zdravo ${client.name.split(' ')[0]}, javljam se iz ${SALON_CONFIG.studioName}!`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#3F7A54]/35 bg-[#F2F8F4] px-3 py-1.5 text-xs font-medium text-[#2A593B] hover:bg-[#E4F1E8]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedKey(isExpanded ? null : client.key)
                    }
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-[#C59B76]/30 px-3 py-1.5 text-[11px] font-medium text-[#6B5F54] hover:bg-[#EFE6DD] cursor-pointer"
                  >
                    <StickyNote className="h-3 w-3 text-[#C59B76]" />
                    <span>{isExpanded ? 'Sakrij detalje' : 'Bilješka i istorija'}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Expanded Salon Note & Visit History */}
                {isExpanded && (
                  <div className="mt-4 space-y-3 border-t border-[#C59B76]/18 pt-3.5">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                        Lična bilješka salona (oblik, boje, napomene)
                      </label>
                      <textarea
                        rows={2}
                        value={draftNote}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [client.key]: e.target.value,
                          }))
                        }
                        placeholder="npr. Voli mliječni gel, badem oblik, kraća dužina..."
                        className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B] focus:border-[#C59B76] focus:outline-none"
                      />
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={savingKey === client.key}
                          onClick={() => void handleSave(client)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#2E5E40] px-4 py-1.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#254D34] disabled:opacity-50 cursor-pointer"
                        >
                          {savingKey === client.key ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {savedKey === client.key
                              ? 'Bilješka sačuvana ✓'
                              : 'Sačuvaj bilješku'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {client.history.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1.5">
                          Istorija termina
                        </p>
                        <div className="space-y-1.5">
                          {client.history.slice(0, 8).map((h) => (
                            <div
                              key={h.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs"
                            >
                              <span className="text-[#1F1D1B] font-medium">
                                {formatDateReadable(h.date)} u {h.time}
                              </span>
                              <span className="text-[#6B6056]">
                                {h.services} • <strong>{h.priceKm} KM</strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
