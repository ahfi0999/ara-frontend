// The country calling codes the CRM offers, in one place.
//
// This list used to be copy-pasted into five components in four different
// shapes, and had already drifted: Qatar (+974) and France (+33) existed in
// NewLeadDialog and ThreadView but not in EditLeadDialog, PhoneField or
// PhoneCodeField. Adding a code meant remembering all five.
//
// The drift is not just cosmetic. `splitPhone` below falls back to assuming a
// TWO digit country code when it doesn't recognise one:
//
//     +254712345678  ->  cc "+25", local "4712345678"     // wrong
//
// So a three-digit code that reaches the inbox without being in KNOWN_CODES
// is displayed as a corrupted number. Any new code must land in this file and
// nowhere else.

export interface PhoneCode {
  /** ISO 3166-1 alpha-2, shown in the compact selector. */
  iso: string;
  /** E.164 calling code, including the leading "+". */
  code: string;
  /** Full country name, for the wide selector. */
  name: string;
}

/**
 * Display order: India first (the overwhelming majority of leads), then the
 * rest roughly by volume. This is the order every selector renders.
 */
export const PHONE_CODES: PhoneCode[] = [
  { iso: "IN", code: "+91",  name: "India" },
  { iso: "US", code: "+1",   name: "US / Canada" },
  { iso: "GB", code: "+44",  name: "UK" },
  { iso: "AU", code: "+61",  name: "Australia" },
  { iso: "SG", code: "+65",  name: "Singapore" },
  { iso: "AE", code: "+971", name: "UAE" },
  { iso: "QA", code: "+974", name: "Qatar" },
  { iso: "SA", code: "+966", name: "Saudi Arabia" },
  { iso: "KE", code: "+254", name: "Kenya" },
  { iso: "DE", code: "+49",  name: "Germany" },
  { iso: "FR", code: "+33",  name: "France" },
];

/** `+91 India` — used by the wide dropdowns. */
export function codeLabel(c: PhoneCode): string {
  return `${c.code} ${c.name}`;
}

/**
 * Every known code, LONGEST FIRST.
 *
 * Order is load-bearing: prefix matching must try "+971" before "+97", and
 * "+254" before "+25", or a longer code is shadowed by a shorter prefix.
 */
export const KNOWN_CODES: string[] = [...PHONE_CODES]
  .map((c) => c.code)
  .sort((a, b) => b.length - a.length || a.localeCompare(b));

/** Fallback when a number has no country code at all. */
export const DEFAULT_CODE = "+91";

/**
 * Split a stored E.164 string into country code + local part.
 *
 * Was duplicated inside ThreadView. Lives here now so it can never disagree
 * with the list it depends on.
 */
export function splitPhone(e164: string | null | undefined): { cc: string; local: string } {
  const s = (e164 ?? "").trim();
  if (!s.startsWith("+")) return { cc: DEFAULT_CODE, local: s.replace(/\D/g, "") };
  for (const cc of KNOWN_CODES) {
    if (s.startsWith(cc)) return { cc, local: s.slice(cc.length).replace(/\D/g, "") };
  }
  // Genuinely unknown country. Two digits is the least-bad guess — most codes
  // are 1–3 digits and there is no way to disambiguate without a full table.
  // Anything routinely hitting this branch belongs in PHONE_CODES.
  const digits = s.slice(1).replace(/\D/g, "");
  return { cc: `+${digits.slice(0, 2)}`, local: digits.slice(2) };
}
