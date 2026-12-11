import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  Plus, 
  FileText,
  Copy,
  Check,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Booking, NavigationMenu, Room, LayoutConfig, getEffectiveRoomCapacity } from '../types';
import { exportBookingsToCSV } from '../utils/csvExport';
import { getTodayDateString } from '../data/initialBookings';
import { getRoomNamesList } from '../utils/validation';

interface DashboardViewProps {
  bookings: Booking[];
  rooms: Room[];
  layouts?: LayoutConfig[];
  onNavigate: (menu: NavigationMenu) => void;
}

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function formatIndonesianDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return `${INDONESIAN_DAYS[d.getDay()]}, ${parts[2]} ${INDONESIAN_MONTHS[parts[1] - 1]} ${parts[0]}`;
}

function getRoomCapacityForBooking(booking: Booking, rooms: Room[]): number {
  const names = booking.room_names && booking.room_names.length > 0
    ? booking.room_names
    : getRoomNamesList(booking.room_name);

  const sum = names.reduce((acc, name) => {
    const found = rooms.find(
      (r) =>
        r.floor === booking.floor &&
        r.name.toLowerCase() === name.trim().toLowerCase()
    ) || rooms.find((r) => r.name.toLowerCase() === name.trim().toLowerCase());
    const baseCap = found ? found.capacity : 25;
    return acc + getEffectiveRoomCapacity(baseCap, booking.room_layout, { floor: booking.floor, name });
  }, 0);

  return sum > 0 ? sum : getEffectiveRoomCapacity(25, booking.room_layout);
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  bookings,
  rooms,
  onNavigate
}) => {
  // Pagination & display limit (default 5)
  const [itemsPerPage, setItemsPerPage] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal states
  const [selectedBookingForDetail, setSelectedBookingForDetail] = useState<Booking | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const todayStr = getTodayDateString(0);
  const tomorrowStr = getTodayDateString(1);

  const todayBookingsCount = useMemo(() => {
    return bookings.filter((b) => b.booking_date === todayStr).length;
  }, [bookings, todayStr]);

  const tomorrowBookingsCount = useMemo(() => {
    return bookings.filter((b) => b.booking_date === tomorrowStr).length;
  }, [bookings, tomorrowStr]);

  // Ruangan yang belum memiliki agenda sama sekali pada hari ini
  const availableRoomsToday = useMemo(() => {
    const bookedRoomKeysToday = new Set<string>();
    bookings
      .filter((b) => b.booking_date === todayStr)
      .forEach((b) => {
        const roomsList = b.room_names && b.room_names.length > 0 
          ? b.room_names 
          : getRoomNamesList(b.room_name);
        roomsList.forEach((rName) => bookedRoomKeysToday.add(`${b.floor}:${rName.trim()}`));
      });
    return rooms.filter((r) => !bookedRoomKeysToday.has(`${r.floor}:${r.name}`));
  }, [bookings, rooms, todayStr]);

  const availableRoomsSummary = useMemo(() => {
    const nameCounts: Record<string, number> = {};
    rooms.forEach((r) => {
      nameCounts[r.name] = (nameCounts[r.name] || 0) + 1;
    });
    return availableRoomsToday
      .map((r) => (nameCounts[r.name] > 1 ? `${r.name} (Lt ${r.floor})` : r.name))
      .join(', ');
  }, [availableRoomsToday, rooms]);

  // Urutkan seluruh jadwal berurutan berdasarkan tanggal terbaru di paling atas
  const sortedBookings = useMemo(() => {
    return [...bookings].sort((a, b) => {
      if (a.booking_date !== b.booking_date) {
        return b.booking_date.localeCompare(a.booking_date);
      }
      if (a.start_time !== b.start_time) {
        return b.start_time.localeCompare(a.start_time);
      }
      return b.id - a.id;
    });
  }, [bookings]);

  const totalPages = Math.max(1, Math.ceil(sortedBookings.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const displayedBookings = useMemo(() => {
    return sortedBookings.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedBookings, startIndex, itemsPerPage]);

  const handleChangeItemsPerPage = (limit: number) => {
    setItemsPerPage(limit);
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    exportBookingsToCSV(sortedBookings, `jadwal_ruangan_learning_center_${todayStr}.csv`);
  };

  const handleCopyPass = (b: Booking) => {
    const text = `BUKTI PEMINJAMAN RUANGAN - LEARNING CENTER\nNomor ID: #${b.id}\nRuangan: ${b.room_name} (Lantai ${b.floor})\nTanggal: ${b.booking_date}\nJam: ${b.start_time} - ${b.end_time} WIB\nAgenda: ${b.event_name}\nPeminjam: ${b.booker_name}\nUnit Kerja: ${b.work_unit}\nLayout Ruangan: ${b.room_layout || 'Classroom'}\nJumlah Peserta: ${b.participant_count} Orang`;
    navigator.clipboard.writeText(text);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-zinc-200">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-6 h-6 rounded-md bg-white border border-zinc-200 p-0.5 flex items-center justify-center shadow-2xs shrink-0">
              <img 
                src="/assets/icons/classroom-training.png" 
                alt="Learning Center" 
                className="w-full h-full object-contain"
              />
            </div>
            <span className="text-xs font-bold text-red-600 uppercase tracking-wider font-mono">
              LEARNING CENTER · DASHBOARD
            </span>
          </div>
          <h2 className="text-2xl font-bold text-zinc-950 tracking-tight">
            Pengelolaan Ruangan Learning Center
          </h2>
          <p className="text-sm text-zinc-600 mt-0.5">
            Dashboard pemantauan jadwal peminjaman dan ketersediaan ruangan Learning Center secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-100 transition-colors shadow-xs whitespace-nowrap cursor-pointer"
          >
            <img src="/assets/icons/download.png" alt="" className="w-4 h-4 object-contain" />
            <span>Unduh CSV</span>
          </button>
          <button
            onClick={() => onNavigate('booking')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors shadow-sm shadow-red-600/30 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Booking Ruangan</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Agenda Hari Ini */}
        <div className="p-4 bg-white rounded-xl border border-zinc-200 shadow-xs relative overflow-hidden lc-card lc-card-hover lc-sweep">
          <div className="absolute top-0 left-0 right-0 h-1 bg-red-600"></div>
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
            <span>Agenda Hari Ini</span>
            <img src="/assets/icons/clock.png" alt="" className="w-6 h-6 object-contain" />
          </div>
          <p className="text-2xl font-bold text-zinc-950 font-mono tabular-nums mt-2">
            {todayBookingsCount} <span className="text-xs font-normal text-zinc-500">Kegiatan</span>
          </p>
          <p className="mt-2 text-[11px] text-zinc-500 font-mono tabular-nums">
            {formatIndonesianDate(todayStr)}
          </p>
        </div>

        {/* Card 2: Agenda Besok */}
        <div className="p-4 bg-white rounded-xl border border-zinc-200 shadow-xs relative overflow-hidden lc-card lc-card-hover lc-sweep">
          <div className="absolute top-0 left-0 right-0 h-1 bg-orange-500"></div>
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
            <span>Agenda Besok</span>
            <img src="/assets/icons/calendar.png" alt="" className="w-6 h-6 object-contain" />
          </div>
          <p className="text-2xl font-bold text-zinc-950 font-mono tabular-nums mt-2">
            {tomorrowBookingsCount} <span className="text-xs font-normal text-zinc-500">Kegiatan</span>
          </p>
          <p className="mt-2 text-[11px] text-zinc-500 font-mono tabular-nums">
            {formatIndonesianDate(tomorrowStr)}
          </p>
        </div>

        {/* Card 3: Jumlah Ruangan Kosong / Available */}
        <div className="p-4 bg-white rounded-xl border border-zinc-200 shadow-xs relative overflow-hidden lc-card lc-card-hover lc-sweep">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-600"></div>
          <div className="flex items-center justify-between text-zinc-500 text-xs font-semibold">
            <span>Ruangan Kosong / Available</span>
            <img src="/assets/icons/home.png" alt="" className="w-6 h-6 object-contain" />
          </div>
          <p className="text-2xl font-bold text-zinc-950 font-mono tabular-nums mt-2">
            {availableRoomsToday.length} <span className="text-xs font-normal text-zinc-500">dari {rooms.length} Ruang Bebas</span>
          </p>
          <p className="text-[11px] text-emerald-700 font-medium mt-2 truncate" title={availableRoomsToday.length > 0 ? availableRoomsSummary : 'Semua ruangan memiliki jadwal hari ini'}>
            {availableRoomsToday.length > 0 
              ? `Tersedia: ${availableRoomsSummary}`
              : 'Semua ruangan terjadwal hari ini'}
          </p>
        </div>
      </div>

      {/* Daftar Jadwal Table (Urut Tanggal) */}
      <div className="bg-white rounded-xl border border-zinc-200 shadow-xs overflow-hidden lc-card">
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/80 gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <img src="/assets/icons/calendar.png" alt="" className="w-4 h-4 object-contain shrink-0" />
            <h3 className="text-xs font-bold text-zinc-950">
              Daftar Jadwal Kegiatan
            </h3>
            <span aria-hidden="true" className="text-zinc-300">·</span>
            <span className="text-xs font-mono tabular-nums text-zinc-500">
              {sortedBookings.length} Data
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-600 font-medium">Tampilkan:</span>
            <div className="inline-flex items-center p-0.5 bg-zinc-200/70 rounded-lg">
              {[5, 10, 15, 20].map((limit) => (
                <button
                  key={limit}
                  type="button"
                  onClick={() => handleChangeItemsPerPage(limit)}
                  className={`px-2.5 py-1 text-[11px] font-mono tabular-nums font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    itemsPerPage === limit
                      ? 'bg-white text-zinc-950 shadow-2xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {limit}
                </button>
              ))}
            </div>
          </div>
        </div>

        {sortedBookings.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 mx-auto flex items-center justify-center mb-3">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-zinc-900">
              Belum ada jadwal terdaftar
            </h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
              Mulai reservasi ruangan Learning Center untuk menampilkan agenda kegiatan di sini.
            </p>
            <button
              onClick={() => onNavigate('booking')}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Jadwal Baru</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-100/80 text-zinc-700 border-b border-zinc-200 font-bold">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">ID</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Waktu (WIB)</th>
                  <th className="py-3 px-4 min-w-[150px]">Ruangan</th>
                  <th className="py-3 px-3 text-center">Lantai</th>
                  <th className="py-3 px-4 min-w-[280px] sm:min-w-[340px]">Agenda Kegiatan</th>
                  <th className="py-3 px-4">Peminjam</th>
                  <th className="py-3 px-4">Unit Kerja</th>
                  <th className="py-3 px-3">Layout</th>
                  <th className="py-3 px-3 text-right">Peserta</th>
                  <th className="py-3 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {displayedBookings.map((b) => {
                  const isToday = b.booking_date === todayStr;
                  const isTomorrow = b.booking_date === tomorrowStr;
                  const isPast = b.booking_date < todayStr;
                  const isCombined = (b.room_names && b.room_names.length > 1) || b.room_name.includes('+');

                  return (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedBookingForDetail(b)}
                      className={`transition-colors cursor-pointer ${
                        isToday
                          ? 'bg-gradient-to-r from-red-50/90 via-orange-50/80 to-amber-50/60 hover:from-red-100/80 hover:via-orange-100/75 hover:to-amber-100/60'
                          : isPast
                          ? 'text-zinc-500 hover:bg-zinc-50'
                          : 'hover:bg-orange-50/40'
                      }`}
                    >
                      <td className={`py-3 px-4 font-mono tabular-nums text-center font-semibold ${
                        isToday ? 'text-red-700' : 'text-zinc-500'
                      }`}>
                        #{b.id}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className={`font-mono tabular-nums font-semibold ${
                          isToday ? 'text-red-950' : 'text-zinc-900'
                        }`}>
                          {b.booking_date}
                        </div>
                        <div className={`text-[11px] ${
                          isToday
                            ? 'font-bold text-red-600'
                            : isTomorrow
                            ? 'font-semibold text-orange-600'
                            : isPast
                            ? 'font-medium text-zinc-400'
                            : 'font-medium text-zinc-500'
                        }`}>
                          {isToday ? 'Hari Ini' : isTomorrow ? 'Besok' : formatIndonesianDate(b.booking_date).split(',')[0]}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-red-600 whitespace-nowrap font-semibold">
                        {b.start_time} - {b.end_time}
                      </td>
                      <td className="py-3 px-4">
                        <div className={`font-semibold ${isToday ? 'text-red-950' : 'text-zinc-950'}`}>
                          {b.room_name}
                        </div>
                        {isCombined && (
                          <div className="text-[11px] text-orange-700 font-medium">
                            Partisi Dibuka
                          </div>
                        )}
                      </td>
                      <td className={`py-3 px-3 text-center font-mono tabular-nums font-semibold whitespace-nowrap ${
                        isToday ? 'text-red-900' : 'text-zinc-700'
                      }`}>
                        Lt {b.floor}
                      </td>
                      <td className={`py-3 px-4 min-w-[280px] sm:min-w-[340px] max-w-md ${isToday ? 'text-red-950' : 'text-zinc-900'}`}>
                        <span className={`leading-snug ${isToday ? 'font-bold' : 'font-medium'}`} title={b.event_name}>
                          {b.event_name}
                        </span>
                      </td>
                      <td className={`py-3 px-4 font-semibold whitespace-nowrap ${
                        isToday ? 'text-red-950' : 'text-zinc-950'
                      }`}>
                        {b.booker_name}
                      </td>
                      <td className={`py-3 px-4 whitespace-nowrap ${
                        isToday ? 'text-red-900/80 font-medium' : 'text-zinc-600'
                      }`}>
                        {b.work_unit}
                      </td>
                      <td className={`py-3 px-3 whitespace-nowrap ${
                        isToday ? 'text-red-900 font-medium' : 'text-zinc-700'
                      }`}>
                        {b.room_layout || 'Classroom'}
                      </td>
                      <td className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        isToday ? 'text-red-950' : 'text-zinc-800'
                      }`}>
                        {b.participant_count} Orang
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBookingForDetail(b);
                          }}
                          title="Lihat Bukti Booking"
                          className="p-1.5 text-zinc-600 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {sortedBookings.length > 0 && (
          <div className="px-5 py-3 border-t border-zinc-200 bg-zinc-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-[11px] text-zinc-600 font-mono tabular-nums">
              Menampilkan {startIndex + 1}–{Math.min(startIndex + itemsPerPage, sortedBookings.length)} dari {sortedBookings.length} kelas
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <span className="px-2 text-[11px] font-mono tabular-nums font-semibold text-zinc-700 whitespace-nowrap">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                  disabled={safePage === totalPages}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-300 rounded-md hover:bg-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail Modal / Digital Booking Pass */}
      {selectedBookingForDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setSelectedBookingForDetail(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header in Red-Orange Gradient */}
            <div className="bg-gradient-to-r from-red-600 via-red-600 to-orange-500 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-md shrink-0">
                  <img
                    src="/assets/icons/certificate.png"
                    alt="Digital Booking Pass"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-200 block leading-tight">
                    LEARNING CENTER
                  </span>
                  <h4 className="font-bold text-base leading-tight">Digital Booking Pass</h4>
                  <p className="text-xs text-orange-100 font-medium">Pengelolaan Ruangan Learning Center</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedBookingForDetail(null)}
                className="text-white/80 hover:text-white p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-200 flex justify-between items-center font-mono">
                <span className="text-xs text-zinc-500 font-semibold">ID PEMINJAMAN</span>
                <span className="text-sm font-bold text-red-600">#{selectedBookingForDetail.id}</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Ruangan:</span>
                  <span className="font-bold text-zinc-950">{selectedBookingForDetail.room_name} (Lantai {selectedBookingForDetail.floor})</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Tanggal:</span>
                  <span className="font-mono tabular-nums font-medium text-zinc-900">{selectedBookingForDetail.booking_date}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Jam Peminjaman:</span>
                  <span className="font-mono tabular-nums font-bold text-red-600">{selectedBookingForDetail.start_time} - {selectedBookingForDetail.end_time} WIB</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Peminjam:</span>
                  <span className="font-bold text-zinc-950">{selectedBookingForDetail.booker_name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Unit Kerja:</span>
                  <span className="font-semibold text-orange-600">{selectedBookingForDetail.work_unit}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Layout Ruangan:</span>
                  <span className="font-bold text-red-600">{selectedBookingForDetail.room_layout || 'Classroom'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Agenda Kegiatan:</span>
                  <span className="font-medium text-zinc-900 text-right max-w-[220px]">{selectedBookingForDetail.event_name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-100">
                  <span className="text-zinc-500">Jumlah Peserta:</span>
                  <span className="font-bold font-mono tabular-nums text-zinc-950">
                    {selectedBookingForDetail.participant_count} Orang (Maks {getRoomCapacityForBooking(selectedBookingForDetail, rooms)})
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  onClick={() => handleCopyPass(selectedBookingForDetail)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedId ? <Check className="w-4 h-4 text-orange-600" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedId ? 'Tersalin!' : 'Salin Bukti'}</span>
                </button>
                <button
                  onClick={() => setSelectedBookingForDetail(null)}
                  className="py-2 px-4 text-xs font-bold text-white bg-black hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
