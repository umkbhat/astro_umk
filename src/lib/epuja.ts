export const EPUJA_LANGUAGES = [
  "Sanskrit",
  "Kannada",
  "Hindi",
  "Tamil",
  "Telugu",
  "Malayalam",
  "Marathi",
  "Bengali",
  "English",
] as const;

export const EPUJAS = [
  { id: "epuja-ganapati", title: "Ganapati puja" },
  { id: "epuja-satyanarayana", title: "Satyanarayana puja" },
  { id: "epuja-navagraha", title: "Navagraha puja" },
  { id: "epuja-lakshmi", title: "Lakshmi puja" },
  { id: "epuja-rudra", title: "Rudrabhisheka" },
  { id: "epuja-ayushya", title: "Ayushya homa" },
  { id: "epuja-namakarana", title: "Namakarana puja" },
  { id: "epuja-griha", title: "Griha pravesh puja" },
  { id: "epuja-custom", title: "Another puja" },
] as const;

export type EpujaId = (typeof EPUJAS)[number]["id"];

export function epujaById(id: string) {
  return EPUJAS.find((item) => item.id === id) ?? null;
}
