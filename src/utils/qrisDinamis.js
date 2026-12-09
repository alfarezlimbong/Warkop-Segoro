import jsQR from "jsqr";

/**
 * Implementasi QRIS Statis -> QRIS Dinamis (EMVCo TLV + CRC16-CCITT)
 * Diadaptasi dari repositori: https://github.com/verssache/qris-dinamis
 */

const STORAGE_KEY_STATIC_QRIS = "segoro401_qris_statis";

const TAG_NAMES = {
  "00": "Payload Format Indicator",
  "01": "Point of Initiation Method",
  "02": "Visa",
  "03": "Mastercard",
  "04": "Mastercard",
  "15": "Visa",
  "26": "Merchant Account Information",
  "27": "Merchant Account Information",
  "28": "Merchant Account Information",
  "29": "Merchant Account Information",
  "30": "Merchant Account Information",
  "31": "Merchant Account Information",
  "32": "Merchant Account Information",
  "33": "Merchant Account Information",
  "34": "Merchant Account Information",
  "35": "Merchant Account Information",
  "36": "Merchant Account Information",
  "37": "Merchant Account Information",
  "38": "Merchant Account Information",
  "39": "Merchant Account Information",
  "40": "Merchant Account Information",
  "41": "Merchant Account Information",
  "42": "Merchant Account Information",
  "43": "Merchant Account Information",
  "44": "Merchant Account Information",
  "45": "Merchant Account Information",
  "46": "Merchant Account Information",
  "47": "Merchant Account Information",
  "48": "Merchant Account Information",
  "49": "Merchant Account Information",
  "50": "Merchant Account Information",
  "51": "Merchant Account Information",
  "52": "Merchant Category Code",
  "53": "Transaction Currency",
  "54": "Transaction Amount",
  "55": "Tip or Convenience Indicator",
  "56": "Value of Convenience Fee (Fixed)",
  "57": "Value of Convenience Fee (%)",
  "58": "Country Code",
  "59": "Merchant Name",
  "60": "Merchant City",
  "61": "Postal Code",
  "62": "Additional Data Field",
  "63": "CRC",
};

const NESTED_TAGS = new Set([
  ...Array.from({ length: 26 }, (_, i) => String(i + 26).padStart(2, "0")),
  "62",
]);

/**
 * Menghitung checksum CRC16-CCITT (Polinomial 0x1021, Init 0xFFFF)
 * Sesuai verssache/qris-dinamis (src/core/crc16.ts)
 */
