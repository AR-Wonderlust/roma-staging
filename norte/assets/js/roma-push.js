/* ROMA Web Push client. Load once near the end of the page. */
(() => {
  const config = window.ROMAPushConfig || {};
  const apiBase = (config.apiBase || "").replace(/\/$/, "");
  const siteOrigin = location.origin;
  const siteBase = `/${(config.siteBase || "/").split("/").filter(Boolean).join("/")}${(config.siteBase || "/").split("/").filter(Boolean).length ? "/" : ""}`;
  const button = document.querySelector("[data-roma-push-toggle]");
  const buttonLabel = button?.querySelector("[data-roma-push-label]");
  const status = document.querySelector("[data-roma-push-status]");
  const activities = document.querySelector("[data-roma-push-topic='activities']");
  const live = document.querySelector("[data-roma-push-topic='live']");
  if (!button || !status || !apiBase || !location.pathname.startsWith(siteBase)) return;

  const say = (message) => { status.textContent = message; };
  const base64ToBytes = (value) => {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
  };
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  async function currentSubscription() {
    const registration = await navigator.serviceWorker.getRegistration(siteBase);
    return registration ? registration.pushManager.getSubscription() : null;
  }

  async function refresh() {
    if (!supported) {
      button.disabled = true;
      say("Este navegador no admite notificaciones web push.");
      return;
    }
    try {
      const subscription = await currentSubscription();
      if (buttonLabel) buttonLabel.textContent = subscription ? "Desactivar avisos" : (buttonLabel.dataset.defaultLabel || "Activar avisos ROMA");
      say(subscription ? "Avisos activados en este dispositivo." : "Elegí qué avisos querés recibir.");
    } catch {
      say("No se pudo consultar el estado de las notificaciones.");
    }
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const existing = await currentSubscription();
      if (existing) {
        const removed = await fetch(`${apiBase}/v1/unsubscribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint })
        });
        if (!removed.ok) throw new Error("No se pudo eliminar la suscripción del servidor.");
        await existing.unsubscribe();
        say("Avisos desactivados en este dispositivo.");
        await refresh();
        return;
      }

      if (Notification.permission === "denied") {
        say("El permiso está bloqueado en el navegador. Cambialo en la configuración del sitio y volvé a intentar.");
        return;
      }

      const topics = [];
      if (activities?.checked) topics.push("activities");
      if (live?.checked) topics.push("live");
      if (!topics.length) {
        say("Seleccioná al menos un tipo de aviso.");
        return;
      }

      // Permission is requested only after this explicit user action.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        say("No se activaron los avisos porque no se concedió el permiso.");
        return;
      }

      const workerUrl = new URL(`${siteBase}sw.js`, siteOrigin);
      const registration = await navigator.serviceWorker.register(workerUrl.href, { scope: siteBase });
      const keyResponse = await fetch(`${apiBase}/v1/public-key`);
      if (!keyResponse.ok) throw new Error("No se pudo obtener la clave pública.");
      const { publicKey } = await keyResponse.json();
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64ToBytes(publicKey)
      });
      const response = await fetch(`${apiBase}/v1/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription, topics, origin: siteOrigin })
      });
      if (!response.ok) throw new Error("No se pudo guardar la suscripción.");
      await refresh();
    } catch (error) {
      console.error("ROMA Web Push:", error);
      say("No se pudo completar la suscripción. Revisá la conexión e intentá nuevamente.");
    } finally {
      button.disabled = false;
    }
  });

  refresh();
})();
