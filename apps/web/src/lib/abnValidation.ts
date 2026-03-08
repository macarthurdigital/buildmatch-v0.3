/**
 * Australian Business Number (ABN) validation
 * ABN is an 11-digit number with a checksum algorithm
 */

// ABN weighting factors
const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

/**
 * Validates that the string contains exactly 11 digits (format not restricted).
 * Use isValidABN() for full ATO checksum validation.
 */
export function hasValidABNLength(abn: string): boolean {
  const cleanABN = abn.replace(/\D/g, '');
  return cleanABN.length === 11;
}

/**
 * Validates an ABN using the official checksum algorithm
 * @param abn - The ABN string to validate (can include spaces)
 * @returns boolean indicating if the ABN is valid
 */
export function isValidABN(abn: string): boolean {
  const cleanABN = abn.replace(/\D/g, '');
  if (cleanABN.length !== 11) {
    return false;
  }
  const digits = cleanABN.split('').map(Number);
  digits[0] = digits[0] - 1;
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += digits[i] * ABN_WEIGHTS[i];
  }
  return sum % 89 === 0;
}

/**
 * Formats an ABN with standard spacing (XX XXX XXX XXX)
 * @param abn - Raw ABN string
 * @returns Formatted ABN string
 */
export function formatABN(abn: string): string {
  const cleanABN = abn.replace(/\D/g, '');
  if (cleanABN.length !== 11) {
    return abn;
  }
  return `${cleanABN.slice(0, 2)} ${cleanABN.slice(2, 5)} ${cleanABN.slice(5, 8)} ${cleanABN.slice(8, 11)}`;
}

/**
 * Full validation: 11 digits + ATO checksum (for use when strict validation is needed).
 */
export function validateABNFormat(abn: string): boolean {
  const cleanABN = abn.replace(/\D/g, '');
  return cleanABN.length === 11 && isValidABN(cleanABN);
}
