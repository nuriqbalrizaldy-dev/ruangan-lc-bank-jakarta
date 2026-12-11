import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Menu,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Booking, NavigationMenu, Room, LayoutConfig, ROOMS_MASTER, INITIAL_LAYOUTS_CONFIG } from './types';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { BookingFormView } from './components/BookingFormView';
import { TimelineView } from './components/TimelineView';
import { checkMultiDayBookingCollision, getDateRangeList } from './utils/validation';
import { supabase, isSupabaseConfigured } from './supabaseClient';

// Booking sekarang disimpan di Supabase (dibagi ke semua pengguna).
// Data ruangan & layout masih disimpan per-browser seperti sebelumnya.
const LOCAL_STORAGE_ROOMS_KEY = 'lc_rooms_master_v4';
const LOCAL_STORAGE_LAYOUTS_KEY = 'lc_layouts_master_v5';

// Memecah "Hall 1 + Hall 2" menjadi ["Hall 1", "Hall 2"]
function splitRoomNames(roomName: string): string[] {
  return (roomName || '')
    .split('+')
    .map((n) => n.trim())
    .filter(Boolean);
}

const LEGACY_ROOM_NAME_MAP: Record<string, string> = {
  'Ruang Meeting 1': 'Ruang Meeting Besar',
  'Ruang Meeting 2': 'Ruang Meeting Kecil',
  'Think Room': 'Hall 1',
  'Big Room': 'Hall 2',
  'Competent Room': 'Hall 1',
  'People Room': 'Hall 2',
  'Great Room': 'Hall 3',
  'Character Room': 'Hall 4'
};

function normalizeRoomName(roomName: string): string {
  const parts = splitRoomNames(roomName);
  if (parts.length === 0) return roomName || '';
  return parts.map((p) => LEGACY_ROOM_NAME_MAP[p] || p).join(' + ');
}

// Mengubah satu baris dari tabel Supabase menjadi objek Booking milik aplikasi
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rowToBooking(row: any): Booking {
  const roomName: string = normalizeRoomName(row.room_name ?? '');
  return {
    id: Number(row.id),
    room_name: roomName,
    room_names: splitRoomNames(roomName),
    floor: Number(row.floor),
    booking_date: row.booking_date,
    start_time: row.start_time,
    end_time: row.end_time,
    booker_name: row.booker_name,
    work_unit: row.work_unit ?? '',
    room_layout: row.room_layout || 'Classroom',
    event_name: row.event_name,
    participant_count: Number(row.participant_count),
    created_at: row.created_at
  } as Booking;
}

