export function messageForApiError(status, body = {}) {
  if (status === 409) {
    return "Esta solicitud ya fue recibida. Verifica antes de enviarla nuevamente.";
  }

  if (status === 422) {
    if (body.errors?.phone) return "El número no corresponde al formato internacional esperado.";
    if (body.errors?.email) return "Ingresa una dirección de correo electrónico válida.";
    return "Revisa los campos marcados y corrige la información.";
  }

  if (status === 429) {
    return "Has realizado demasiados intentos. Espera un momento e inténtalo nuevamente.";
  }

  if (status === 503) {
    if (body.code === "INFORMATION_REQUEST_SCHEMA_NOT_READY") {
      return "El registro de solicitudes todavía no está activado. Se requiere autorizar la migración pendiente.";
    }
    if (body.code === "INFORMATION_REQUEST_STORAGE_UNAVAILABLE") {
      return "No fue posible guardar tu solicitud. El equipo técnico debe revisar el servicio.";
    }
    return "El servicio de solicitudes no está disponible temporalmente.";
  }

  if (status >= 500) {
    return "Ocurrió un inconveniente inesperado. Inténtalo nuevamente más tarde.";
  }

  return "No fue posible procesar la solicitud. Revisa la información e inténtalo de nuevo.";
}

export function connectionErrorMessage(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return "El servicio de solicitudes no está disponible temporalmente. Inténtalo nuevamente en unos minutos.";
  }

  return "No pudimos conectar con el servicio. Comprueba tu conexión e inténtalo nuevamente.";
}
