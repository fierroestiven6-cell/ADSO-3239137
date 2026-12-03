import test from "node:test";
import assert from "node:assert/strict";
import {
  countryFlagAsset,
  filterPhoneCountries,
  getPhoneCountries,
  validateInternationalPhone,
} from "../phone-validation-entry.js";

test("country list contains Colombia and international dialing prefixes", () => {
  const countries = getPhoneCountries();
  const colombia = countries.find((country) => country.iso === "CO");
  const unitedStates = countries.find((country) => country.iso === "US");

  assert.ok(countries.length > 200);
  assert.equal(colombia.callingCode, "57");
  assert.equal(unitedStates.callingCode, "1");
  assert.equal(countryFlagAsset("CO"), "assets/flags/co.svg");
  assert.ok(filterPhoneCountries(countries, "+57").some((country) => country.iso === "CO"));
  assert.deepEqual(filterPhoneCountries(countries, "colombia").map((country) => country.iso), ["CO"]);
  assert.deepEqual(filterPhoneCountries(countries, "US").map((country) => country.iso), ["US"]);
});

test("validates Colombian mobile and landline numbers to E.164", () => {
  assert.deepEqual(validateInternationalPhone("3001234567", "CO"), {
    status: "valid",
    e164: "+573001234567",
    country: "CO",
  });

  assert.equal(
    validateInternationalPhone("6017440900", "CO").e164,
    "+576017440900"
  );
});

test("validates a US national number and recognizes an entered international prefix", () => {
  assert.equal(
    validateInternationalPhone("2025550123", "US").e164,
    "+12025550123"
  );

  assert.deepEqual(validateInternationalPhone("+573001234567", "US"), {
    status: "valid",
    e164: "+573001234567",
    country: "CO",
  });
});

test("distinguishes empty, incomplete, missing-country, and invalid numbers", () => {
  assert.equal(validateInternationalPhone("", "CO").status, "required");
  assert.equal(validateInternationalPhone("300", "CO").status, "incomplete");
  assert.equal(validateInternationalPhone("1234567890", "CO").status, "invalid");
  assert.equal(validateInternationalPhone("3001234567", "").status, "country_required");
});
