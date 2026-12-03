import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
} from "libphonenumber-js/max";

const regionNames = new Intl.DisplayNames(["es"], { type: "region" });

export function getPhoneCountries() {
  return getCountries()
    .filter((country) => /^[A-Z]{2}$/.test(country))
    .map((iso) => ({
      iso,
      name: regionNames.of(iso) || iso,
      callingCode: getCountryCallingCode(iso),
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "es"));
}

export function filterPhoneCountries(countryOptions, query) {
  const rawQuery = String(query ?? "").trim();
  const normalizedQuery = rawQuery
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/^\+\d+$/.test(rawQuery)) {
    const prefix = rawQuery.slice(1);
    return countryOptions.filter((country) => country.callingCode.startsWith(prefix));
  }

  if (/^\d+$/.test(rawQuery)) {
    return countryOptions.filter((country) => country.callingCode.startsWith(rawQuery));
  }

  if (/^[a-z]{2}$/i.test(rawQuery)) {
    return countryOptions.filter((country) => country.iso === rawQuery.toUpperCase());
  }

  return countryOptions.filter((country) => {
    const searchable = `${country.name} ${country.iso} +${country.callingCode}`
      .toLocaleLowerCase("es")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return searchable.includes(normalizedQuery);
  });
}

export function validateInternationalPhone(value, country) {
  const input = String(value ?? "").trim();

  if (!country) return { status: "country_required" };
  if (!input) return { status: "required" };

  const parsed = parsePhoneNumberFromString(input, country);
  const lengthReason = validatePhoneNumberLength(input, country);

  if (lengthReason === "TOO_SHORT") {
    return { status: "incomplete" };
  }

  if (!parsed || !parsed.isPossible() || !parsed.isValid()) {
    const digits = input.replace(/\D/g, "");
    if (!parsed && digits.length < 5 && /^[+\d\s().-]+$/.test(input)) {
      return { status: "incomplete" };
    }
    return { status: "invalid" };
  }

  return {
    status: "valid",
    e164: parsed.number,
    country: parsed.country || country,
  };
}

export function countryFlagAsset(countryCode) {
  if (!/^[A-Z]{2}$/.test(countryCode || "")) return "assets/flags/un.svg";

  return `assets/flags/${countryCode.toLowerCase()}.svg`;
}
