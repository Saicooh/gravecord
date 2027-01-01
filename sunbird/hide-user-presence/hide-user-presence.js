// @description Oculta en tu dispositivo la actividad de usuarios elegidos por ID o desde un mensaje.
// @author Saicooh
// @version 0.3.0
// @permissions gateway

(() => {
  "use strict";
  const ui = phoenix.ui;
  const notify = text => ui.toast(text);
  const key = "filteredUsers";
  let ids = new Set(), readable = true, self = null, offline = true;
  let readyCount = 0, inspected = 0, seen = 0, filtered = 0;
  let live = false, updates = 0, requested = 0;

  // Snowflakes are unsigned 64-bit integers. Never round them through Number.
  function idString(value) {
    if (typeof value === "string") return value;
    return Number.isSafeInteger(value) && value > 0 ? String(value) : null;
  }
  function valid(id) {
    return typeof id === "string" && /^[1-9]\d{0,19}$/.test(id) &&
      (id.length < 20 || id <= "18446744073709551615");
  }
  function currentUser() {
    try { self = idString(phoenix.here?.()?.userId) || self; } catch (_) { /* READY fallback */ }
    return self;
  }
  try {
    const saved = phoenix.storage.get(key);
    if (saved != null) {
      if (!Array.isArray(saved) || !saved.every(valid)) throw Error("Invalid list");
      ids = new Set(saved);
    }
  } catch (_) {
    readable = false;
    phoenix.log.warn("No se pudo leer la lista. Se bloquearon las escrituras.");
  }
  currentUser();

  function save(next) {
    if (!readable) { notify("Lista inaccesible. Recarga el plugin."); return false; }
    try { phoenix.storage.set(key, Array.from(next)); }
    catch (_) { notify("No se pudo guardar la lista."); return false; }
    ids = next;
    return true;
  }

  // Only update local stores. Never send a presence to Discord.
  function apply(targets) {
    if (!prefs.offline) return "Se aplicará en la próxima actualización de actividad.";
    if (!currentUser()) return "Abre un chat y pulsa Aplicar ahora.";
    if (!live || typeof phoenix.enqueue !== "function") return "Actualización local no disponible.";
    let count = 0, failed = 0;
    for (const id of targets) {
      if (id === self || !ids.has(id)) continue;
      try {
        phoenix.enqueue(phoenix.gateway.presenceUpdate, {
          user: {id}, status: "offline", activities: [], client_status: {}
        });
        count++;
        requested++;
      } catch (_) { failed++; }
    }
    return "Actualizaciones solicitadas: " + count + (failed ? " · Fallidas: " + failed : "");
  }

  function add(text) {
    const next = new Set(ids);
    const added = [];
    currentUser();
    for (const token of text.split(/[,;\s]+/)) {
      if (!token) continue;
      const match = /^<@!?(\d+)>$/.exec(token);
      const id = match ? match[1] : token;
      if (!valid(id)) return notify("ID inválido. No se cambió la lista.");
      if (id === self) return notify("Quita tu propia cuenta y vuelve a intentarlo.");
      if (!next.has(id)) { next.add(id); added.push(id); }
    }
    if (!added.length) return notify(text.trim() ? "No hay IDs nuevos." : "Introduce un ID y pulsa Enter o Ir.");
    if (save(next)) notify("Añadidos: " + added.length + ". " + apply(added));
  }
  function remove(id) {
    if (!ids.has(id)) return;
    const next = new Set(ids);
    next.delete(id);
    if (save(next)) notify("Filtro quitado. El estado volverá al actualizarse o reiniciar Discord.");
  }
  function manage() {
    if (!readable) return notify("No se pudo leer la lista.");
    if (!ids.size) return notify("Lista vacía. Añade un ID o mantén pulsado un mensaje.");
    /** @type {Phoenix.PageSection[]} */
    const sections = [];
    for (const id of ids) {
      sections.push({type: "buttons", buttons: [{
        label: "Quitar " + id, onPress() { page.close(); remove(id); }
      }]});
    }
    const page = ui.openPage({title: "Usuarios filtrados (" + ids.size + ")", sections});
  }
  function report() {
    currentUser();
    const active = ids.size - (ids.has(self) ? 1 : 0);
    const stats = "IDs activos: " + active + " · Eventos: " + seen +
      " · En vivo: " + updates + " · Presencias filtradas: " + filtered;
    const detail = "Inicio: " + readyCount + " · Presencias con ID: " + inspected +
      " · Actualizaciones locales solicitadas: " + requested;
    const reason = !readable ? "No se pudo leer la lista." :
      !active ? "Añade usuarios desde un mensaje o guarda sus IDs en los ajustes." :
      !live ? "Esta versión no expone presenceUpdate." :
      !filtered ? "Sin coincidencias entrantes. Las solicitudes locales se cuentan aparte." :
      "El filtro recibió datos de al menos un usuario seleccionado.";
    ui.openPage({title: "Diagnóstico · 0.3.0", sections: [
      {type:"text", text:stats}, {type:"text", text:detail}, {type:"text", text:reason}
    ]});
  }

  // The text setting is an import field. Removing an ID must survive reload
  // even if the keyboard leaves the last submitted text on screen.
  const prefs = phoenix.settings.define({
    input: {type:"text", title:"IDs para añadir",
      description:"Separa con comas, pulsa Enter o Ir y toca Añadir IDs.", default:""},
    addUsers: {type:"button", title:"Añadir IDs",
      description:"Importa el texto guardado. Revisa la lista en Administrar usuarios.",
      onPress() { add(prefs.input || ""); }},
    manage: {type:"button", title:"Administrar usuarios", onPress:manage},
    offline: {type:"switch", title:"Mostrar también como desconectados", default:true,
      description:"Si lo desactivas, el estado real volverá con la próxima actualización."},
    refresh: {type:"button", title:"Aplicar ahora",
      description:"Actualiza la vista local en modo desconectado. Afecta a las sesiones abiertas.",
      onPress() { notify(ids.size ? apply(ids) : "La lista está vacía."); }},
    diagnostics: {type:"button", title:"Comprobar filtro · 0.3.0", onPress:report}
  });
  function mask(p, memberId) {
    if (!p || typeof p !== "object" || Array.isArray(p)) return;
    const id = idString(p.user?.id ?? p.user_id ?? memberId);
    if (id) inspected++;
    if (!id || id === self || !ids.has(id)) return;
    if (p.activities?.length) p.activities = [];
    if (p.hidden_activities?.length) p.hidden_activities = [];
    if (p.game != null) p.game = null;
    if (offline) {
      p.status = "offline";
      if (p.client_status != null) p.client_status = {};
    }
    filtered++;
  }
  function list(rows) {
    if (!Array.isArray(rows)) return;
    for (let i = 0; i < rows.length; i++) mask(rows[i]);
  }
  function batch(data) {
    list(data.presences);
    const merged = data.merged_presences;
    list(merged?.friends);
    if (Array.isArray(merged?.guilds)) {
      for (const group of merged.guilds) list(group);
    }
    if (Array.isArray(data.guilds)) {
      for (const guild of data.guilds) list(guild?.presences);
    }
  }
  function member(row) {
    const m = row?.member;
    if (m?.presence) mask(m.presence, m.user?.id ?? m.user_id);
  }
  function members(data) {
    if (!Array.isArray(data.ops)) return;
    for (const op of data.ops) {
      if (op?.item) member(op.item);
      if (Array.isArray(op?.items)) for (const row of op.items) member(row);
    }
  }
  // Sunbird conserva las mutaciones en before. Nunca devolver false ni
  // un objeto parcial: otros plugins y el cliente necesitan el resto.
  function attach(name, handle) {
    const sig = phoenix.gateway[name];
    if (!sig) return false;
    try {
      phoenix.hook(sig, { before(data) {
        if (!data || typeof data !== "object") return;
        seen++;
        if (name === "ready" || name === "readySupplemental") readyCount++;
        if (ids.size) offline = prefs.offline;
        if (name === "presenceUpdate") updates++;
        if (name === "ready") self = idString((/** @type {Phoenix.Ready} */ (data)).user?.id) || self;
        if (ids.size) handle(data);
      }});
      return true;
    } catch (_) {
      phoenix.log.warn("No se pudo registrar " + name);
      return false;
    }
  }
  live = attach("presenceUpdate", mask);
  if (!live) phoenix.log.warn("Falta presenceUpdate. El filtrado en vivo puede fallar.");
  attach("ready", batch);
  attach("readySupplemental", batch);
  attach("guildCreate", batch);
  attach("guildMembersChunk", batch);
  attach("guildMemberListUpdate", members);
  attach("presencesReplace", data => list(Array.isArray(data) ? data : data.presences));

  function author(ctx) {
    const id = idString(ctx.message?.author?.id);
    return valid(id) && id !== self && id !== idString(ctx.currentUserId) ? id : null;
  }
  function change(ctx, hide) {
    const id = author(ctx);
    if (!id || ids.has(id) === hide) return;
    if (hide) add(id);
    else remove(id);
  }
  if (typeof ui.addMessageAction === "function") {
    try {
      for (const hide of [true, false]) {
        ui.addMessageAction({
          label: hide ? "Ocultar actividad del autor" : "Mostrar actividad del autor",
          visible(ctx) {
            const id = author(ctx);
            return !!id && ids.has(id) !== hide;
          },
          onPress(ctx) { change(ctx, hide); }
        });
      }
    } catch (_) { phoenix.log.warn("Menú no disponible. Usa los IDs en ajustes."); }
  }
})();
