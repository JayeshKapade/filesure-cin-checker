
const stateCodes = {
  AN: "Andaman and Nicobar Islands",
  AP: "Andhra Pradesh",
  AR: "Arunachal Pradesh",
  AS: "Assam",
  BR: "Bihar",
  CH: "Chandigarh",
  CG: "Chhattisgarh",
  DD: "Daman and Diu",
  DL: "Delhi",
  DN: "Dadra and Nagar Haveli",
  GA: "Goa",
  GJ: "Gujarat",
  HR: "Haryana",
  HP: "Himachal Pradesh",
  JK: "Jammu and Kashmir",
  JH: "Jharkhand",
  KA: "Karnataka",
  KL: "Kerala",
  LA: "Ladakh",
  LD: "Lakshadweep",
  MP: "Madhya Pradesh",
  MH: "Maharashtra",
  MN: "Manipur",
  ML: "Meghalaya",
  MZ: "Mizoram",
  NL: "Nagaland",
  OD: "Odisha",
  OR: "Odisha (legacy code)",
  PB: "Punjab",
  PY: "Puducherry",
  RJ: "Rajasthan",
  SK: "Sikkim",
  TN: "Tamil Nadu",
  TS: "Telangana",
  TR: "Tripura",
  UP: "Uttar Pradesh",
  UK: "Uttarakhand",
  WB: "West Bengal"
};

const companyTypes = {
  GOI: "Union Government Company",
  SGC: "State Government Company",
  PLC: "Public Limited Company",
  PTC: "Private Limited Company",
  FLC: "Foreign Public Limited Company",
  FTC: "Foreign Private Limited Company",
  ULL: "Unlimited Liability Public Company",
  ULT: "Unlimited Liability Private Company",
  GAP: "Guarantee and Association Public Company",
  GAT: "Guarantee and Association Private Company",
  NPL: "Section 25 / Non-Profit Company"
};

export function validateIdentifier(value) {
  const identifier = value.trim().toUpperCase().replace(/\s/g, "");

  // Check empty input
  if (!identifier) {
    return {
      identifier: value,
      type: "Unknown",
      valid: false,
      message: "Identifier cannot be empty"
    };
  }

  // LLPIN validation
  const llpinPattern = /^[A-Z]{3}-?[0-9]{4}$/;

  if (llpinPattern.test(identifier)) {
    const normalizedLLPIN = identifier.replace("-", "");

    return {
      identifier: normalizedLLPIN.slice(0, 3) + "-" +
        normalizedLLPIN.slice(3),
      normalizedIdentifier: normalizedLLPIN,
      type: "LLPIN",
      valid: true,
      companyType: "Limited Liability Partnership",
      listingStatus: "Not applicable",
      state: "Not encoded",
      incorporationYear: "Not encoded",
      registrationNumber: normalizedLLPIN,
      message: "Valid LLPIN structure"
    };
  }

  // CIN validation
  const cinPattern =
    /^([LU])([0-9]{5})([A-Z]{2})([0-9]{4})([A-Z]{3})([0-9]{6})$/;

  const match = identifier.match(cinPattern);

  if (!match) {
    return {
      identifier,
      type: "Unknown",
      valid: false,
      message:
        "Invalid format. CIN must contain 21 characters and LLPIN must contain 7 characters."
    };
  }

  const [
    ,
    listingCode,
    industryCode,
    stateCode,
    year,
    typeCode,
    registrationNumber
  ] = match;

  const currentYear = new Date().getFullYear();

  // Validate state code
  if (!stateCodes[stateCode]) {
    return {
      identifier,
      type: "CIN",
      valid: false,
      message: `Unrecognized state code: ${stateCode}`
    };
  }

  // Validate incorporation year
  const incorporationYear = Number(year);

  if (
    incorporationYear < 1850 ||
    incorporationYear > currentYear
  ) {
    return {
      identifier,
      type: "CIN",
      valid: false,
      message: "Invalid incorporation year"
    };
  }

  // Decode company type
  const companyType =
    companyTypes[typeCode] || `Unrecognized code: ${typeCode}`;

  const warning = companyTypes[typeCode]
    ? null
    : "Company type code is not in the supported reference list. MCA verification recommended.";

  return {
    identifier,
    normalizedIdentifier: identifier,
    type: "CIN",
    valid: true,
    listingStatus:
      listingCode === "L" ? "Listed" : "Unlisted",
    industryCode,
    stateCode,
    state: stateCodes[stateCode],
    incorporationYear: String(incorporationYear),
    companyType,
    companyTypeCode: typeCode,
    registrationNumber,
    warning,
    message: "Valid CIN structure"
  };
}
