// Kontrak respons backend; ID BIGINT dan rupiah tetap string.
export type PeranUser = 'admin' | 'bendahara' | 'majelis';
export type Kas = 'gereja' | 'pusat' | 'diakonia' | 'pembangunan';
export type Kondisi = 'baik' | 'rusak' | 'hilang';
export type Uang = string;

export interface User {
  id: number;
  username: string;
  nama: string;
  peran: PeranUser;
  aktif: boolean;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: User;
}

export interface HealthResponse {
  status: 'ok';
  databaseTime: string;
}

export interface Laporan {
  id: number;
  tanggal: string;
  terkunci: boolean;
  dibuat_oleh: number | null;
  dibuat_pada: string;
  dikunci_oleh: number | null;
  dikunci_pada: string | null;
  disetujui_oleh: number | null;
  disetujui_pada: string | null;
}

export interface Transaksi {
  id: string;
  laporan_id: number;
  kas: Kas;
  jenis: 'masuk' | 'keluar';
  uraian: string;
  nominal: Uang;
  tanggal: string;
  koreksi_dari: string | null;
  dibuat_oleh: number | null;
  dibuat_pada: string;
}

export interface Persembahan {
  id: string;
  laporan_id: number;
  transaksi_id: string;
  nama: string;
  bulan: string;
  nominal: Uang;
}

export interface Rekonsiliasi {
  id: string;
  laporan_id: number;
  kas: Kas;
  saldo_sistem: Uang;
  saldo_fisik: Uang;
  selisih: Uang;
  dicek_oleh: number;
  waktu: string;
}

export interface RingkasanKas {
  saldo_lalu: Uang;
  penerimaan: Transaksi[];
  total_penerimaan: Uang;
  pengeluaran: Transaksi[];
  total_pengeluaran: Uang;
  saldo_akhir: Uang;
}

export interface DetailLaporan {
  laporan: Laporan;
  kas: Record<Kas, RingkasanKas>;
  persembahan_bulanan: Persembahan[];
  total_persembahan: Uang;
  total_saldo_lalu: Uang;
  total_saldo_akhir: Uang;
  rekonsiliasi: Rekonsiliasi[];
}

export interface TambahPersembahanResponse {
  persembahan: Persembahan;
  transaksi: Transaksi;
  peringatan: string[];
}

export interface SaldoAwalResponse {
  per_tanggal: '2026-11-08';
  lengkap: boolean;
  dapat_diisi: boolean;
  saldo: { kas: Kas; nominal: Uang; per_tanggal: string }[];
}

export interface SaldoResponse {
  tanggal: string;
  kas: Record<Kas, Uang>;
  total: Uang;
}

export interface MetadataRetensi {
  updated_at: string;
  updated_by: number | null;
  modified_at: string;
  modified_by: number | null;
  deleted_at: string | null;
  deleted_by: number | null;
  is_deleted: boolean;
}

export interface Barang extends MetadataRetensi {
  id: string;
  kode: string;
  nama: string;
  keterangan: string | null;
  kondisi: Kondisi;
  lokasi: string;
  penanggung_jawab: string;
  transaksi_id: string | null;
  dibuat_oleh: number;
  dibuat_pada: string;
}

export interface Peminjaman extends MetadataRetensi {
  id: string;
  barang_id: string;
  peminjam: string;
  tanggal_pinjam: string;
  rencana_kembali: string | null;
  tanggal_kembali: string | null;
  catatan: string | null;
  dibuat_oleh: number;
  dibuat_pada: string;
}

export interface DetailBarang extends Barang {
  peminjaman_aktif: Peminjaman | null;
}

export interface RiwayatKondisi extends MetadataRetensi {
  id: string;
  barang_id: string;
  kondisi_lama: Kondisi | null;
  kondisi_baru: Kondisi;
  catatan: string;
  diubah_oleh: number;
  waktu: string;
}

export interface UbahKondisiResponse {
  barang: Barang;
  riwayat: RiwayatKondisi;
}
