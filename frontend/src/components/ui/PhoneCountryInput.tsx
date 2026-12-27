import { cn } from '../../utils/cn';

export interface CountryDialOption {
  iso: string;
  label: string;
  dialCode: string;
  placeholder: string;
}

export const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
  { iso: 'IN', label: 'India (+91)', dialCode: '+91', placeholder: '9876543210' },
  { iso: 'US', label: 'US / CA (+1)', dialCode: '+1', placeholder: '5551234567' },
  { iso: 'GB', label: 'UK (+44)', dialCode: '+44', placeholder: '7911123456' },
  { iso: 'SG', label: 'Singapore (+65)', dialCode: '+65', placeholder: '81234567' },
  { iso: 'AE', label: 'UAE (+971)', dialCode: '+971', placeholder: '501234567' },
  { iso: 'AU', label: 'Australia (+61)', dialCode: '+61', placeholder: '412345678' },
  { iso: 'DE', label: 'Germany (+49)', dialCode: '+49', placeholder: '15123456789' },
];

/**
 * Normalizes a country dial code + mobile text input into strict E.164 format (`+<country><digits>`).
 * Supports users typing local digits (`9876543210`, `09876543210`), spaces/hyphens, or pasting `+91...`.
 */
export function normalizeToE164(countryCode: string, rawMobile: string): string {
  const trimmed = rawMobile.trim();
  if (!trimmed) return '';

  // If the user typed or pasted a full +<country><digits> string directly
  if (trimmed.startsWith('+')) {
    const digitsOnly = trimmed.replace(/[^\d]/g, '');
    return digitsOnly ? `+${digitsOnly}` : '';
  }

  let localDigits = trimmed.replace(/[^\d]/g, '');
  const codeDigits = countryCode.replace(/[^\d]/g, '');

  // Strip accidental duplicated country code (e.g. "919876543210" when +91 is selected)
  if (countryCode === '+91' && localDigits.length === 12 && localDigits.startsWith('91')) {
    localDigits = localDigits.slice(2);
  } else if (localDigits.startsWith('0') && localDigits.length > 10) {
    localDigits = localDigits.replace(/^0+/, '');
  } else if (localDigits.startsWith('0') && countryCode === '+91' && localDigits.length === 11) {
    localDigits = localDigits.slice(1);
  }

  if (!localDigits) return '';
  return `+${codeDigits}${localDigits}`;
}

export function validatePhoneWithCountry(countryCode: string, rawMobile: string): string | undefined {
  const e164 = normalizeToE164(countryCode, rawMobile);
  if (!e164) {
    return 'Enter your mobile number.';
  }
  const digits = e164.slice(1);
  if (e164.startsWith('+91')) {
    const national = e164.slice(3);
    if (!/^[6-9]\d{9}$/.test(national)) {
      return 'Enter a valid 10-digit Indian mobile number.';
    }
    return undefined;
  }
  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid mobile number (7 to 15 digits).';
  }
  return undefined;
}

interface PhoneCountryInputProps {
  id: string;
  countryCode: string;
  mobileNumber: string;
  onCountryCodeChange: (code: string) => void;
  onMobileNumberChange: (value: string) => void;
  error?: string;
  label?: string;
}

export function PhoneCountryInput({
  id,
  countryCode,
  mobileNumber,
  onCountryCodeChange,
  onMobileNumberChange,
  error,
  label = 'Phone number',
}: PhoneCountryInputProps) {
  const activeOption =
    COUNTRY_DIAL_OPTIONS.find((opt) => opt.dialCode === countryCode) || COUNTRY_DIAL_OPTIONS[0];
  const e164Preview = normalizeToE164(countryCode, mobileNumber);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-[#172033]">
          {label}
        </label>
        <span className="font-mono text-[10px] text-[#64748B]">
          {e164Preview || countryCode}
        </span>
      </div>

      <div
        className={cn(
          'flex h-10 w-full items-stretch overflow-hidden rounded-[10px] border bg-[#F8FAFC]/80 transition-all duration-150 focus-within:bg-white focus-within:ring-4',
          error
            ? 'border-red-300 bg-red-50/30 focus-within:border-red-500 focus-within:ring-red-100'
            : 'border-[#E5E7EB] hover:border-[#CBD5E1] focus-within:border-[#635BDB] focus-within:ring-[#635BDB]/15'
        )}
      >
        <div className="relative flex items-center border-r border-[#E5E7EB] bg-white/70">
          <select
            aria-label="Country code"
            value={countryCode}
            onChange={(e) => onCountryCodeChange(e.target.value)}
            className="h-full cursor-pointer appearance-none bg-transparent pl-2.5 pr-6 text-xs font-semibold text-[#172033] outline-none"
          >
            {COUNTRY_DIAL_OPTIONS.map((opt) => (
              <option key={opt.iso} value={opt.dialCode}>
                {opt.iso} {opt.dialCode}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-2 text-[9px] text-[#64748B]">▼</span>
        </div>

        <div className="relative flex flex-1 items-center">
          <input
            id={id}
            type="tel"
            autoComplete="tel-national"
            value={mobileNumber}
            onChange={(e) => onMobileNumberChange(e.target.value)}
            placeholder={activeOption.placeholder}
            className="h-full w-full bg-transparent px-2.5 text-sm text-[#172033] placeholder:text-[#94A3B8] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
