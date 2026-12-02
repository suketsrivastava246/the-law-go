/**
 * All-Rounder Indian Bar Council Enrollment / Registration Number Validator.
 * Supports formats across all State Bar Councils in India
 * (e.g., D/1234/2022, UP/4589/2021, MAH-1234-2020, KAR 1024 2019, BAR-2026-01).
 */

export const BAR_ENROLLMENT_REGEX = /^[A-Za-z0-9]+(?:[ /-][A-Za-z0-9]+){0,3}$/;
export const BAR_ENROLLMENT_HTML_PATTERN = "^[A-Za-z0-9]+(?:[ \\/\\-][A-Za-z0-9]+){0,3}$";

export interface BarValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

export function validateEnrollmentNumber(rawNumber: string): BarValidationResult {
  const number = (rawNumber || "").trim();

  if (!number) {
    return {
      valid: false,
      normalized: "",
      error: "Bar Council Enrollment / Registration Number is required.",
    };
  }

  if (number.length < 4 || number.length > 40) {
    return {
      valid: false,
      normalized: number,
      error: "Bar number must be between 4 and 40 characters long.",
    };
  }

  if (!BAR_ENROLLMENT_REGEX.test(number)) {
    return {
      valid: false,
      normalized: number,
      error:
        "Invalid format. Use letters & numbers with single '/', '-', or space separators (e.g., D/1234/2022 or MAH-1234-2020). Symbols like @, #, or . are not allowed.",
    };
  }

  if (!/\d/.test(number)) {
    return {
      valid: false,
      normalized: number,
      error: "Bar registration number must include at least one numeric digit (0-9).",
    };
  }

  return {
    valid: true,
    normalized: number.toUpperCase(),
  };
}

export const INDIAN_STATE_BAR_COUNCILS = [
  "Bar Council of Delhi",
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Uttar Pradesh",
  "Bar Council of Rajasthan",
  "Bar Council of Karnataka",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of Gujarat",
  "Bar Council of West Bengal",
  "Bar Council of Kerala",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Madhya Pradesh",
  "Bar Council of Bihar",
  "Bar Council of Andhra Pradesh",
  "Bar Council of Telangana",
  "Bar Council of Odisha",
  "Bar Council of Assam, Nagaland, Meghalaya, Manipur, Tripura, Mizoram & Arunachal Pradesh",
  "Bar Council of Himachal Pradesh",
  "Bar Council of Uttarakhand",
  "Bar Council of Jharkhand",
  "Bar Council of Chhattisgarh",
  "Bar Council of Jammu & Kashmir and Ladakh",
  "Bar Council of India",
];
