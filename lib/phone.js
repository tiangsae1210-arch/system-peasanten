export function normalizePhoneNumber(phone) {
  if (typeof phone !== "string") return "";

  let digits = phone.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }

  return digits;
}

export function isValidPhoneNumber(phone) {
  const digits = normalizePhoneNumber(phone);
  return !digits || (/^\d{8,15}$/.test(digits) && !digits.startsWith("0"));
}
