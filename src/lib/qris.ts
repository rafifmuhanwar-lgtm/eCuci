/**
 * Utilitas QRIS Dinamis (EMVCo CRC16-CCITT) untuk Platform Escrow eCuci.
 * Mengubah payload QRIS statis platform menjadi QRIS dinamis dengan nominal pas (termasuk kode unik).
 */
export const DEFAULT_PLATFORM_QRIS_STATIC =
  "00020101021126570011ID.DANA.WWW011893600915303714994002090371499400303UMI51440014ID.CO.QRIS.WWW0215ID10266433150900303UMI5204481453033605802ID5922Bayar Via Qris, Konter6006Bekasi6105173206304E9AE";

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildDynamicQrisPayload(
  staticQris: string,
  amount: number
): string | null {
  const trimmed = staticQris.trim();
  if (!trimmed || trimmed.length < 20) return null;

  const qrisWithoutCrc = trimmed.replace(/6304[0-9A-Fa-f]{4}$/, "");
  const dynamicBase = qrisWithoutCrc.replace("010211", "010212");

  const amountStr = String(Math.round(amount));
  const tag54 = `54${String(amountStr.length).padStart(2, "0")}${amountStr}`;

  const idx58 = dynamicBase.indexOf("5802ID");
  if (idx58 === -1) return null;

  // Hapus tag 54 lama jika ada
  const cleanBefore58 = dynamicBase
    .slice(0, idx58)
    .replace(/54\d{2}\d+/g, "");
  const after58 = dynamicBase.slice(idx58);

  const payloadWithoutCrc = `${cleanBefore58}${tag54}${after58}6304`;
  const crc = crc16Ccitt(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