export default function App() {
  // 1. State Bookings (diambil dari Supabase)
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 2. State Rooms Master Data (lantai 1: Ruang Meeting Kecil = 4 & Ruang Meeting Besar = 8, lantai 2: Hall 1 & 2 = 25, Dining Room = 15, lantai 3: Hall 1-4 = 25)
  const [rooms, setRooms] = useState<Room[]>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_ROOMS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return ROOMS_MASTER;
  });

  // 3. State Layouts Master Data (bisa ditambahkan layout baru)
  const [layouts, setLayouts] = useState<LayoutConfig[]>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_LAYOUTS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_LAYOUTS_CONFIG;
  });

  const [currentMenu, setCurrentMenu] = useState<NavigationMenu>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefilledRoom, setPrefilledRoom] = useState<string | undefined>(undefined);
  const [prefilledFloor, setPrefilledFloor] = useState<1 | 2 | 3 | undefined>(undefined);
  const [prefilledTime, setPrefilledTime] = useState<string | undefined>(undefined);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // Ambil seluruh booking terbaru dari Supabase
  const fetchBookings = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoadError(
        'Konfigurasi database belum terbaca. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY sudah diisi di Vercel, lalu Redeploy.'
      );
      setLoadingBookings(false);
      return;
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('id', { ascending: false });

    if (error) {
      console.error('Gagal memuat booking dari Supabase', error);
      setLoadError('Tidak dapat memuat jadwal dari database. Periksa koneksi internet Anda.');
    } else {
      setLoadError(null);
      const rows = data ?? [];
      const legacyRows = rows.filter((row) => {
        const raw = row.room_name ?? '';
        return normalizeRoomName(raw) !== raw;
      });
      if (legacyRows.length > 0) {
        Promise.all(
          legacyRows.map((row) =>
            supabase
              .from('bookings')
              .update({ room_name: normalizeRoomName(row.room_name ?? '') })
              .eq('id', row.id)
          )
        ).catch((err) => {
          console.error('Gagal memigrasikan nama ruangan lama', err);
        });
      }
      setBookings(rows.map(rowToBooking));
    }
    setLoadingBookings(false);
  }, []);

  // Muat data saat aplikasi dibuka, lalu dengarkan perubahan secara langsung (realtime).
  // Polling 30 detik dipasang sebagai cadangan kalau koneksi realtime terputus.
  useEffect(() => {
    fetchBookings();

    if (!isSupabaseConfigured) {
      return undefined;
    }

    const channel = supabase
      .channel('bookings-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        () => {
          fetchBookings();
        }
      )
      .subscribe();

    const timer = setInterval(fetchBookings, 30000);

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchBookings]);

  // Sync rooms & layouts ke localStorage (per-browser)
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_ROOMS_KEY, JSON.stringify(rooms));
    } catch (e) {
      console.error('Failed to save rooms to localStorage', e);
    }
  }, [rooms]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_LAYOUTS_KEY, JSON.stringify(layouts));
    } catch (e) {
      console.error('Failed to save layouts to localStorage', e);
    }
  }, [layouts]);

  // Simpan booking baru (1 hari atau multi-hari) ke Supabase. Mengembalikan daftar ID baru, atau null jika gagal.
  const handleAddBooking = async (
    newBookingData: Omit<Booking, 'id'>,
    endDate?: string
  ): Promise<number[] | null> => {
    const effectiveEndDate = endDate || newBookingData.booking_date;
    const datesToBook = getDateRangeList(newBookingData.booking_date, effectiveEndDate);

    if (datesToBook.length === 0) {
      showToast('Rentang tanggal peminjaman tidak valid.');
      return null;
    }

    // Cek ulang bentrok terhadap data TERBARU di database pada seluruh rentang tanggal
    const { data: latest, error: latestError } = await supabase
      .from('bookings')
      .select('*')
      .in('booking_date', datesToBook);

    if (latestError) {
      console.error('Gagal memeriksa jadwal terbaru', latestError);
      showToast('Gagal terhubung ke database. Booking belum tersimpan, silakan coba lagi.');
      return null;
    }

    const roomNames =
      newBookingData.room_names && newBookingData.room_names.length > 0
        ? newBookingData.room_names
        : splitRoomNames(newBookingData.room_name);

    const collision = checkMultiDayBookingCollision(
      (latest ?? []).map(rowToBooking),
      roomNames,
      newBookingData.booking_date,
      effectiveEndDate,
      newBookingData.start_time,
      newBookingData.end_time,
      undefined,
      newBookingData.floor
    );

    if (collision.hasCollision) {
      showToast(collision.errorMessage || 'Jadwal bentrok dengan booking lain yang baru saja masuk.');
      fetchBookings();
      return null;
    }

    const rowsToInsert = datesToBook.map((dateStr) => ({
      room_name: newBookingData.room_name,
      floor: newBookingData.floor,
      booking_date: dateStr,
      start_time: newBookingData.start_time,
      end_time: newBookingData.end_time,
      booker_name: newBookingData.booker_name,
      work_unit: newBookingData.work_unit,
      room_layout: newBookingData.room_layout || 'Classroom',
      event_name: newBookingData.event_name,
      participant_count: newBookingData.participant_count
    }));

    const { data, error } = await supabase
      .from('bookings')
      .insert(rowsToInsert)
      .select();

    if (error || !data || data.length === 0) {
      console.error('Gagal menyimpan booking ke Supabase', error);
      showToast('Gagal menyimpan booking ke database. Silakan coba lagi.');
      return null;
    }

    const savedList = data.map(rowToBooking);
    setBookings((prev) => {
      const existingIds = new Set(prev.map((b) => b.id));
      const fresh = savedList.filter((s) => !existingIds.has(s.id));
      return [...fresh.reverse(), ...prev];
    });

    if (savedList.length === 1) {
      showToast(`Peminjaman #${savedList[0].id} (${savedList[0].room_name}) berhasil disimpan!`);
    } else {
      showToast(
        `${savedList.length} hari peminjaman (${savedList[0].room_name}, ${datesToBook[0]} s.d. ${datesToBook[datesToBook.length - 1]}) berhasil disimpan!`
      );
    }

    return savedList.map((s) => s.id);
  };

  // Handler: Update Nama Ruangan & Kapasitas Maksimal
  const handleUpdateRoom = (
    roomId: string, 
    newName: string, 
    newCapacity: number, 
    newDescription: string,
    updateExistingBookings: boolean
  ) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;

    const oldName = targetRoom.name;

    // Update rooms list
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          return {
            ...r,
            name: newName,
            capacity: newCapacity,
            description: newDescription
          };
        }
        return r;
      })
    );

    // Jika nama berubah dan user memilih cascade ke existing bookings (di database)
    if (updateExistingBookings && oldName !== newName) {
      supabase
        .from('bookings')
        .update({ room_name: newName })
        .eq('room_name', oldName)
        .then(({ error }) => {
          if (error) {
            console.error('Gagal memperbarui nama ruangan pada booking', error);
            showToast('Nama ruangan pada jadwal gagal diperbarui di database.');
          }
          fetchBookings();
        });
    }

    showToast(`Ruangan "${newName}" berhasil diperbarui (Kapasitas: ${newCapacity} orang).`);
  };

  // Handler: Tambah Ruangan Baru
  const handleAddRoom = (newRoomData: Omit<Room, 'id'>): { success: boolean; message: string } => {
    const trimmedName = newRoomData.name.trim();
    if (!trimmedName) {
      return { success: false, message: 'Nama ruangan wajib diisi.' };
    }

    const isDuplicate = rooms.some(
      (r) => r.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      return { success: false, message: `Ruangan dengan nama "${trimmedName}" sudah ada.` };
    }

    const roomId = `room-${trimmedName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString().slice(-4)}`;
    const newRoom: Room = {
      ...newRoomData,
      id: roomId,
      name: trimmedName,
      capacity: Number(newRoomData.capacity) || 20,
      facilities: newRoomData.facilities && newRoomData.facilities.length > 0 
        ? newRoomData.facilities 
        : ['AC Sentral', 'High-Speed Wi-Fi', 'Smart TV / Proyektor']
    };

    setRooms((prev) => [...prev, newRoom]);
    showToast(`Ruangan baru "${trimmedName}" (Lantai ${newRoom.floor}) berhasil ditambahkan!`);
    return { success: true, message: `Ruangan "${trimmedName}" berhasil didaftarkan!` };
  };

  // Handler: Hapus Ruangan (jika tidak ada booking)
  const handleDeleteRoom = (roomId: string): { success: boolean; message: string } => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return { success: false, message: 'Ruangan tidak ditemukan.' };

    const isUsed = bookings.some((b) => b.room_name === target.name);
    if (isUsed) {
      return {
        success: false,
        message: `Ruangan "${target.name}" tidak dapat dihapus karena masih ada riwayat jadwal booking. Batalkan jadwal terkait terlebih dahulu.`
      };
    }

    setRooms((prev) => prev.filter((r) => r.id !== roomId));
    showToast(`Ruangan "${target.name}" telah dihapus.`);
    return { success: true, message: `Ruangan "${target.name}" berhasil dihapus.` };
  };

  // Handler: Tambah Layout Baru
  const handleAddLayout = (name: string, description: string): boolean => {
    const normalizedName = name.trim();
    const exists = layouts.some((l) => l.name.toLowerCase() === normalizedName.toLowerCase());
    if (exists) return false;

    const newLayout: LayoutConfig = {
      id: `layout-${Date.now()}`,
      name: normalizedName,
      description: description.trim(),
      isCustom: true
    };

    setLayouts((prev) => [...prev, newLayout]);
    showToast(`Layout baru "${normalizedName}" berhasil ditambahkan!`);
    return true;
  };

  // Handler: Hapus Layout Kustom
  const handleDeleteLayout = (layoutId: string): { success: boolean; message: string } => {
    const target = layouts.find((l) => l.id === layoutId);
    if (!target) return { success: false, message: 'Layout tidak ditemukan.' };

    // Cek apakah ada booking yang sedang menggunakan layout ini
    const isUsed = bookings.some((b) => (b.room_layout || 'Classroom') === target.name);
    if (isUsed) {
      return {
        success: false,
        message: `Layout "${target.name}" sedang digunakan oleh agenda booking yang terdaftar. Harap ganti layout agenda tersebut terlebih dahulu.`
      };
    }

    setLayouts((prev) => prev.filter((l) => l.id !== layoutId));
    showToast(`Layout "${target.name}" telah dihapus.`);
    return { success: true, message: `Layout "${target.name}" berhasil dihapus.` };
  };

  // Handler: Reset master data ruangan & layout ke default awal (hanya di browser ini)
  const handleResetToDefaults = () => {
    setRooms(ROOMS_MASTER);
    setLayouts(INITIAL_LAYOUTS_CONFIG);
    showToast('Nama ruangan, kapasitas (20 orang), dan layout telah dikembalikan ke default.');
  };

  const handleNavigateToBookingWithPrefill = (
    roomName: string,
    time: string,
    date?: string,
    floor?: 1 | 2 | 3
  ) => {
    setPrefilledRoom(roomName);
    setPrefilledFloor(floor);
    setPrefilledTime(time);
    setPrefilledDate(date);
    setCurrentMenu('booking');
  };

  const menuLabels: Record<NavigationMenu, string> = {
    dashboard: 'Jadwal & Dashboard',
    booking: 'Formulir Peminjaman Ruangan',
    timeline: 'Timeline Ketersediaan'
  };

  const mobileItems: { id: NavigationMenu; icon: string }[] = [
    { id: 'dashboard', icon: '/assets/icons/calendar.png' },
    { id: 'booking', icon: '/assets/icons/checklist.png' },
    { id: 'timeline', icon: '/assets/icons/chart-up.png' }
  ];

  // Setiap pindah menu, kembali ke bagian atas halaman
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [currentMenu]);

  const EASE = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="lc-canvas min-h-screen flex flex-col md:flex-row text-zinc-900">
      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            role="status"
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="fixed top-4 right-4 z-50 max-w-[calc(100vw-2rem)] bg-zinc-950/95 backdrop-blur text-white px-4 py-3 rounded-2xl shadow-2xl shadow-black/30 flex items-center gap-2.5 text-xs font-semibold border border-white/10"
          >
            <motion.span
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.1 }}
              className="inline-flex"
            >
              <CheckCircle2 className="w-4 h-4 text-orange-500 shrink-0" />
            </motion.span>
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Top Header */}
      <header className="md:hidden bg-zinc-950 text-white px-4 py-2.5 border-b border-white/10 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5 select-none">
          <div className="w-9 h-9 rounded-lg bg-white p-1 flex items-center justify-center shadow-md shrink-0">
            <img
              src="/assets/icons/graduation-cap.png"
              alt="Learning Center"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-xs font-bold leading-tight text-white">Pengelolaan Ruangan Learning Center</h1>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileMenuOpen}
          className="p-1.5 text-zinc-400 hover:text-white rounded-lg focus:outline-none"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={mobileMenuOpen ? 'x' : 'menu'}
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="inline-flex"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </motion.span>
          </AnimatePresence>
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: EASE }}
            className="md:hidden bg-zinc-950 border-b border-white/10 overflow-hidden z-40"
          >
            <div className="px-4 py-3 space-y-1">
              {mobileItems.map((item, i) => (
                <motion.button
                  key={item.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, ease: EASE, delay: 0.05 + i * 0.06 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setCurrentMenu(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-left ${
                    currentMenu === item.id
                      ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white'
                      : 'text-zinc-300'
                  }`}
                >
                  <span className="w-6 h-6 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0">
                    <img src={item.icon} alt="" className="w-full h-full object-contain" />
                  </span>
                  <span>{menuLabels[item.id]}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <div className="hidden md:flex">
        <Sidebar
          currentMenu={currentMenu}
          onSelectMenu={(menu) => {
            setCurrentMenu(menu);
            if (menu !== 'booking') {
              setPrefilledRoom(undefined);
              setPrefilledFloor(undefined);
              setPrefilledTime(undefined);
              setPrefilledDate(undefined);
            }
          }}
          bookingCount={bookings.length}
        />
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="hidden md:flex items-center justify-between px-8 py-3.5 bg-white/75 backdrop-blur-md border-b border-zinc-200/80 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 text-xs text-zinc-500 font-medium">
            <div className="flex items-center gap-2 select-none">
              <img
                src="/assets/icons/graduation-cap.png"
                alt="Learning Center"
                className="w-7 h-7 object-contain shrink-0"
              />
              <span className="text-zinc-900 font-bold tracking-tight">
                Pengelolaan Ruangan Learning Center
              </span>
            </div>
            <span className="text-zinc-300 font-normal">/</span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={currentMenu}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="text-red-600 font-bold"
              >
                {menuLabels[currentMenu]}
              </motion.span>
            </AnimatePresence>
          </div>
        </header>

        {/* Viewport Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence>
            {loadError && (
              <motion.div
                key="load-error"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="overflow-hidden"
              >
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="flex-1 font-bold">{loadError}</span>
                  <button
                    onClick={fetchBookings}
                    className="font-bold text-red-700 hover:underline shrink-0"
                  >
                    Coba lagi
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {loadingBookings && !loadError && (
            <div className="mb-4 flex items-center gap-3 text-xs font-semibold text-zinc-500">
              <span className="lc-shimmer inline-block h-2.5 w-28 rounded-full" />
              <span>Memuat jadwal dari database...</span>
            </div>
          )}

          {/* Transisi antar menu: halaman lama memudar keluar, halaman baru naik halus */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentMenu}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: EASE }}
            >
              {currentMenu === 'dashboard' && (
                <DashboardView
                  bookings={bookings}
                  rooms={rooms}
                  layouts={layouts}
                  onNavigate={(menu) => setCurrentMenu(menu)}
                />
              )}

              {currentMenu === 'booking' && (
                <BookingFormView
                  bookings={bookings}
                  rooms={rooms}
                  layouts={layouts}
                  onAddBooking={handleAddBooking}
                  onNavigate={(menu) => setCurrentMenu(menu)}
                  prefilledRoom={prefilledRoom}
                  prefilledFloor={prefilledFloor}
                  prefilledTime={prefilledTime}
                  prefilledDate={prefilledDate}
                />
              )}

              {currentMenu === 'timeline' && (
                <TimelineView
                  bookings={bookings}
                  rooms={rooms}
                  onNavigateToBookingWithPrefill={handleNavigateToBookingWithPrefill}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
