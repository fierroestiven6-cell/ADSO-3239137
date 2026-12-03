import {
  countryFlagAsset,
  filterPhoneCountries,
  getPhoneCountries,
  validateInternationalPhone,
} from "./vendor/phone-validation.js";
import {
  connectionErrorMessage,
  messageForApiError,
} from "./request-errors.js";

const form = document.querySelector("#information-request-form");
const formError = document.querySelector("#form-error");
const formView = document.querySelector("#form-view");
const successView = document.querySelector("#success-view");
const submitButton = document.querySelector("#submit-request");
const idempotencyInput = document.querySelector("#idempotency-key");
const messageInput = document.querySelector("#message");
const messageCount = document.querySelector("#message-count");
const apiEndpoint = "http://127.0.0.1:8000/api/information-requests";
const idempotencyStorageKey = "mobility-aids-information-request-key";

const countrySelector = document.querySelector("#phone-country-selector");
const countryTrigger = document.querySelector("#phone-country-trigger");
const countryPopover = document.querySelector("#phone-country-popover");
const countrySearch = document.querySelector("#phone-country-search");
const countryList = document.querySelector("#phone-country-list");
const countryFlagDisplay = document.querySelector("#phone-country-flag");
const countryCodeDisplay = document.querySelector("#phone-country-code");
const phoneField = document.querySelector("#phone-field");
const phoneInput = document.querySelector("#phone-national");
const phoneE164Input = document.querySelector("#phone-e164");
const phoneError = document.querySelector("#phone-error");

const countries = getPhoneCountries();
const countryByIso = new Map(countries.map((country) => [country.iso, country]));
let selectedCountry = countryByIso.get("CO");
let filteredCountries = countries;
let activeCountryIndex = -1;
let phoneTouched = false;

function updateMessageCount() {
  messageCount.textContent = String(messageInput.value.length);
}

updateMessageCount();

function newIdempotencyKey() {
  return crypto.randomUUID();
}

function setIdempotencyKey(key = newIdempotencyKey()) {
  idempotencyInput.value = key;
  try {
    sessionStorage.setItem(idempotencyStorageKey, key);
  } catch {
    // The in-memory key still protects repeated submits in this page session.
  }
}

try {
  idempotencyInput.value = sessionStorage.getItem(idempotencyStorageKey) || newIdempotencyKey();
} catch {
  idempotencyInput.value = newIdempotencyKey();
}
setIdempotencyKey(idempotencyInput.value);

function clearPhoneError() {
  phoneError.hidden = true;
  phoneError.textContent = "";
  phoneInput.removeAttribute("aria-invalid");
  phoneField.removeAttribute("aria-invalid");
  phoneInput.setAttribute("aria-describedby", "phone-help phone-error");
}

function showPhoneError(message) {
  phoneError.textContent = message;
  phoneError.hidden = false;
  phoneInput.setAttribute("aria-invalid", "true");
  phoneField.setAttribute("aria-invalid", "true");
  phoneInput.setAttribute("aria-describedby", "phone-help phone-error");
}

function closeCountrySelector({ returnFocus = false } = {}) {
  countryPopover.hidden = true;
  countryTrigger.setAttribute("aria-expanded", "false");
  countrySearch.setAttribute("aria-expanded", "false");
  countrySearch.removeAttribute("aria-activedescendant");
  if (returnFocus) countryTrigger.focus();
}

function setActiveCountry(index) {
  const options = countryList.querySelectorAll("[role='option']");
  if (options.length === 0) return;

  activeCountryIndex = Math.max(0, Math.min(index, options.length - 1));
  options.forEach((option, optionIndex) => {
    option.classList.toggle("is-active", optionIndex === activeCountryIndex);
  });

  const activeOption = options[activeCountryIndex];
  countrySearch.setAttribute("aria-activedescendant", activeOption.id);
  activeOption.scrollIntoView({ block: "nearest" });
}

function selectCountry(country) {
  selectedCountry = country;
  setIdempotencyKey();
  countryFlagDisplay.src = countryFlagAsset(country.iso);
  countryCodeDisplay.textContent = `${country.iso} +${country.callingCode}`;
  countryTrigger.setAttribute(
    "aria-label",
    `Seleccionar país. ${country.name}, código +${country.callingCode}`
  );
  closeCountrySelector();
  updatePhoneValue({ showError: phoneTouched });
  phoneInput.focus();
}

