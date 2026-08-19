/* Mamá Total — lógica de la app. Todos los datos viven en localStorage, en este dispositivo. */
(function () {
  "use strict";

  var STORAGE_KEYS = {
    entries: "mamatotal_entries",
    symptomTypes: "mamatotal_symptom_types",
    reminders: "mamatotal_reminders",
    reminderLog: "mamatotal_reminder_log",
    profile: "mamatotal_profile"
  };

  var DEFAULT_SYMPTOM_TYPES = [
    "Vómito", "Dolor de cabeza", "Dolor de vientre", "Fiebre", "Mareo", "Fatiga", "Diarrea", "Náusea"
  ];

  var COLORS = { blue: "#2a78d6", orange: "#eb6834" };

  // ---------- Utilidades de almacenamiento ----------
  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error("Error leyendo " + key, e);
      return fallback;
    }
  }
  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error("Error guardando " + key, e);
      showToast("No se pudo guardar (¿espacio de almacenamiento lleno?)");
    }
  }

  function getEntries() { return loadJSON(STORAGE_KEYS.entries, []); }
  function setEntries(v) { saveJSON(STORAGE_KEYS.entries, v); }
  function getSymptomTypes() { return loadJSON(STORAGE_KEYS.symptomTypes, DEFAULT_SYMPTOM_TYPES.slice()); }
  function setSymptomTypes(v) { saveJSON(STORAGE_KEYS.symptomTypes, v); }
  function getReminders() { return loadJSON(STORAGE_KEYS.reminders, []); }
  function setReminders(v) { saveJSON(STORAGE_KEYS.reminders, v); }
  function getReminderLog() { return loadJSON(STORAGE_KEYS.reminderLog, {}); }
  function setReminderLog(v) { saveJSON(STORAGE_KEYS.reminderLog, v); }
  function getProfile() { return loadJSON(STORAGE_KEYS.profile, null); }
  function setProfile(v) {
    if (v === null) { localStorage.removeItem(STORAGE_KEYS.profile); } else { saveJSON(STORAGE_KEYS.profile, v); }
  }

  function uid() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }

  // ---------- Fecha / hora ----------
  function pad2(n) { return String(n).padStart(2, "0"); }
  function nowLocalInputValue() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function formatDateShort(iso) {
    var d = new Date(iso);
    return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1);
  }
  function formatDateLong(iso) {
    var d = new Date(iso);
    var dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    var meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    var hoy = new Date(); var ayer = new Date(); ayer.setDate(hoy.getDate() - 1);
    if (d.toDateString() === hoy.toDateString()) return "Hoy";
    if (d.toDateString() === ayer.toDateString()) return "Ayer";
    return dias[d.getDay()] + " " + d.getDate() + " " + meses[d.getMonth()];
  }
  function formatTime(iso) {
    var d = new Date(iso);
    return pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function isToday(iso) {
    var d = new Date(iso), t = new Date();
    return d.toDateString() === t.toDateString();
  }
  function formatDateHuman(d) {
    var meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    return d.getDate() + " " + meses[d.getMonth()] + " " + d.getFullYear();
  }

  // ---------- Cálculo de semanas de embarazo (regla de Naegele: FPP = FUM + 280 días) ----------
  var DIA_MS = 24 * 60 * 60 * 1000;
  var DURACION_EMBARAZO_DIAS = 280;

  function parseLocalDate(yyyyMmDd) {
    var parts = yyyyMmDd.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function computeGestationalInfo(profile) {
    if (!profile || !profile.fecha) return null;
    var fecha = parseLocalDate(profile.fecha);
    if (isNaN(fecha.getTime())) return null;
    var fum = profile.metodo === "fpp" ? new Date(fecha.getTime() - DURACION_EMBARAZO_DIAS * DIA_MS) : fecha;
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    var fumNorm = new Date(fum.getFullYear(), fum.getMonth(), fum.getDate());
    var diffDays = Math.round((hoy - fumNorm) / DIA_MS);
    var fpp = new Date(fumNorm.getTime() + DURACION_EMBARAZO_DIAS * DIA_MS);
    var weeks = Math.floor(diffDays / 7);
    var days = diffDays - weeks * 7;
    var trimestre = weeks < 13 ? 1 : (weeks < 27 ? 2 : 3);
    var fueraDeRango = diffDays < 0 || weeks > 44;
    return { diffDays: diffDays, weeks: weeks, days: days, fpp: fpp, trimestre: trimestre, fueraDeRango: fueraDeRango };
  }

  function statusBadgeHTML(status) {
    return '<span class="status-badge status-' + status.level + '"><span class="status-dot"></span>' + status.label + "</span>";
  }

  // ---------- Toast ----------
  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2400);
  }

  // ---------- Modal de confirmación ----------
  function showConfirm(text, onConfirm) {
    var overlay = document.getElementById("confirm-modal");
    document.getElementById("confirm-modal-text").textContent = text;
    overlay.classList.remove("hidden");
    var okBtn = document.getElementById("confirm-modal-ok");
    var cancelBtn = document.getElementById("confirm-modal-cancel");
    function cleanup() {
      overlay.classList.add("hidden");
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
    }
    function onOk() { cleanup(); onConfirm(); }
    function onCancel() { cleanup(); }
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
  }

  // ---------- Navegación por pestañas ----------
  function switchTab(tabName) {
    document.querySelectorAll(".tab").forEach(function (el) { el.classList.remove("active"); });
    document.querySelectorAll(".tab-btn").forEach(function (el) { el.classList.remove("active"); });
    document.getElementById("tab-" + tabName).classList.add("active");
    document.getElementById("nav-" + tabName).classList.add("active");
    if (tabName === "historial") renderHistorial();
    if (tabName === "graficas") renderGraficas();
    if (tabName === "ajustes") { renderPerfilForm(); renderTiposSintomas(); renderRecordatorios(); }
    if (tabName === "registrar") renderTodaySummaryAndUltimos();
    window.scrollTo(0, 0);
  }

  document.getElementById("tabbar").addEventListener("click", function (e) {
    var btn = e.target.closest(".tab-btn");
    if (btn) switchTab(btn.dataset.tab);
  });

  // ---------- Selector de tipo de registro ----------
  var currentForm = null;
  document.getElementById("type-picker").addEventListener("click", function (e) {
    var btn = e.target.closest(".type-btn");
    if (!btn) return;
    var type = btn.dataset.type;
    document.querySelectorAll(".type-btn").forEach(function (b) { b.classList.toggle("active", b === btn); });
    document.querySelectorAll(".entry-form").forEach(function (f) { f.classList.add("hidden"); });
    var form = document.getElementById("form-" + type);
    form.classList.remove("hidden");
    var dtInput = form.querySelector('input[name="datetime"]');
    if (dtInput) dtInput.value = nowLocalInputValue();
    if (type === "sintoma") populateSintomaSelect();
    if (type === "movimiento") {
      document.querySelectorAll(".movement-btn").forEach(function (b) { b.classList.remove("selected"); });
      document.getElementById("movimiento-sintio-input").value = "";
    }
    currentForm = type;
    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  document.querySelectorAll(".entry-form [data-cancel]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      btn.closest(".entry-form").classList.add("hidden");
      document.querySelectorAll(".type-btn").forEach(function (b) { b.classList.remove("active"); });
      currentForm = null;
    });
  });

  function populateSintomaSelect() {
    var select = document.getElementById("sintoma-tipo-select");
    var tipos = getSymptomTypes();
    select.innerHTML = "";
    tipos.forEach(function (t) {
      var opt = document.createElement("option");
      opt.value = t; opt.textContent = t;
      select.appendChild(opt);
    });
    var addOpt = document.createElement("option");
    addOpt.value = "__nuevo__"; addOpt.textContent = "+ Agregar nuevo tipo…";
    select.appendChild(addOpt);
    document.getElementById("nuevo-sintoma-wrap").classList.add("hidden");
  }

  document.getElementById("sintoma-tipo-select").addEventListener("change", function () {
    document.getElementById("nuevo-sintoma-wrap").classList.toggle("hidden", this.value !== "__nuevo__");
  });

  // ---------- Selector Sí / No de movimiento del bebé ----------
  document.getElementById("movement-picker").addEventListener("click", function (e) {
    var btn = e.target.closest(".movement-btn");
    if (!btn) return;
    document.querySelectorAll(".movement-btn").forEach(function (b) { b.classList.toggle("selected", b === btn); });
    document.getElementById("movimiento-sintio-input").value = btn.dataset.value;
  });

  document.getElementById("btn-agregar-sintoma").addEventListener("click", function () {
    var input = document.getElementById("nuevo-sintoma-input");
    var val = input.value.trim();
    if (!val) return;
    var tipos = getSymptomTypes();
    if (tipos.indexOf(val) === -1) { tipos.push(val); setSymptomTypes(tipos); }
    populateSintomaSelect();
    document.getElementById("sintoma-tipo-select").value = val;
    input.value = "";
    showToast('Tipo "' + val + '" agregado');
  });

  // ---------- Guardar registros ----------
  function handleFormSubmit(type, form) {
    var fd = new FormData(form);
    var entry = { id: uid(), type: type, createdAt: new Date().toISOString() };
    var dtVal = fd.get("datetime");
    entry.datetime = dtVal ? new Date(dtVal).toISOString() : new Date().toISOString();
    entry.nota = (fd.get("nota") || "").toString().trim();

    if (type === "glucosa") {
      entry.valor = Number(fd.get("valor"));
      entry.momento = fd.get("momento");
    } else if (type === "tension") {
      entry.sistolica = Number(fd.get("sistolica"));
      entry.diastolica = Number(fd.get("diastolica"));
      var pulso = fd.get("pulso");
      entry.pulso = pulso ? Number(pulso) : null;
    } else if (type === "sintoma") {
      var tipo = fd.get("sintomaTipo");
      if (tipo === "__nuevo__") { showToast("Agrega el nuevo síntoma antes de guardar"); return false; }
      entry.sintomaTipo = tipo;
      entry.intensidad = fd.get("intensidad");
    } else if (type === "nota") {
      entry.nota = (fd.get("nota") || "").toString().trim();
      if (!entry.nota) { showToast("Escribe algo en la nota"); return false; }
    } else if (type === "movimiento") {
      var sintioVal = fd.get("sintio");
      if (sintioVal !== "si" && sintioVal !== "no") { showToast("Selecciona si sentiste movimiento o no"); return false; }
      entry.sintio = sintioVal === "si";
    }

    var entries = getEntries();
    entries.push(entry);
    setEntries(entries);
    return true;
  }

  ["glucosa", "tension", "sintoma", "nota", "movimiento"].forEach(function (type) {
    var form = document.getElementById("form-" + type);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = handleFormSubmit(type, form);
      if (ok === false) return;
      form.reset();
      form.classList.add("hidden");
      document.querySelectorAll(".type-btn").forEach(function (b) { b.classList.remove("active"); });
      document.querySelectorAll(".movement-btn").forEach(function (b) { b.classList.remove("selected"); });
      currentForm = null;
      showToast("Registro guardado");
      renderTodaySummaryAndUltimos();
    });
  });

  // ---------- Resumen de hoy + últimos registros ----------
  var TYPE_META = {
    glucosa: { icon: "🩸", label: "Glucosa" },
    tension: { icon: "❤️", label: "Tensión" },
    sintoma: { icon: "⚠️", label: "Síntoma" },
    nota: { icon: "📝", label: "Nota" },
    movimiento: { icon: "👶", label: "Movimiento bebé" }
  };

  function entryTitle(e) {
    if (e.type === "glucosa") return e.valor + " mg/dL";
    if (e.type === "tension") return e.sistolica + "/" + e.diastolica + " mmHg";
    if (e.type === "sintoma") return e.sintomaTipo;
    if (e.type === "movimiento") return "Movimiento del bebé";
    return "Nota";
  }
  function entryDetail(e) {
    if (e.type === "glucosa") return e.momento;
    if (e.type === "tension") return e.pulso ? "Pulso: " + e.pulso + " lpm" : "";
    if (e.type === "sintoma") return "Intensidad: " + e.intensidad;
    if (e.type === "movimiento") return "";
    return e.nota || "";
  }
  function entryStatus(e) {
    if (e.type === "movimiento") return e.sintio ? { level: "good", label: "Movimiento sentido" } : { level: "warning", label: "Sin movimiento" };
    return null;
  }

  function renderEntryItem(e, opts) {
    opts = opts || {};
    var meta = TYPE_META[e.type];
    var status = entryStatus(e);
    var html = '<div class="entry-item" data-id="' + e.id + '">';
    html += '<div class="entry-icon">' + meta.icon + "</div>";
    html += '<div class="entry-body">';
    html += '<div class="entry-title-row"><span class="entry-title">' + escapeHTML(entryTitle(e)) + '</span><span class="entry-time">' + formatTime(e.datetime) + "</span></div>";
    var detail = entryDetail(e);
    if (detail) html += '<div class="entry-detail">' + escapeHTML(detail) + "</div>";
    if (status) html += statusBadgeHTML(status);
    if (e.nota && e.type !== "nota") html += '<div class="entry-note">' + escapeHTML(e.nota) + "</div>";
    if (opts.withActions) {
      html += '<div class="entry-actions"><button type="button" class="danger" data-delete="' + e.id + '">Eliminar</button></div>';
    }
    html += "</div></div>";
    return html;
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderTodaySummaryAndUltimos() {
    renderProfileBanner();
    var entries = getEntries();
    var todayEntries = entries.filter(function (e) { return isToday(e.datetime); });
    var counts = { glucosa: 0, tension: 0, sintoma: 0, nota: 0, movimiento: 0 };
    todayEntries.forEach(function (e) { counts[e.type]++; });
    var summaryEl = document.getElementById("today-summary");
    if (todayEntries.length === 0) {
      summaryEl.innerHTML = '<span class="empty">Aún no has registrado nada hoy.</span>';
    } else {
      var parts = [];
      if (counts.glucosa) parts.push("<strong>" + counts.glucosa + "</strong> glucosa");
      if (counts.tension) parts.push("<strong>" + counts.tension + "</strong> tensión");
      if (counts.sintoma) parts.push("<strong>" + counts.sintoma + "</strong> síntoma(s)");
      if (counts.nota) parts.push("<strong>" + counts.nota + "</strong> nota(s)");
      if (counts.movimiento) parts.push("<strong>" + counts.movimiento + "</strong> registro(s) de bebé");
      summaryEl.innerHTML = "Hoy: " + parts.join(" · ");
    }

    var ultimos = entries.slice().sort(function (a, b) { return new Date(b.datetime) - new Date(a.datetime); }).slice(0, 5);
    var wrap = document.getElementById("ultimos-registros");
    if (ultimos.length === 0) {
      wrap.innerHTML = "";
    } else {
      wrap.innerHTML = "<h3>Últimos registros</h3>" + ultimos.map(function (e) { return renderEntryItem(e); }).join("");
    }
  }

  // ---------- Historial ----------
  var historialFilter = "todos";
  document.getElementById("historial-filtros").addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    historialFilter = chip.dataset.filter;
    document.querySelectorAll("#historial-filtros .chip").forEach(function (c) { c.classList.toggle("active", c === chip); });
    renderHistorial();
  });

  function renderPrintHeader() {
    var el = document.getElementById("print-header");
    if (!el) return;
    var profile = getProfile();
    var info = computeGestationalInfo(profile);
    var nombre = profile && profile.nombre ? profile.nombre : "Mamá Total";
    var linea2 = "Historial exportado el " + formatDateHuman(new Date());
    if (info && !info.fueraDeRango) {
      linea2 += " · Semana " + info.weeks + " de embarazo · FPP aprox. " + formatDateHuman(info.fpp);
    }
    el.innerHTML = "<strong>" + escapeHTML(nombre) + "</strong>" + escapeHTML(linea2);
  }

  function renderHistorial() {
    renderPrintHeader();
    var entries = getEntries().slice().sort(function (a, b) { return new Date(b.datetime) - new Date(a.datetime); });
    if (historialFilter !== "todos") entries = entries.filter(function (e) { return e.type === historialFilter; });
    var container = document.getElementById("historial-lista");
    if (entries.length === 0) {
      container.innerHTML = '<div class="empty-state">No hay registros para mostrar.</div>';
      return;
    }
    var groups = [];
    var lastDay = null;
    entries.forEach(function (e) {
      var day = new Date(e.datetime).toDateString();
      if (day !== lastDay) { groups.push({ day: day, iso: e.datetime, items: [] }); lastDay = day; }
      groups[groups.length - 1].items.push(e);
    });
    var html = "";
    groups.forEach(function (g) {
      html += '<div class="historial-dia">' + formatDateLong(g.iso) + "</div>";
      g.items.forEach(function (e) { html += renderEntryItem(e, { withActions: true }); });
    });
    container.innerHTML = html;
  }

  document.getElementById("historial-lista").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-delete]");
    if (!btn) return;
    var id = btn.dataset.delete;
    showConfirm("¿Eliminar este registro? Esta acción no se puede deshacer.", function () {
      var entries = getEntries().filter(function (en) { return en.id !== id; });
      setEntries(entries);
      renderHistorial();
      renderTodaySummaryAndUltimos();
      showToast("Registro eliminado");
    });
  });

  // ---------- Gráficas ----------
  var chartRangeDays = 7;
  var glucosaChart = null, tensionChart = null;

  document.querySelectorAll('#tab-graficas .filter-row .chip').forEach(function (chip) {
    chip.addEventListener("click", function () {
      chartRangeDays = Number(chip.dataset.range);
      document.querySelectorAll('#tab-graficas .filter-row .chip').forEach(function (c) { c.classList.toggle("active", c === chip); });
      renderGraficas();
    });
  });

  function entriesInRange(type, days) {
    var cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return getEntries()
      .filter(function (e) { return e.type === type && new Date(e.datetime).getTime() >= cutoff; })
      .sort(function (a, b) { return new Date(a.datetime) - new Date(b.datetime); });
  }

  function computeStats(values) {
    if (values.length === 0) return null;
    var sum = values.reduce(function (a, b) { return a + b; }, 0);
    return {
      avg: Math.round((sum / values.length) * 10) / 10,
      min: Math.min.apply(null, values),
      max: Math.max.apply(null, values)
    };
  }

  function renderStatsRow(el, stats, unit) {
    if (!stats) { el.innerHTML = ""; return; }
    el.innerHTML =
      '<div class="stat-item"><strong>' + stats.avg + "</strong>Promedio " + unit + "</div>" +
      '<div class="stat-item"><strong>' + stats.min + "</strong>Mínimo " + unit + "</div>" +
      '<div class="stat-item"><strong>' + stats.max + "</strong>Máximo " + unit + "</div>";
  }

  function baseChartOptions(showLegend) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      plugins: {
        legend: {
          display: !!showLegend,
          position: "top",
          align: "end",
          labels: { color: "#52514e", boxWidth: 12, font: { size: 12 } }
        },
        tooltip: {
          backgroundColor: "#0b0b0b",
          titleColor: "#fff",
          bodyColor: "#fff",
          padding: 10,
          cornerRadius: 8
        }
      },
      scales: {
        x: {
          grid: { color: "#e1e0d9", drawTicks: false },
          ticks: { color: "#898781", font: { size: 11 }, maxRotation: 0, autoSkip: true }
        },
        y: {
          grid: { color: "#e1e0d9", drawTicks: false },
          ticks: { color: "#898781", font: { size: 11 } }
        }
      }
    };
  }

  function renderMovimientoStrip() {
    var el = document.getElementById("movement-strip");
    if (!el) return;
    var entries = getEntries().filter(function (e) { return e.type === "movimiento"; });
    var diasCorta = ["D", "L", "M", "X", "J", "V", "S"];
    var html = "";
    for (var i = 6; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      var dayEntries = entries.filter(function (e) { return new Date(e.datetime).toDateString() === d.toDateString(); });
      var status = "muted", symbol = "·";
      if (dayEntries.length) {
        var anySi = dayEntries.some(function (e) { return e.sintio; });
        if (anySi) { status = "good"; symbol = "✓"; } else { status = "warning"; symbol = "!"; }
      }
      html += '<div class="movement-day"><span>' + diasCorta[d.getDay()] + '</span><span class="movement-dot ' + status + '">' + symbol + '</span><span>' + d.getDate() + "</span></div>";
    }
    el.innerHTML = html;
  }

  function renderGraficas() {
    renderMovimientoStrip();
    var glucosaEntries = entriesInRange("glucosa", chartRangeDays);
    var tensionEntries = entriesInRange("tension", chartRangeDays);

    var glucosaEmptyEl = document.getElementById("chart-glucosa-empty");
    var tensionEmptyEl = document.getElementById("chart-tension-empty");

    renderStatsRow(document.getElementById("stats-glucosa"), computeStats(glucosaEntries.map(function (e) { return e.valor; })), "mg/dL");
    renderStatsRow(document.getElementById("stats-tension"), computeStats(tensionEntries.map(function (e) { return e.sistolica; })), "sistólica");

    if (glucosaChart) { glucosaChart.destroy(); glucosaChart = null; }
    if (tensionChart) { tensionChart.destroy(); tensionChart = null; }

    if (glucosaEntries.length < 2) {
      glucosaEmptyEl.classList.remove("hidden");
      document.getElementById("chart-glucosa").classList.add("hidden");
    } else {
      glucosaEmptyEl.classList.add("hidden");
      document.getElementById("chart-glucosa").classList.remove("hidden");
      var gLabels = glucosaEntries.map(function (e) { return formatDateShort(e.datetime) + " " + formatTime(e.datetime); });
      var ctx1 = document.getElementById("chart-glucosa").getContext("2d");
      glucosaChart = new Chart(ctx1, {
        type: "line",
        data: {
          labels: gLabels,
          datasets: [{
            label: "Glucosa",
            data: glucosaEntries.map(function (e) { return e.valor; }),
            borderColor: COLORS.blue,
            backgroundColor: COLORS.blue + "1A",
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: COLORS.blue,
            pointBorderColor: "#fcfcfb",
            pointBorderWidth: 2,
            fill: true,
            tension: 0.25
          }]
        },
        options: baseChartOptions(false)
      });
    }

    if (tensionEntries.length < 2) {
      tensionEmptyEl.classList.remove("hidden");
      document.getElementById("chart-tension").classList.add("hidden");
    } else {
      tensionEmptyEl.classList.add("hidden");
      document.getElementById("chart-tension").classList.remove("hidden");
      var tLabels = tensionEntries.map(function (e) { return formatDateShort(e.datetime) + " " + formatTime(e.datetime); });
      var ctx2 = document.getElementById("chart-tension").getContext("2d");
      tensionChart = new Chart(ctx2, {
        type: "line",
        data: {
          labels: tLabels,
          datasets: [
            {
              label: "Sistólica",
              data: tensionEntries.map(function (e) { return e.sistolica; }),
              borderColor: COLORS.blue,
              backgroundColor: COLORS.blue,
              borderWidth: 2,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBorderColor: "#fcfcfb",
              pointBorderWidth: 2,
              tension: 0.25
            },
            {
              label: "Diastólica",
              data: tensionEntries.map(function (e) { return e.diastolica; }),
              borderColor: COLORS.orange,
              backgroundColor: COLORS.orange,
              borderWidth: 2,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBorderColor: "#fcfcfb",
              pointBorderWidth: 2,
              tension: 0.25
            }
          ]
        },
        options: baseChartOptions(true)
      });
    }
  }

  // ---------- Perfil: banner de semanas de embarazo ----------
  function renderProfileBanner() {
    var el = document.getElementById("profile-banner");
    if (!el) return;
    var profile = getProfile();
    var info = computeGestationalInfo(profile);
    if (!profile || !info) {
      el.innerHTML = '<button type="button" class="profile-setup-btn" data-edit-perfil>👶 Configura tu perfil de embarazo — calcula tu semana automáticamente</button>';
      return;
    }
    var trimestreTexto = { 1: "1er", 2: "2º", 3: "3er" }[info.trimestre] + " trimestre";
    var saludo = profile.nombre ? "Hola, " + escapeHTML(profile.nombre) : "Tu embarazo";
    var semanaTexto, subTexto;
    if (info.fueraDeRango) {
      semanaTexto = "Revisa tu fecha";
      subTexto = "La fecha en Ajustes no parece corresponder a un embarazo en curso.";
    } else {
      semanaTexto = "Semana " + info.weeks + (info.days ? " + " + info.days + " día" + (info.days > 1 ? "s" : "") : "");
      subTexto = trimestreTexto + " · FPP aprox. " + formatDateHuman(info.fpp);
    }
    el.innerHTML =
      '<div class="profile-banner-card">' +
      '<div><div class="profile-greeting">' + escapeHTML(saludo) + '</div>' +
      '<div class="profile-week">' + semanaTexto + '</div>' +
      '<div class="profile-sub">' + subTexto + '</div></div>' +
      '<button type="button" class="profile-edit-btn" data-edit-perfil aria-label="Editar perfil">✏️</button>' +
      "</div>";
  }

  document.getElementById("profile-banner").addEventListener("click", function (e) {
    if (!e.target.closest("[data-edit-perfil]")) return;
    switchTab("ajustes");
    setTimeout(function () {
      var card = document.getElementById("card-perfil");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  });

  // ---------- Ajustes: perfil ----------
  function updatePerfilFechaLabel() {
    var metodo = document.getElementById("input-perfil-metodo").value;
    document.getElementById("perfil-fecha-label-text").textContent =
      metodo === "fpp" ? "Fecha probable de parto" : "Fecha de última regla";
  }

  function updatePerfilPreview() {
    var metodo = document.getElementById("input-perfil-metodo").value;
    var fecha = document.getElementById("input-perfil-fecha").value;
    var preview = document.getElementById("perfil-preview");
    if (!fecha) { preview.textContent = ""; return; }
    var info = computeGestationalInfo({ metodo: metodo, fecha: fecha });
    if (!info || info.fueraDeRango) {
      preview.textContent = "Esa fecha no parece corresponder a un embarazo en curso — revísala.";
      return;
    }
    preview.textContent = "Con esta fecha, hoy estarías en la semana " + info.weeks +
      (info.days ? " + " + info.days + " día" + (info.days > 1 ? "s" : "") : "") +
      " · FPP aprox. " + formatDateHuman(info.fpp) + ".";
  }

  function renderPerfilForm() {
    var profile = getProfile() || { nombre: "", metodo: "fum", fecha: "" };
    document.getElementById("input-perfil-nombre").value = profile.nombre || "";
    document.getElementById("input-perfil-metodo").value = profile.metodo || "fum";
    document.getElementById("input-perfil-fecha").value = profile.fecha || "";
    updatePerfilFechaLabel();
    updatePerfilPreview();
  }

  document.getElementById("input-perfil-metodo").addEventListener("change", function () {
    updatePerfilFechaLabel();
    updatePerfilPreview();
  });
  document.getElementById("input-perfil-fecha").addEventListener("change", updatePerfilPreview);

  document.getElementById("btn-guardar-perfil").addEventListener("click", function () {
    var nombre = document.getElementById("input-perfil-nombre").value.trim();
    var metodo = document.getElementById("input-perfil-metodo").value;
    var fecha = document.getElementById("input-perfil-fecha").value;
    if (!fecha) { showToast("Ingresa una fecha para calcular tus semanas"); return; }
    setProfile({ nombre: nombre, metodo: metodo, fecha: fecha });
    renderProfileBanner();
    showToast("Perfil guardado");
  });

  document.getElementById("btn-borrar-perfil").addEventListener("click", function () {
    showConfirm("¿Borrar los datos de tu perfil (nombre y fecha de embarazo)? Tus registros de salud no se ven afectados.", function () {
      setProfile(null);
      renderPerfilForm();
      renderProfileBanner();
      showToast("Perfil borrado");
    });
  });

  // ---------- Ajustes: tipos de síntomas ----------
  function renderTiposSintomas() {
    var tipos = getSymptomTypes();
    var el = document.getElementById("lista-tipos-sintomas");
    el.innerHTML = tipos.map(function (t) {
      return '<span class="tag-chip">' + escapeHTML(t) + ' <button type="button" data-remove-tipo="' + escapeHTML(t) + '">✕</button></span>';
    }).join("");
  }
  document.getElementById("btn-nuevo-tipo").addEventListener("click", function () {
    var input = document.getElementById("input-nuevo-tipo");
    var val = input.value.trim();
    if (!val) return;
    var tipos = getSymptomTypes();
    if (tipos.indexOf(val) === -1) { tipos.push(val); setSymptomTypes(tipos); renderTiposSintomas(); }
    input.value = "";
  });
  document.getElementById("lista-tipos-sintomas").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove-tipo]");
    if (!btn) return;
    var val = btn.dataset.removeTipo;
    showConfirm('¿Quitar "' + val + '" de la lista de síntomas? (Los registros ya guardados no se borran)', function () {
      var tipos = getSymptomTypes().filter(function (t) { return t !== val; });
      setSymptomTypes(tipos);
      renderTiposSintomas();
    });
  });

  // ---------- Ajustes: recordatorios ----------
  function renderRecordatorios() {
    var rems = getReminders();
    var el = document.getElementById("lista-recordatorios");
    if (rems.length === 0) { el.innerHTML = '<p class="muted-text">No tienes recordatorios configurados.</p>'; return; }
    el.innerHTML = rems.map(function (r) {
      return '<div class="reminder-item"><span class="reminder-time">' + r.time + '</span><span class="reminder-label">' + escapeHTML(r.label || "Registrar datos") + '</span><button type="button" data-remove-rem="' + r.id + '">Eliminar</button></div>';
    }).join("");
    updateNotifStatus();
  }
  document.getElementById("btn-nuevo-recordatorio").addEventListener("click", function () {
    var time = document.getElementById("input-recordatorio-hora").value;
    var label = document.getElementById("input-recordatorio-label").value.trim();
    if (!time) { showToast("Elige una hora"); return; }
    var rems = getReminders();
    rems.push({ id: uid(), time: time, label: label || "Registrar tus datos de salud", enabled: true });
    setReminders(rems);
    document.getElementById("input-recordatorio-label").value = "";
    renderRecordatorios();
    showToast("Recordatorio agregado");
  });
  document.getElementById("lista-recordatorios").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove-rem]");
    if (!btn) return;
    var rems = getReminders().filter(function (r) { return r.id !== btn.dataset.removeRem; });
    setReminders(rems);
    renderRecordatorios();
  });

  function updateNotifStatus() {
    var el = document.getElementById("notif-status");
    if (!("Notification" in window)) { el.textContent = "Este navegador no soporta notificaciones."; return; }
    if (Notification.permission === "granted") el.textContent = "Notificaciones permitidas ✓";
    else if (Notification.permission === "denied") el.textContent = "Notificaciones bloqueadas. Actívalas en la configuración del navegador/sitio.";
    else el.textContent = "Notificaciones aún no permitidas.";
  }

  document.getElementById("btn-permiso-notif").addEventListener("click", function () {
    if (!("Notification" in window)) { showToast("Este navegador no soporta notificaciones"); return; }
    Notification.requestPermission().then(function () { updateNotifStatus(); });
  });

  function checkReminders() {
    var rems = getReminders();
    if (rems.length === 0) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    var now = new Date();
    var hhmm = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
    var todayKey = now.toISOString().slice(0, 10);
    var log = getReminderLog();
    rems.forEach(function (r) {
      if (r.time === hhmm && log[r.id] !== todayKey) {
        notify("Mamá Total", r.label || "Recuerda registrar tus datos de salud");
        log[r.id] = todayKey;
        setReminderLog(log);
      }
    });
  }

  function notify(title, body) {
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg.showNotification) reg.showNotification(title, { body: body, icon: "icons/icon-192.png", badge: "icons/icon-192.png" });
        else new Notification(title, { body: body, icon: "icons/icon-192.png" });
      }).catch(function () { try { new Notification(title, { body: body }); } catch (e) {} });
    } else {
      try { new Notification(title, { body: body, icon: "icons/icon-192.png" }); } catch (e) {}
    }
  }

  setInterval(checkReminders, 20000);

  // ---------- Exportar ----------
  function downloadBlob(content, filename, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function csvEscape(v) {
    if (v === null || v === undefined) return "";
    var s = String(v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  document.getElementById("btn-exportar-csv").addEventListener("click", function () {
    var entries = getEntries().slice().sort(function (a, b) { return new Date(a.datetime) - new Date(b.datetime); });
    if (entries.length === 0) { showToast("No hay datos para exportar"); return; }
    var header = ["Fecha", "Hora", "Tipo", "Valor/Glucosa", "Momento", "Sistólica", "Diastólica", "Pulso", "Síntoma", "Intensidad", "Movimiento bebé", "Nota"];
    var rows = [header];
    entries.forEach(function (e) {
      var d = new Date(e.datetime);
      rows.push([
        d.toLocaleDateString("es"), formatTime(e.datetime), TYPE_META[e.type].label,
        e.type === "glucosa" ? e.valor : "",
        e.type === "glucosa" ? e.momento : "",
        e.type === "tension" ? e.sistolica : "",
        e.type === "tension" ? e.diastolica : "",
        e.type === "tension" ? (e.pulso || "") : "",
        e.type === "sintoma" ? e.sintomaTipo : "",
        e.type === "sintoma" ? e.intensidad : "",
        e.type === "movimiento" ? (e.sintio ? "Sí" : "No") : "",
        e.nota || ""
      ]);
    });
    var csv = "﻿" + rows.map(function (r) { return r.map(csvEscape).join(","); }).join("\r\n");
    downloadBlob(csv, "mamatotal_historial_" + new Date().toISOString().slice(0, 10) + ".csv", "text/csv;charset=utf-8");
    showToast("CSV descargado");
  });

  document.getElementById("btn-exportar-pdf").addEventListener("click", function () {
    historialFilter = "todos";
    document.querySelectorAll("#historial-filtros .chip").forEach(function (c) { c.classList.toggle("active", c.dataset.filter === "todos"); });
    switchTab("historial");
    setTimeout(function () { window.print(); }, 200);
  });

  // ---------- Respaldo / restaurar / borrar ----------
  document.getElementById("btn-backup").addEventListener("click", function () {
    var data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: getEntries(),
      symptomTypes: getSymptomTypes(),
      reminders: getReminders(),
      profile: getProfile()
    };
    downloadBlob(JSON.stringify(data, null, 2), "mamatotal_respaldo_" + new Date().toISOString().slice(0, 10) + ".json", "application/json");
    showToast("Respaldo descargado");
  });

  document.getElementById("input-restaurar").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        showConfirm("¿Restaurar este respaldo? Se combinará con tus datos actuales (los registros duplicados no se repiten).", function () {
          if (Array.isArray(data.entries)) {
            var existing = getEntries();
            var ids = new Set(existing.map(function (en) { return en.id; }));
            data.entries.forEach(function (en) { if (!ids.has(en.id)) existing.push(en); });
            setEntries(existing);
          }
          if (Array.isArray(data.symptomTypes)) {
            var types = getSymptomTypes();
            data.symptomTypes.forEach(function (t) { if (types.indexOf(t) === -1) types.push(t); });
            setSymptomTypes(types);
          }
          if (Array.isArray(data.reminders)) {
            var rems = getReminders();
            var remIds = new Set(rems.map(function (r) { return r.id; }));
            data.reminders.forEach(function (r) { if (!remIds.has(r.id)) rems.push(r); });
            setReminders(rems);
          }
          if (data.profile && !getProfile()) {
            setProfile(data.profile);
          }
          showToast("Respaldo restaurado");
          renderTodaySummaryAndUltimos();
        });
      } catch (err) {
        showToast("El archivo no es un respaldo válido");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-borrar-todo").addEventListener("click", function () {
    showConfirm("¿Borrar TODOS tus datos de salud guardados en este dispositivo? Esta acción no se puede deshacer. Considera hacer un respaldo antes.", function () {
      setEntries([]); setReminders([]); setReminderLog({});
      renderTodaySummaryAndUltimos(); renderHistorial(); renderRecordatorios();
      showToast("Todos los datos fueron borrados");
    });
  });

  // ---------- Service worker ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (err) {
        console.warn("No se pudo registrar el service worker:", err);
      });
    });
  }

  // ---------- Init ----------
  renderTodaySummaryAndUltimos();
})();
