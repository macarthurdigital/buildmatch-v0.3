/**
 * Australian Business Number (ABN) validation
 * ABN is an 11-digit number with a checksum algorithm
 */

// ABN weighting factors
const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

/**
 * Validates an ABN using the official checksum algorithm
 * @param abn - The ABN string to validate (can include spaces)
 * @returns boolean indicating if the ABN is valid
 */
export function isValidABN(abn: string): boolean {
  // Remove all non-digit characters
  const cleanABN = abn.replace(/\D/g, '');
  
  // ABN must be exactly 11 digits
  if (cleanABN.length !== 11) {
    return false;
  }
  
  // Convert to array of numbers
  const digits = cleanABN.split('').map(Number);
  
  // Subtract 1 from the first digit (as per ABN algorithm)
  digits[0] = digits[0] - 1;
  
  // Calculate weighted sum
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += digits[i] * ABN_WEIGHTS[i];
  }
  
  // ABN is valid if sum is divisible by 89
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
 * Creates a Zod refinement for ABN validation
 */
export function validateABNFormat(abn: string): boolean {
  const cleanABN = abn.replace(/\D/g, '');
  return cleanABN.length === 11 && isValidABN(cleanABN);
}