function renderCountryOptions(query = "") {
  filteredCountries = filterPhoneCountries(countries, query);

  countryList.replaceChildren();
  activeCountryIndex = filteredCountries.length > 0 ? 0 : -1;

  if (filteredCountries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "phone-country-empty";
    empty.textContent = "No encontramos países con ese nombre o prefijo.";
    countryList.append(empty);
    countrySearch.removeAttribute("aria-activedescendant");
    return;
  }

  filteredCountries.forEach((country, index) => {
    const option = document.createElement("button");
    option.className = "phone-country-option";
    option.id = `phone-country-option-${country.iso}`;
    option.type = "button";
    option.tabIndex = -1;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", country.iso === selectedCountry.iso ? "true" : "false");

    const flag = document.createElement("span");
    flag.className = "phone-country-option-flag";
    flag.setAttribute("aria-hidden", "true");
    flag.src = countryFlagAsset(country.iso);
    flag.alt = "";

    const name = document.createElement("span");
    name.className = "phone-country-option-name";
    name.textContent = country.name;

    const code = document.createElement("span");
    code.className = "phone-country-option-code";
    code.textContent = `+${country.callingCode}`;

    option.append(flag, name, code);
    option.addEventListener("click", () => selectCountry(country));
    countryList.append(option);

    if (index === activeCountryIndex) {
      option.classList.add("is-active");
      countrySearch.setAttribute("aria-activedescendant", option.id);
    }
  });
}

function openCountrySelector() {
  renderCountryOptions();
  countryPopover.hidden = false;
  countryTrigger.setAttribute("aria-expanded", "true");
  countrySearch.setAttribute("aria-expanded", "true");
  countrySearch.value = "";
  countrySearch.focus();
}

function phoneErrorFor(status) {
  const messages = {
    required: "Este campo es obligatorio.",
    country_required: "Selecciona un país para validar el teléfono.",
    incomplete: "Ingresa un número telefónico completo.",
    invalid: "El número no corresponde al formato del país seleccionado.",
  };
  return messages[status] || messages.invalid;
}

function updatePhoneValue({ showError = false } = {}) {
  const result = validateInternationalPhone(phoneInput.value, selectedCountry?.iso);

  if (result.status === "valid") {
    phoneE164Input.value = result.e164;
    const parsedCountry = countryByIso.get(result.country);
    if (phoneInput.value.trim().startsWith("+") && parsedCountry && parsedCountry.iso !== selectedCountry.iso) {
      selectedCountry = parsedCountry;
      countryFlagDisplay.src = countryFlagAsset(parsedCountry.iso);
      countryCodeDisplay.textContent = `${parsedCountry.iso} +${parsedCountry.callingCode}`;
      countryTrigger.setAttribute(
        "aria-label",
        `Seleccionar país. ${parsedCountry.name}, código +${parsedCountry.callingCode}`
      );
    }
    clearPhoneError();
    return result;
  }

  phoneE164Input.value = "";
  if (showError) showPhoneError(phoneErrorFor(result.status));
  else clearPhoneError();
  return result;
}

countryTrigger.addEventListener("click", () => {
  if (countryPopover.hidden) openCountrySelector();
  else closeCountrySelector();
});

countrySearch.addEventListener("input", () => renderCountryOptions(countrySearch.value));

countrySearch.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    setActiveCountry(activeCountryIndex + 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    setActiveCountry(activeCountryIndex - 1);
  } else if (event.key === "Home") {
    event.preventDefault();
    setActiveCountry(0);
  } else if (event.key === "End") {
    event.preventDefault();
    setActiveCountry(filteredCountries.length - 1);
  } else if (event.key === "Enter" && activeCountryIndex >= 0) {
    event.preventDefault();
    selectCountry(filteredCountries[activeCountryIndex]);
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeCountrySelector({ returnFocus: true });
  } else if (event.key === "Tab") {
    closeCountrySelector();
  }
});

document.addEventListener("pointerdown", (event) => {
  if (!countrySelector.contains(event.target) && !countryPopover.hidden) {
    closeCountrySelector();
  }
});

phoneInput.addEventListener("input", () => {
  updatePhoneValue();
  setIdempotencyKey();
});

phoneInput.addEventListener("blur", () => {
  phoneTouched = true;
  updatePhoneValue({ showError: true });
});

function clearErrors() {
  formError.hidden = true;
  formError.replaceChildren();
  form.querySelectorAll("[aria-invalid='true']").forEach((field) => {
    field.removeAttribute("aria-invalid");
  });
  phoneField.removeAttribute("aria-invalid");
  phoneInput.removeAttribute("aria-invalid");
  phoneError.hidden = true;
  phoneError.textContent = "";
}

