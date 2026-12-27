import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  PhoneCountryInput,
  normalizeToE164,
  validatePhoneWithCountry,
} from './PhoneCountryInput';

describe('PhoneCountryInput utilities', () => {
  it('normalizes 10-digit Indian mobile numbers with +91 country code', () => {
    expect(normalizeToE164('+91', '9876543210')).toBe('+919876543210');
    expect(normalizeToE164('+91', '09876543210')).toBe('+919876543210');
    expect(normalizeToE164('+91', '919876543210')).toBe('+919876543210');
    expect(normalizeToE164('+91', '98765 43210')).toBe('+919876543210');
  });

  it('preserves explicit international E.164 values and validates country-specific length', () => {
    expect(normalizeToE164('+91', '+15551234567')).toBe('+15551234567');
    expect(validatePhoneWithCountry('+91', '9876543210')).toBeUndefined();
    expect(validatePhoneWithCountry('+91', '12345')).toBe(
      'Enter a valid 10-digit Indian mobile number.'
    );
    expect(validatePhoneWithCountry('+1', '5551234567')).toBeUndefined();
  });

  it('renders country dropdown and triggers change callbacks', () => {
    const onCountryChange = vi.fn();
    const onMobileChange = vi.fn();

    render(
      <PhoneCountryInput
        id="test-phone"
        countryCode="+91"
        mobileNumber="9876543210"
        onCountryCodeChange={onCountryChange}
        onMobileNumberChange={onMobileChange}
      />
    );

    expect(screen.getByLabelText('Country code')).toHaveValue('+91');
    expect(screen.getByText('+919876543210')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: '+1' } });
    expect(onCountryChange).toHaveBeenCalledWith('+1');

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '9123456789' } });
    expect(onMobileChange).toHaveBeenCalledWith('9123456789');
  });
});
