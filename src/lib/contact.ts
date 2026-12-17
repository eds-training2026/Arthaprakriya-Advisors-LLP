// Contact details shown by the floating buttons.
// CONTACT_PHONE: digits only, starting with the India country code 91 (e.g. "9198XXXXXXXX"); empty until the owner provides the real number.
export const CONTACT_PHONE: string = "";
export const CONTACT_EMAIL = "hello@arthaprakriya.com";
export const WHATSAPP_MESSAGE = "Hello Arthaprakriya, I would like help finding the right college.";

export function whatsappLink(phone: string = CONTACT_PHONE, message: string = WHATSAPP_MESSAGE) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