export function calculateCRC16(str) {
  let crc = 0xffff;

  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Mem-parsing string TLV mentah menjadi array elemen TLV
 * Sesuai verssache/qris-dinamis (src/core/parser.ts)
 */
export function parseTLV(data) {
  const elements = [];
  let pos = 0;

  while (pos < data.length) {
    if (pos + 4 > data.length) break;

    const tag = data.substring(pos, pos + 2);
    const length = parseInt(data.substring(pos + 2, pos + 4), 10);

    if (Number.isNaN(length) || pos + 4 + length > data.length) break;

    const value = data.substring(pos + 4, pos + 4 + length);
    const name = TAG_NAMES[tag] ?? `Unknown (${tag})`;
    const element = { tag, name, length, value };

    if (NESTED_TAGS.has(tag)) {
      element.children = parseTLV(value);
    }

    elements.push(element);
    pos += 4 + length;
  }

  return elements;
}

/**
 * Mem-parsing string QRIS menjadi objek terstruktur
 * Sesuai verssache/qris-dinamis (src/core/parser.ts)
 */
export function parseQRIS(qrisString) {
  const raw = parseTLV(String(qrisString || "").trim());
  const findTag = (tag) => raw.find((t) => t.tag === tag);

  const methodValue = findTag("01")?.value;
  const method = methodValue === "12" ? "dynamic" : "static";

  const tipIndicatorValue = findTag("55")?.value;
  let tipIndicator;
  if (tipIndicatorValue === "01") tipIndicator = "prompt";
  else if (tipIndicatorValue === "02") tipIndicator = "fixed";
  else if (tipIndicatorValue === "03") tipIndicator = "percentage";

  const merchantAccountInfo = raw
    .filter((t) => {
      const tagNum = parseInt(t.tag, 10);
      return tagNum >= 26 && tagNum <= 51 && t.children;
    })
    .map((t) => {
      const children = t.children ?? [];
      const findChild = (childTag) => children.find((c) => c.tag === childTag);
      return {
        tag: t.tag,
        globallyUniqueId: findChild("00")?.value ?? "",
        merchantId: findChild("01")?.value ?? findChild("02")?.value,
        merchantCriteria: findChild("03")?.value,
        fields: children,
      };
    });

  return {
    version: findTag("00")?.value ?? "01",
    method,
    merchantAccountInfo,
    merchantCategoryCode: findTag("52")?.value ?? "",
    currency: findTag("53")?.value ?? "360",
    amount: findTag("54")?.value,
    tipIndicator,
    tipFixed: findTag("56")?.value,
    tipPercentage: findTag("57")?.value,
    countryCode: findTag("58")?.value ?? "ID",
    merchantName: findTag("59")?.value ?? "WARUNG KOPI SEGORO 401",
    merchantCity: findTag("60")?.value ?? "SURABAYA",
    postalCode: findTag("61")?.value ?? "",
    additionalData: findTag("62")?.children,
    crc: findTag("63")?.value ?? "",
    raw,
  };
}

/**
 * Memvalidasi format TLV dan checksum CRC16 string QRIS
 * Sesuai verssache/qris-dinamis (src/core/validator.ts)
 */
export function validateQRIS(qrisString) {
  const errors = [];

  if (!qrisString || !String(qrisString).trim()) {
    return { valid: false, errors: ["Kode QRIS tidak boleh kosong."] };
  }

  const str = String(qrisString).trim();

  if (!str.startsWith("000201")) {
    errors.push('QRIS harus diawali Payload Format Indicator "000201".');
  }

  if (str.length < 20) {
    errors.push("Panjang string QRIS terlalu pendek.");
    return { valid: false, errors };
  }

  const dataWithoutCRC = str.substring(0, str.length - 4);
  const declaredCRC = str.substring(str.length - 4);
  const calculatedCRC = calculateCRC16(dataWithoutCRC);

  if (declaredCRC.toUpperCase() !== calculatedCRC) {
    errors.push(`Checksum CRC16 tidak cocok (seharusnya ${calculatedCRC}, diterima ${declaredCRC.toUpperCase()}).`);
  }

  const elements = parseTLV(str);
  if (elements.length === 0) {
    errors.push("Gagal membaca struktur TLV QRIS.");
    return { valid: false, errors };
  }

  const tags = new Set(elements.map((e) => e.tag));
  const requiredTags = ["00", "01", "52", "53", "58", "59", "60", "63"];
  for (const reqTag of requiredTags) {
    if (!tags.has(reqTag)) {
      errors.push(`Tag wajib ${reqTag} tidak ditemukan pada QRIS.`);
    }
  }

  const method = elements.find((e) => e.tag === "01");
  if (method && method.value !== "11" && method.value !== "12") {
    errors.push(`Point of Initiation Method tidak valid: "${method.value}".`);
  }

  const hasMerchant = elements.some((e) => {
    const n = parseInt(e.tag, 10);
    return n >= 26 && n <= 51;
  });
  if (!hasMerchant) {
    errors.push("Informasi akun merchant (tag 26–51) tidak ditemukan.");
  }

  return { valid: errors.length === 0, errors };
}

function buildTLVString(elements) {
  return elements
    .map((el) => {
      const value = el.children ? buildTLVString(el.children) : el.value;
      const length = value.length.toString().padStart(2, "0");
      return `${el.tag}${length}${value}`;
    })
    .join("");
}

function makeTLV(tag, value, name = "") {
  return { tag, name, length: value.length, value };
}

/**
 * Mengonversi QRIS Statis menjadi QRIS Dinamis dengan nominal transaksi (Tag 54) & hitung ulang CRC16
 * Sesuai verssache/qris-dinamis (src/core/converter.ts)
 */
export function convertQRIS(qrisString, options) {
  const elements = parseTLV(String(qrisString || "").trim());
  const result = [];
  let amountInserted = false;
  const managedTags = new Set(["54", "55", "56", "57", "63"]);

  for (const el of elements) {
    if (managedTags.has(el.tag)) continue;

    if (el.tag === "01") {
      result.push(makeTLV("01", "12", "Point of Initiation Method"));
      continue;
    }

    if (el.tag === "58" && !amountInserted) {
      const amountStr = Math.round(Number(options?.amount || 0)).toString();
      result.push(makeTLV("54", amountStr, "Transaction Amount"));

      if (options?.fee && Number(options.fee.value) > 0) {
        if (options.fee.type === "fixed") {
          result.push(makeTLV("55", "02", "Tip or Convenience Indicator"));
          result.push(makeTLV("56", String(options.fee.value), "Value of Convenience Fee (Fixed)"));
        } else {
          result.push(makeTLV("55", "03", "Tip or Convenience Indicator"));
          result.push(makeTLV("57", String(options.fee.value), "Value of Convenience Fee (%)"));
        }
      }

      amountInserted = true;
    }

    result.push(el);
  }

  const withoutCRC = buildTLVString(result);
  const crcInput = withoutCRC + "6304";
  const crc = calculateCRC16(crcInput);
  return crcInput + crc;
}

function buildDefaultStaticQRIS() {
  const merchant26 = "0014ID.CO.QRIS.WWW01189360091530040100010215ID10260401004010303UMI";
  const merchant51 = "0014ID.CO.QRIS.WWW0215ID10260401004010303UMI";
  const merchantName = "WARUNG KOPI SEGORO 401";
  const merchantCity = "SURABAYA";
  const body =
    "000201" +
    "010211" +
    `26${String(merchant26.length).padStart(2, "0")}${merchant26}` +
    `51${String(merchant51.length).padStart(2, "0")}${merchant51}` +
    "52045812" +
    "5303360" +
    "5802ID" +
    `59${String(merchantName.length).padStart(2, "0")}${merchantName}` +
    `60${String(merchantCity.length).padStart(2, "0")}${merchantCity}` +
    "610560111" +
    "62070703A01" +
    "6304";
  return body + calculateCRC16(body);
}

export const DEFAULT_STATIC_QRIS = buildDefaultStaticQRIS();

export function getStoredStaticQRIS() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_STATIC_QRIS);
    if (saved && validateQRIS(saved).valid) {
      return saved.trim();
    }
  } catch {
    // fallback ke default
  }
  return DEFAULT_STATIC_QRIS;
}

export function hasCustomStaticQRIS() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_STATIC_QRIS);
    return Boolean(saved && validateQRIS(saved).valid);
  } catch {
    return false;
  }
}

export function saveStoredStaticQRIS(qrisString) {
  const clean = String(qrisString || "").trim();
  const check = validateQRIS(clean);
  if (!check.valid) {
    throw new Error(check.errors[0] || "Kode QRIS Statis tidak valid.");
  }
  localStorage.setItem(STORAGE_KEY_STATIC_QRIS, clean);
  return clean;
}

export function resetStoredStaticQRIS() {
  localStorage.removeItem(STORAGE_KEY_STATIC_QRIS);
  return DEFAULT_STATIC_QRIS;
}

/**
 * Membaca payload QRIS dari file gambar QRIS Statis menggunakan jsQR
 * Sesuai verssache/qris-dinamis (src/web/components/QRISInput.tsx)
 */
export function decodeQRISFromImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Pilih file gambar QRIS terlebih dahulu."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak dikenali."));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Gagal memproses gambar QRIS."));
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (!code || !code.data) {
          reject(new Error("Kode QR tidak terdeteksi pada gambar. Gunakan gambar QRIS yang lebih jelas."));
          return;
        }
        resolve(code.data.trim());
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