function showMessage(message, trackingId = null) {
  clearErrors();
  formError.replaceChildren(document.createTextNode(message));
  if (trackingId) {
    const tracking = document.createElement("small");
    tracking.className = "request-tracking-id";
    tracking.textContent = `Código de seguimiento: ${trackingId}`;
    formError.append(document.createElement("br"), tracking);
  }
  formError.hidden = false;
  formError.focus();
}

function showValidationErrors(errors = {}) {
  clearErrors();
  const list = document.createElement("ul");
  let firstInvalidField;

  Object.entries(errors).forEach(([name, messages]) => {
    const field = name === "phone" ? phoneInput : form.elements.namedItem(name);
    if (field instanceof HTMLElement) {
      field.setAttribute("aria-invalid", "true");
      firstInvalidField ??= field;
    }
    (Array.isArray(messages) ? messages : [messages]).forEach((message) => {
      const item = document.createElement("li");
      item.textContent = message;
      list.append(item);
    });
  });

  if (!list.childElementCount) {
    showMessage("Revisa los campos marcados y corrige la información.");
    return;
  }

  formError.append("Revisa los campos marcados y corrige la información:", list);
  formError.hidden = false;
  firstInvalidField?.focus();
}

function setSubmitting(isSubmitting) {
  submitButton.disabled = isSubmitting;
  submitButton.querySelector(".submit-label").hidden = isSubmitting;
  submitButton.querySelector(".submit-loading").hidden = !isSubmitting;
}

function validateBasicFields() {
  const requiredFields = form.querySelectorAll("[required]");
  requiredFields.forEach((field) => {
    let message = "";

    if (field.validity.valueMissing) {
      message = "Este campo es obligatorio.";
    } else if (field.type === "email" && field.validity.typeMismatch) {
      message = "Ingresa una dirección de correo electrónico válida.";
    }

    field.setCustomValidity(message);
  });

  const valid = form.reportValidity();
  requiredFields.forEach((field) => {
    if (field.validity.valid) field.removeAttribute("aria-invalid");
    else field.setAttribute("aria-invalid", "true");
  });
  return valid;
}

function displaySuccess(data) {
  document.querySelector("#receipt-id").textContent = data.id;
  const submittedAt = new Date(data.created_at);
  document.querySelector("#receipt-date").textContent = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(submittedAt);
  formView.hidden = true;
  successView.hidden = false;
  document.querySelector(".request-steps li:first-child").classList.remove("is-current");
  document.querySelector(".request-steps li:last-child").classList.add("is-current");
  successView.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

form.querySelectorAll("input, select, textarea").forEach((field) => {
  if (field !== idempotencyInput && field !== phoneE164Input && field !== phoneInput && field.name !== "website") {
    field.addEventListener("input", () => {
      field.removeAttribute("aria-invalid");
      field.setCustomValidity("");
      setIdempotencyKey();
    });
    field.addEventListener("change", () => {
      field.removeAttribute("aria-invalid");
      field.setCustomValidity("");
      setIdempotencyKey();
    });
  }
});

messageInput.addEventListener("input", updateMessageCount);

form.addEventListener("reset", () => {
  window.requestAnimationFrame(updateMessageCount);
});

countryTrigger.setAttribute(
  "aria-label",
  `Seleccionar país. ${selectedCountry.name}, código +${selectedCountry.callingCode}`
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();

  if (!validateBasicFields()) return;

  phoneTouched = true;
  const phoneResult = updatePhoneValue({ showError: true });
  if (phoneResult.status !== "valid") {
    phoneInput.focus();
    return;
  }

  const payload = Object.fromEntries(new FormData(form).entries());
  setSubmitting(true);

  try {
    const response = await fetch(apiEndpoint, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    const body = await response.json().catch(() => ({}));

    if (response.status === 422) {
      showValidationErrors(body.errors ?? {});
      if (body.errors?.phone) showPhoneError("El número no corresponde al formato internacional esperado.");
      return;
    }

    if (response.status === 409) {
      showMessage(messageForApiError(response.status, body));
      return;
    }

    if (response.status === 429 || response.status === 503 || response.status >= 500) {
      showMessage(messageForApiError(response.status, body), body.tracking_id);
      return;
    }

    if (!response.ok || !body.data?.id || !body.data?.created_at) {
      showMessage(messageForApiError(response.status, body), body.tracking_id);
      return;
    }

    displaySuccess(body.data);
    try {
      sessionStorage.removeItem(idempotencyStorageKey);
    } catch {
      // The receipt is already confirmed; storage cleanup is optional.
    }
  } catch (error) {
    showMessage(connectionErrorMessage(error));
  } finally {
    setSubmitting(false);
  }
});
