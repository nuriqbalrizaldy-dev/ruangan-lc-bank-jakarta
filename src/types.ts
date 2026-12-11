/**
 * Type definitions and Master Data for Learning Center Room Booking System
 */

export interface Room {
  id: string;
  name: string;
  floor: 1 | 2 | 3;
  capacity: number;
  description: string;
  facilities: string[];
}

export type RoomLayout = string;

export const DEFAULT_LAYOUTS: string[] = ['Classroom', 'U-Shape', 'Theater', 'Round Table'];

export const LAYOUT_CAPACITY_PER_ROOM: Record<string, number> = {
  'Round Table': 10,
  'U-Shape': 14,
  Classroom: 20,
  Theater: 25
};

export function isFixedCapacityRoom(floor?: number, roomName?: string): boolean {
  if (floor === 1) return true;
  if (roomName && roomName.trim().toLowerCase() === 'dining room') return true;
  return false;
}

export function getEffectiveRoomCapacity(
  roomCapacity: number,
  layoutName?: string,
  room?: { floor?: number; name?: string }
): number {
  if (room && isFixedCapacityRoom(room.floor, room.name)) {
    return roomCapacity;
  }
  if (!layoutName) return roomCapacity;
  const normalized = layoutName.trim().toLowerCase();
  const matchedEntry = Object.entries(LAYOUT_CAPACITY_PER_ROOM).find(
    ([key]) => key.toLowerCase() === normalized
  );
  if (!matchedEntry) return roomCapacity;
  return Math.min(roomCapacity, matchedEntry[1]);
}

export interface LayoutConfig {
  id: string;
  name: string;
  description?: string;
  isCustom?: boolean;
}

export const INITIAL_LAYOUTS_CONFIG: LayoutConfig[] = [
  { id: 'classroom', name: 'Classroom', description: 'Meja dan kursi menghadap panggung/layar (maks 20 orang/ruang)' },
  { id: 'u-shape', name: 'U-Shape', description: 'Meja melingkar tapal kuda (maks 14 orang/ruang)' },
  { id: 'theater', name: 'Theater', description: 'Susunan kursi biasa atau kursi kuliah (kursi yang ada mejanya) menghadap panggung (maks 25 orang/ruang)' },
  { id: 'round-table', name: 'Round Table', description: 'Meja bundar berkelompok (maks 10 orang/ruang)' }
];

export interface Booking {
  id: number;
  room_name: string;
  room_names?: string[];
  floor: number;
  booking_date: string; // YYYY-MM-DD
  start_time: string;   // HH:MM
  end_time: string;     // HH:MM
  booker_name: string;
  work_unit: string;
  room_layout: RoomLayout;
  event_name: string;
  participant_count: number;
  created_at?: string;
}

export const ROOMS_MASTER: Room[] = [
  // Lantai 1
  {
    id: 'meeting-kecil',
    name: 'Ruang Meeting Kecil',
    floor: 1,
    capacity: 4,
    description: 'Ruang rapat terbatas, wawancara khusus, dan diskusi privat.',
    facilities: ['Display Monitor 43"', 'Whiteboard Kaca', 'AC Sentral', 'Ergonomic Chairs', 'Power Socket per Meja']
  },
  {
    id: 'meeting-besar',
    name: 'Ruang Meeting Besar',
    floor: 1,
    capacity: 8,
    description: 'Ruang rapat koordinasi unit kerja, presentasi internal, dan diskusi terarah.',
    facilities: ['Smart TV 55"', 'Whiteboard Kaca', 'Video Conference Cam', 'AC Sentral', 'High-Speed Wi-Fi']
  },
  // Lantai 2
  {
    id: 'lt2-hall-1',
    name: 'Hall 1',
    floor: 2,
    capacity: 25,
    description: 'Ruang pelatihan fleksibel Lantai 2 untuk workshop, diskusi tim, dan presentasi teknis.',
    facilities: ['Smart TV 65"', 'Whiteboard Kaca', 'Video Conference Cam', 'AC Sentral', 'High-Speed Wi-Fi']
  },
  {
    id: 'lt2-hall-2',
    name: 'Hall 2',
    floor: 2,
    capacity: 25,
    description: 'Ruang pelatihan utama Lantai 2 dengan tata ruang fleksibel untuk seminar dan workshop.',
    facilities: ['Proyektor HD Laser', 'Sound System & Mic Wireless', 'Flipchart', 'AC Sentral', 'Power Outlet per Meja']
  },
  {
    id: 'lt2-dining-room',
    name: 'Dining Room',
    floor: 2,
    capacity: 15,
    description: 'Ruang makan, jamuan peserta pelatihan, dan area ramah tamah di Lantai 2.',
    facilities: ['Meja & Kursi Dining', 'Buffet Counter', 'Audio Background', 'AC Sentral', 'High-Speed Wi-Fi']
  },
  // Lantai 3
  {
    id: 'lt3-hall-1',
    name: 'Hall 1',
    floor: 3,
    capacity: 25,
    description: 'Ruang pelatihan dan sertifikasi kompetensi Lantai 3 dengan dukungan perangkat presentasi.',
    facilities: ['Proyektor Full HD', 'Podium Pengajar', 'Dual Screen Display', 'AC Sentral', 'Ergonomic Chairs']
  },
  {
    id: 'lt3-hall-2',
    name: 'Hall 2',
    floor: 3,
    capacity: 25,
    description: 'Ruang pelatihan interpersonal skill, sesi coaching, dan workshop kolaboratif Lantai 3.',
    facilities: ['Smart Board Interaktif', 'Microphone Condenser', 'AC Sentral', 'High-Speed Wi-Fi']
  },
  {
    id: 'lt3-hall-3',
    name: 'Hall 3',
    floor: 3,
    capacity: 25,
    description: 'Ruang seminar eksekutif, rapat koordinasi pimpinan, dan briefing strategis Lantai 3.',
    facilities: ['Video Wall 4K', 'Boundary Microphone System', 'Executive Seats', 'AC Sentral']
  },
  {
    id: 'lt3-hall-4',
    name: 'Hall 4',
    floor: 3,
    capacity: 25,
    description: 'Ruang pembinaan budaya kerja, program orientasi pegawai, dan pelatihan terpadu Lantai 3.',
    facilities: ['Projector Screen', 'Whiteboard Wall', 'Sound System', 'AC Sentral']
  }
];

export type NavigationMenu = 'dashboard' | 'booking' | 'timeline';
