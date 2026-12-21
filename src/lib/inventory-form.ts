export function inventoryMetadata(data: FormData) {
  return {
    kode: String(data.get('kode')).trim(), nama: String(data.get('nama')).trim(),
    lokasi: String(data.get('lokasi')).trim(), penanggung_jawab: String(data.get('penanggung_jawab')).trim(),
    keterangan: String(data.get('keterangan') ?? '').trim() || null,
    transaksi_id: String(data.get('transaksi_id') ?? '').trim() || null,
  }
}
