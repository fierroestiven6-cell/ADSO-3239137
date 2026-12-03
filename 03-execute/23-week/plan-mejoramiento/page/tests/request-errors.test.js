import test from "node:test";
import assert from "node:assert/strict";
import {
  connectionErrorMessage,
  messageForApiError,
} from "../request-errors.js";

test("maps expected API statuses to safe, user-facing Spanish messages", () => {
  assert.match(messageForApiError(409), /ya fue recibida/);
  assert.match(messageForApiError(422, { errors: { phone: ["invalid"] } }), /número no corresponde/);
  assert.match(messageForApiError(422, { errors: { email: ["invalid"] } }), /correo electrónico/);
  assert.match(messageForApiError(422, { errors: { full_name: ["required"] } }), /campos marcados/);
  assert.match(messageForApiError(429), /demasiados intentos/);
  assert.match(messageForApiError(503, { code: "INFORMATION_REQUEST_SCHEMA_NOT_READY" }), /migración pendiente/);
  assert.match(messageForApiError(503, { code: "INFORMATION_REQUEST_STORAGE_UNAVAILABLE" }), /equipo técnico/);
  assert.match(messageForApiError(503), /no está disponible temporalmente/);
  assert.match(messageForApiError(500), /inconveniente inesperado/);
});

test("connection failures and timeouts do not expose technical exception text", () => {
  assert.match(connectionErrorMessage(new TypeError("Failed to fetch")), /Comprueba tu conexión/);
  assert.match(connectionErrorMessage({ name: "TimeoutError" }), /no está disponible/);
  assert.doesNotMatch(messageForApiError(500, { message: "SQLSTATE private detail" }), /SQLSTATE/);
});
