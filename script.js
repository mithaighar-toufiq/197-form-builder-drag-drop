"use strict";
/* FormForge - #197 Form Builder Drag-Drop (Advanced). Local-only demo. */
var LS_KEY = "formForge197.v1";
var FIELD_TYPES = {
  text: { label: "Text", icon: '<path d="M4 6h16M4 12h16M4 18h9" stroke="#f2762e" stroke-width="2.4" stroke-linecap="round" fill="none"/>' },
  email: { label: "Email", icon: '<rect x="3" y="6" width="18" height="13" rx="2" fill="none" stroke="#f2762e" stroke-width="2.2"/><path d="M4 8l8 6 8-6" fill="none" stroke="#f2762e" stroke-width="2.2"/>' },
  number: { label: "Number", icon: '<path d="M9 4L7 20M17 4l-2 16M4 9h17M3 15h17" stroke="#f2762e" stroke-width="2.2" stroke-linecap="round" fill="none"/>' },
  textarea: { label: "Long text", icon: '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="#f2762e" stroke-width="2.2"/><path d="M7 9h10M7 13h10M7 17h6" stroke="#f2762e" stroke-width="2.2" stroke-linecap="round"/>' },
  select: { label: "Dropdown", icon: '<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="#f2762e" stroke-width="2.2"/><path d="M8 10.5l4 4 4-4" fill="none" stroke="#f2762e" stroke-width="2.2" stroke-linecap="round"/>' },
  radio: { label: "Single choice", icon: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#f2762e" stroke-width="2.2"/><circle cx="12" cy="12" r="3.6" fill="#f2762e"/>' },
  checkbox: { label: "Checkboxes", icon: '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="#f2762e" stroke-width="2.2"/><path d="M8 12.5l2.6 2.6L16 9.5" fill="none" stroke="#f2762e" stroke-width="2.4" stroke-linecap="round"/>' },
  date: { label: "Date", icon: '<rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="#f2762e" stroke-width="2.2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="#f2762e" stroke-width="2.2" stroke-linecap="round"/>' }
};
var OPTION_TYPES = ["select", "radio", "checkbox"];

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function uid() { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function $(id) { return document.getElementById(id); }
function slugKey(label, fallback) {
  var s = String(label || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return s || fallback;
}

function seedData() {
  var f = [
    { id: uid(), type: "text", label: "Full name", placeholder: "Your name", required: true, options: [] },
    { id: uid(), type: "email", label: "Email address", placeholder: "you@example.com", required: true, options: [] },
    { id: uid(), type: "number", label: "Number of guests", placeholder: "1", required: true, options: [] },
    { id: uid(), type: "select", label: "Session", placeholder: "", required: true, options: ["Morning", "Afternoon", "Evening"] },
    { id: uid(), type: "checkbox", label: "Interests", placeholder: "", required: false, options: ["Coding", "Design", "Marketing"] },
    { id: uid(), type: "date", label: "Preferred date", placeholder: "", required: false, options: [] }
  ];
  var form = {
    id: uid(), title: "Event Registration (sample)",
    description: "Sample form: register for the demo workshop.",
    submitText: "Register", createdAt: Date.now() - 200000, fields: f
  };
  function sub(values, daysAgo) {
    var answers = {};
    f.forEach(function (field, i) { answers[field.id] = values[i]; });
    return { id: uid(), formId: form.id, answers: answers, sample: true, at: Date.now() - daysAgo * 86400000 };
  }
  return {
    forms: [form],
    submissions: [
      sub(["Ayesha Khan", "ayesha@example.com", "2", "Morning", ["Coding", "Design"], "2026-12-20"], 2),
      sub(["Ravi Kumar", "ravi@example.com", "1", "Evening", ["Marketing"], "2026-12-21"], 1)
    ]
  };
}

var state = load();
var editingFormId = null;   /* null = unsaved new form in builder */
var draftFields = [];
var selectedFieldId = null;
var dragFieldId = null;
var lastOutput = { kind: "", text: "", filename: "" };

function load() {
  try {
    var raw = localStorage.getItem(LS_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.forms) && Array.isArray(parsed.submissions)) return parsed;
    }
  } catch (e) { /* storage unavailable */ }
  return seedData();
}
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* guarded */ }
}
function toast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  setTimeout(function () { t.hidden = true; }, 2600);
}
function formById(id) {
  for (var i = 0; i < state.forms.length; i++) if (state.forms[i].id === id) return state.forms[i];
  return null;
}
function submissionsFor(id) {
  return state.submissions.filter(function (s) { return s.formId === id; });
}
function fieldById(id) {
  for (var i = 0; i < draftFields.length; i++) if (draftFields[i].id === id) return draftFields[i];
  return null;
}

/* ---------- validation ---------- */
function validateFormSchema(data) {
  var errors = [];
  if (!data.title || data.title.trim().length < 3) errors.push("Form title must be at least 3 characters.");
  if (!Array.isArray(data.fields) || data.fields.length < 1) errors.push("Add at least one field.");
  (data.fields || []).forEach(function (f, i) {
    var n = i + 1;
    if (!FIELD_TYPES[f.type]) errors.push("Field " + n + ": unknown type.");
    if (!f.label || !f.label.trim()) errors.push("Field " + n + ": label is empty.");
    if (OPTION_TYPES.indexOf(f.type) !== -1) {
      var opts = (f.options || []).map(function (o) { return String(o || "").trim(); }).filter(Boolean);
      if (opts.length < 1) errors.push("Field " + n + " (" + (f.label || "?") + "): add at least one option.");
    }
  });
  return errors;
}
function normalizeForm(data, keepId) {
  return {
    id: keepId || uid(),
    title: String(data.title || "").trim(),
    description: String(data.description || "").trim(),
    submitText: String(data.submitText || "Submit").trim() || "Submit",
    createdAt: data.createdAt || Date.now(),
    fields: (data.fields || []).map(function (f) {
      return {
        id: f.id || uid(), type: f.type, label: String(f.label || "").trim(),
        placeholder: String(f.placeholder || "").trim(),
        required: !!f.required,
        options: OPTION_TYPES.indexOf(f.type) !== -1
          ? (f.options || []).map(function (o) { return String(o).trim(); }).filter(Boolean)
          : []
      };
    })
  };
}
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function validateSubmission(form, answers) {
  var errors = {};
  form.fields.forEach(function (f) {
    var v = answers[f.id];
    var isEmpty = v === undefined || v === null ||
      (Array.isArray(v) ? v.length === 0 : String(v).trim() === "");
    if (f.required && isEmpty) { errors[f.id] = f.label + " is required."; return; }
    if (isEmpty) return;
    if (f.type === "email" && !EMAIL_RE.test(String(v).trim())) {
      errors[f.id] = "Enter a valid email address.";
    } else if (f.type === "number" && isNaN(Number(v))) {
      errors[f.id] = "Enter a number.";
    } else if (f.type === "date" && isNaN(Date.parse(v))) {
      errors[f.id] = "Enter a valid date.";
    } else if ((f.type === "select" || f.type === "radio") && f.options.indexOf(v) === -1) {
      errors[f.id] = "Pick one of the given options.";
    } else if (f.type === "checkbox") {
      var bad = (Array.isArray(v) ? v : [v]).some(function (x) { return f.options.indexOf(x) === -1; });
      if (bad) errors[f.id] = "Pick only from the given options.";
    }
  });
  return errors;
}

/* ---------- forms list ---------- */
function renderHeaderStats() {
  $("statForms").textContent = state.forms.length;
  $("statFields").textContent = state.forms.reduce(function (s, f) { return s + f.fields.length; }, 0);
  $("statSubmissions").textContent = state.submissions.length;
}
function filteredForms() {
  var search = $("searchInput").value.trim().toLowerCase();
  var sort = $("sortSelect").value;
  var list = state.forms.filter(function (f) {
    return !search || (f.title + " " + f.description).toLowerCase().indexOf(search) !== -1;
  });
  if (sort === "title") list.sort(function (a, b) { return a.title.localeCompare(b.title); });
  else if (sort === "fields") list.sort(function (a, b) { return b.fields.length - a.fields.length; });
  else if (sort === "submissions") list.sort(function (a, b) { return submissionsFor(b.id).length - submissionsFor(a.id).length; });
  else list.sort(function (a, b) { return b.createdAt - a.createdAt; });
  return list;
}
function renderForms() {
  var list = filteredForms();
  $("formCount").textContent = "Showing " + list.length + " of " + state.forms.length + " forms";
  $("formEmpty").hidden = list.length > 0;
  $("formGrid").innerHTML = list.map(function (f) {
    return '<article class="card"><h3>' + esc(f.title) + "</h3>" +
      "<p>" + esc(f.description || "No description.") + "</p>" +
      '<div class="meta">' + f.fields.length + " fields | " + submissionsFor(f.id).length + " submissions</div>" +
      '<div class="actions">' +
      '<button type="button" class="btn primary small" data-act="open" data-id="' + esc(f.id) + '">Open in builder</button>' +
      '<button type="button" class="btn small" data-act="subs" data-id="' + esc(f.id) + '">Submissions</button>' +
      '<button type="button" class="btn small" data-act="duplicate" data-id="' + esc(f.id) + '">Duplicate</button>' +
      '<button type="button" class="btn danger small" data-act="delete" data-id="' + esc(f.id) + '">Delete</button>' +
      "</div></article>";
  }).join("");
}

/* ---------- builder: fields ---------- */
function defaultField(type) {
  var labels = {
    text: "Text field", email: "Email address", number: "Number", textarea: "Your message",
    select: "Choose one", radio: "Pick one", checkbox: "Select all that apply", date: "Pick a date"
  };
  return {
    id: uid(), type: type, label: labels[type] || "Field", placeholder: "",
    required: false,
    options: OPTION_TYPES.indexOf(type) !== -1 ? ["Option 1", "Option 2"] : []
  };
}
function addField(type, atIndex) {
  if (!FIELD_TYPES[type]) return null;
  var field = defaultField(type);
  if (atIndex === undefined || atIndex === null || atIndex < 0 || atIndex > draftFields.length) {
    draftFields.push(field);
  } else {
    draftFields.splice(atIndex, 0, field);
  }
  selectedFieldId = field.id;
  renderBuilder();
  return field;
}
function moveField(id, dir) {
  var idx = draftFields.findIndex(function (f) { return f.id === id; });
  var target = idx + dir;
  if (idx === -1 || target < 0 || target >= draftFields.length) return false;
  var tmp = draftFields[idx];
  draftFields[idx] = draftFields[target];
  draftFields[target] = tmp;
  renderBuilder();
  return true;
}
function moveFieldTo(id, targetIndex) {
  var idx = draftFields.findIndex(function (f) { return f.id === id; });
  if (idx === -1) return false;
  var field = draftFields.splice(idx, 1)[0];
  if (targetIndex > idx) targetIndex -= 1;
  targetIndex = Math.max(0, Math.min(draftFields.length, targetIndex));
  draftFields.splice(targetIndex, 0, field);
  renderBuilder();
  return true;
}
function removeField(id) {
  draftFields = draftFields.filter(function (f) { return f.id !== id; });
  if (selectedFieldId === id) selectedFieldId = null;
  renderBuilder();
}
function duplicateField(id) {
  var idx = draftFields.findIndex(function (f) { return f.id === id; });
  if (idx === -1) return;
  var copy = JSON.parse(JSON.stringify(draftFields[idx]));
  copy.id = uid();
  copy.label = copy.label + " (copy)";
  draftFields.splice(idx + 1, 0, copy);
  selectedFieldId = copy.id;
  renderBuilder();
}

function fieldControlHtml(f, opts) {
  /* opts: {namePrefix, disabled} */
  var name = opts.namePrefix + f.id;
  var ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "";
  var dis = opts.disabled ? " disabled" : "";
  if (f.type === "textarea") {
    return '<textarea name="' + esc(name) + '" rows="3"' + ph + dis + "></textarea>";
  }
  if (f.type === "select") {
    return '<select name="' + esc(name) + '"' + dis + '><option value="">Select...</option>' +
      f.options.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + "</option>"; }).join("") +
      "</select>";
  }
  if (f.type === "radio" || f.type === "checkbox") {
    return f.options.map(function (o) {
      return '<label class="choice"><input type="' + f.type + '" name="' + esc(name) +
        '" value="' + esc(o) + '"' + dis + "> " + esc(o) + "</label>";
    }).join("");
  }
  var inputType = { text: "text", email: "email", number: "number", date: "date" }[f.type] || "text";
  return '<input type="' + inputType + '" name="' + esc(name) + '"' + ph + dis + ">";
}

function renderPalette() {
  $("paletteItems").innerHTML = Object.keys(FIELD_TYPES).map(function (type) {
    return '<button type="button" class="palette-item" draggable="true" data-field-type="' + type + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' + FIELD_TYPES[type].icon + "</svg>" +
      esc(FIELD_TYPES[type].label) + "</button>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".palette-item"), function (item) {
    item.addEventListener("click", function () {
      addField(item.getAttribute("data-field-type"));
      toast(FIELD_TYPES[item.getAttribute("data-field-type")].label + " field added.");
    });
    item.addEventListener("dragstart", function (ev) {
      dragFieldId = null;
      if (ev.dataTransfer) {
        try {
          ev.dataTransfer.setData("text/plain", "new:" + item.getAttribute("data-field-type"));
          ev.dataTransfer.effectAllowed = "copy";
        } catch (e) { /* guarded */ }
      }
    });
  });
}

function renderCanvas() {
  $("canvasEmpty").hidden = draftFields.length > 0;
  $("canvasFields").innerHTML = draftFields.map(function (f, i) {
    return '<div class="canvas-field' + (f.id === selectedFieldId ? " selected" : "") +
      '" draggable="true" data-field-id="' + esc(f.id) + '" data-index="' + i + '">' +
      '<div class="cf-head"><span><strong>' + esc(f.label) + "</strong>" +
      (f.required ? ' <span class="req">*</span>' : "") +
      ' <span class="cf-type">' + esc(FIELD_TYPES[f.type].label) + "</span></span>" +
      '<span class="cf-tools">' +
      '<button type="button" class="btn small" data-tool="up" data-id="' + esc(f.id) + '"' + (i === 0 ? " disabled" : "") + ">Up</button>" +
      '<button type="button" class="btn small" data-tool="down" data-id="' + esc(f.id) + '"' + (i === draftFields.length - 1 ? " disabled" : "") + ">Down</button>" +
      '<button type="button" class="btn small" data-tool="duplicate" data-id="' + esc(f.id) + '">Copy</button>' +
      '<button type="button" class="btn danger small" data-tool="delete" data-id="' + esc(f.id) + '">Delete</button>' +
      "</span></div>" +
      '<div class="cf-preview">' + fieldControlHtml(f, { namePrefix: "canvas-", disabled: true }) + "</div></div>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".canvas-field"), function (el) {
    var id = el.getAttribute("data-field-id");
    el.addEventListener("click", function (ev) {
      if (ev.target.closest && ev.target.closest("[data-tool]")) return;
      selectedFieldId = id;
      renderBuilder();
    });
    el.addEventListener("dragstart", function (ev) {
      dragFieldId = id;
      el.className += " dragging";
      if (ev.dataTransfer) {
        try {
          ev.dataTransfer.setData("text/plain", "move:" + id);
          ev.dataTransfer.effectAllowed = "move";
        } catch (e) { /* guarded */ }
      }
    });
    el.addEventListener("dragend", function () { dragFieldId = null; renderCanvas(); });
    el.addEventListener("dragover", function (ev) {
      ev.preventDefault();
      el.className = el.className.replace(" drop-before", "") + " drop-before";
    });
    el.addEventListener("dragleave", function () {
      el.className = el.className.replace(" drop-before", "");
    });
    el.addEventListener("drop", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      handleDrop(ev, parseInt(el.getAttribute("data-index"), 10));
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-tool]"), function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-id");
      var tool = btn.getAttribute("data-tool");
      if (tool === "up") moveField(id, -1);
      else if (tool === "down") moveField(id, 1);
      else if (tool === "duplicate") duplicateField(id);
      else if (tool === "delete") removeField(id);
    });
  });
}
function handleDrop(ev, atIndex) {
  var data = "";
  if (ev.dataTransfer) {
    try { data = ev.dataTransfer.getData("text/plain") || ""; } catch (e) { data = ""; }
  }
  if (data.indexOf("new:") === 0) {
    addField(data.slice(4), atIndex);
    return true;
  }
  if (data.indexOf("move:") === 0) {
    return moveFieldTo(data.slice(5), atIndex === undefined ? draftFields.length : atIndex);
  }
  if (dragFieldId) {
    return moveFieldTo(dragFieldId, atIndex === undefined ? draftFields.length : atIndex);
  }
  return false;
}

function renderSettings() {
  var f = fieldById(selectedFieldId);
  if (!f) {
    $("fieldSettings").innerHTML = '<p class="muted">Select a field on the canvas to edit its label, placeholder, options, and required rule.</p>';
    return;
  }
  var optionsHtml = "";
  if (OPTION_TYPES.indexOf(f.type) !== -1) {
    optionsHtml = '<label>Options (one per line)<textarea id="setOptions" rows="4">' +
      esc(f.options.join("\n")) + "</textarea></label>";
  }
  var placeholderHtml = "";
  if (["text", "email", "number", "textarea"].indexOf(f.type) !== -1) {
    placeholderHtml = '<label>Placeholder<input id="setPlaceholder" type="text" value="' + esc(f.placeholder) + '"></label>';
  }
  $("fieldSettings").innerHTML =
    '<p class="muted">Type: <strong>' + esc(FIELD_TYPES[f.type].label) + "</strong></p>" +
    '<label>Label *<input id="setLabel" type="text" value="' + esc(f.label) + '"></label>' +
    placeholderHtml + optionsHtml +
    '<label class="check-line"><input type="checkbox" id="setRequired"' + (f.required ? " checked" : "") + "> Required field</label>" +
    '<p id="setError" class="error" role="alert"></p>';
  function apply() {
    var label = $("setLabel").value;
    if (!label.trim()) { $("setError").textContent = "Label cannot be empty."; return; }
    $("setError").textContent = "";
    f.label = label;
    if ($("setPlaceholder")) f.placeholder = $("setPlaceholder").value;
    if ($("setOptions")) {
      f.options = $("setOptions").value.split("\n").map(function (o) { return o.trim(); }).filter(Boolean);
      if (f.options.length < 1) { $("setError").textContent = "Add at least one option."; }
    }
    f.required = $("setRequired").checked;
    renderCanvas();
    renderPreview();
  }
  ["setLabel", "setPlaceholder", "setOptions", "setRequired"].forEach(function (id) {
    var el = $(id);
    if (el) { el.addEventListener("input", apply); el.addEventListener("change", apply); }
  });
}

function currentDraftForm() {
  return {
    id: editingFormId || "draft",
    title: $("fTitle").value,
    description: $("fDesc").value,
    submitText: $("fSubmitText").value || "Submit",
    fields: draftFields
  };
}
function renderPreview(errors, successMsg) {
  var form = currentDraftForm();
  var fieldsHtml = form.fields.map(function (f) {
    var err = errors && errors[f.id]
      ? '<p class="field-error" data-error-for="' + esc(f.id) + '">' + esc(errors[f.id]) + "</p>" : "";
    if (f.type === "radio" || f.type === "checkbox") {
      return '<div style="margin-bottom:12px"><span style="font-weight:600;font-size:13px">' + esc(f.label) +
        (f.required ? ' <span class="req">*</span>' : "") + "</span>" +
        fieldControlHtml(f, { namePrefix: "prev-" }) + err + "</div>";
    }
    return "<label>" + esc(f.label) + (f.required ? ' <span class="req">*</span>' : "") +
      fieldControlHtml(f, { namePrefix: "prev-" }) + err + "</label>";
  }).join("");
  $("preview").innerHTML =
    '<form class="preview-form" id="previewForm" novalidate>' +
    "<h4>" + esc(form.title || "Untitled form") + "</h4>" +
    (form.description ? '<p class="pdesc">' + esc(form.description) + "</p>" : "") +
    (form.fields.length ? fieldsHtml : '<p class="muted">Add fields to see the preview.</p>') +
    '<button type="submit" class="btn primary" id="previewSubmit">' + esc(form.submitText) + "</button>" +
    (successMsg ? '<div class="preview-success">' + esc(successMsg) + "</div>" : "") +
    '<p class="muted" style="margin-top:10px">Preview submit validates and saves a submission locally (form must be saved first).</p>' +
    "</form>";
  $("previewForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    submitPreview();
  });
}
function collectPreviewAnswers() {
  var answers = {};
  draftFields.forEach(function (f) {
    var name = "prev-" + f.id;
    if (f.type === "checkbox") {
      answers[f.id] = Array.prototype.map.call(
        document.querySelectorAll('input[name="' + name + '"]:checked'),
        function (el) { return el.value; });
    } else if (f.type === "radio") {
      var checked = document.querySelector('input[name="' + name + '"]:checked');
      answers[f.id] = checked ? checked.value : "";
    } else {
      var el = document.querySelector('[name="' + name + '"]');
      answers[f.id] = el ? el.value.trim() : "";
    }
  });
  return answers;
}
function submitPreview() {
  var form = currentDraftForm();
  var answers = collectPreviewAnswers();
  var errors = validateSubmission(form, answers);
  if (Object.keys(errors).length) {
    renderPreview(errors);
    /* restore entered values after re-render */
    restorePreviewAnswers(answers);
    return { ok: false, errors: errors };
  }
  if (!editingFormId || !formById(editingFormId)) {
    renderPreview(null, "Looks valid. Save the form first, then submit the preview to store a submission.");
    restorePreviewAnswers(answers);
    return { ok: false, errors: { _form: "unsaved" } };
  }
  /* keep saved form in sync with builder before storing */
  saveForm(true);
  var submission = { id: uid(), formId: editingFormId, answers: answers, sample: false, at: Date.now() };
  state.submissions.push(submission);
  save();
  renderAll();
  renderPreview(null, "Submission saved locally. See it under the Submissions tab.");
  return { ok: true, submission: submission };
}
function restorePreviewAnswers(answers) {
  draftFields.forEach(function (f) {
    var name = "prev-" + f.id;
    var v = answers[f.id];
    if (f.type === "checkbox") {
      Array.prototype.forEach.call(document.querySelectorAll('input[name="' + name + '"]'), function (el) {
        el.checked = (v || []).indexOf(el.value) !== -1;
      });
    } else if (f.type === "radio") {
      Array.prototype.forEach.call(document.querySelectorAll('input[name="' + name + '"]'), function (el) {
        el.checked = el.value === v;
      });
    } else {
      var el = document.querySelector('[name="' + name + '"]');
      if (el && v !== undefined) el.value = v;
    }
  });
}

function renderBuilder() {
  renderCanvas();
  renderSettings();
  renderPreview();
}
function openInBuilder(form) {
  editingFormId = form ? form.id : null;
  $("fTitle").value = form ? form.title : "";
  $("fDesc").value = form ? form.description : "";
  $("fSubmitText").value = form ? form.submitText : "Submit";
  draftFields = form ? JSON.parse(JSON.stringify(form.fields)) : [];
  selectedFieldId = draftFields.length ? draftFields[0].id : null;
  $("saveError").textContent = "";
  $("builderMsg").textContent = form
    ? "Editing: " + form.title + " - changes save when you press Save form (preview submit also saves)."
    : "New unsaved form - add fields, then press Save form.";
  hideOutput();
  renderBuilder();
  switchTab("builder");
}
function saveForm(silent) {
  var data = {
    title: $("fTitle").value, description: $("fDesc").value,
    submitText: $("fSubmitText").value, fields: draftFields
  };
  var errors = validateFormSchema(data);
  if (errors.length) {
    $("saveError").textContent = errors.join(" ");
    return null;
  }
  $("saveError").textContent = "";
  var saved;
  if (editingFormId && formById(editingFormId)) {
    saved = normalizeForm(data, editingFormId);
    saved.createdAt = formById(editingFormId).createdAt;
    state.forms = state.forms.map(function (f) { return f.id === editingFormId ? saved : f; });
  } else {
    saved = normalizeForm(data);
    editingFormId = saved.id;
    state.forms.push(saved);
  }
  /* keep draft field ids in sync with saved schema */
  draftFields = JSON.parse(JSON.stringify(saved.fields));
  save();
  renderAll();
  if (!silent) {
    $("builderMsg").textContent = "Saved: " + saved.title + " (" + saved.fields.length + " fields).";
    toast("Form saved.");
  }
  renderBuilder();
  return saved;
}

/* ---------- export / generate ---------- */
function showOutput(kind, text, filename) {
  lastOutput = { kind: kind, text: text, filename: filename };
  $("outputWrap").hidden = false;
  $("outputActions").hidden = false;
  $("outputText").value = text;
}
function hideOutput() {
  $("outputWrap").hidden = true;
  $("outputActions").hidden = true;
  $("outputText").value = "";
  lastOutput = { kind: "", text: "", filename: "" };
}
function download(filename, text, type) {
  try {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
    return true;
  } catch (e) { return false; }
}
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "form";
}
function exportSchema() {
  var form = currentDraftForm();
  var errors = validateFormSchema(form);
  if (errors.length) { $("saveError").textContent = errors.join(" "); return ""; }
  $("saveError").textContent = "";
  var schema = normalizeForm(form, editingFormId || undefined);
  var text = JSON.stringify(schema, null, 2);
  showOutput("schema", text, slugify(schema.title) + "-schema.json");
  return text;
}
function generateHtmlSnippet(form) {
  var usedKeys = {};
  function keyFor(f) {
    var base = slugKey(f.label, f.type);
    var key = base, n = 2;
    while (usedKeys[key]) { key = base + "_" + n; n += 1; }
    usedKeys[key] = true;
    return key;
  }
  var fieldsHtml = form.fields.map(function (f) {
    var key = keyFor(f);
    var req = f.required ? " required" : "";
    var star = f.required ? ' <span style="color:#c0392b">*</span>' : "";
    var ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "";
    var control = "";
    if (f.type === "textarea") {
      control = '<textarea name="' + key + '" rows="4"' + ph + req + "></textarea>";
    } else if (f.type === "select") {
      control = '<select name="' + key + '"' + req + '><option value="">Select...</option>' +
        f.options.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + "</option>"; }).join("") +
        "</select>";
    } else if (f.type === "radio" || f.type === "checkbox") {
      control = f.options.map(function (o, i) {
        return '<label class="choice"><input type="' + f.type + '" name="' + key + '" value="' + esc(o) + '"' +
          (f.required && f.type === "radio" && i === 0 ? " required" : "") + "> " + esc(o) + "</label>";
      }).join("\n      ");
      return '    <fieldset>\n      <legend>' + esc(f.label) + star + "</legend>\n      " + control + "\n    </fieldset>";
    } else {
      var inputType = { text: "text", email: "email", number: "number", date: "date" }[f.type] || "text";
      control = '<input type="' + inputType + '" name="' + key + '"' + ph + req + ">";
    }
    return "    <label>" + esc(f.label) + star + "\n      " + control + "\n    </label>";
  }).join("\n");
  return "<!DOCTYPE html>\n" +
    '<html lang="en">\n<head>\n<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    "<title>" + esc(form.title || "Form") + "</title>\n" +
    "<style>\n" +
    "  body { font-family: Arial, sans-serif; background: #f4f6f9; margin: 0; padding: 24px; }\n" +
    "  form { background: #ffffff; max-width: 560px; margin: 0 auto; padding: 24px; border-radius: 12px; }\n" +
    "  h1 { font-size: 22px; margin: 0 0 6px; }\n" +
    "  p.desc { color: #5a6a7d; margin: 0 0 16px; }\n" +
    "  label, fieldset { display: block; margin-bottom: 14px; font-weight: 600; font-size: 14px; border: none; padding: 0; }\n" +
    "  legend { font-weight: 600; font-size: 14px; margin-bottom: 6px; }\n" +
    "  input, select, textarea { display: block; width: 100%; margin-top: 5px; padding: 9px 11px; border: 1px solid #b6c0cf; border-radius: 8px; font-size: 14px; box-sizing: border-box; }\n" +
    "  label.choice { display: flex; gap: 8px; align-items: center; font-weight: 400; margin-bottom: 7px; }\n" +
    "  label.choice input { width: auto; margin: 0; }\n" +
    "  button { background: #f2762e; color: #221105; font-weight: 700; border: none; padding: 12px 26px; border-radius: 8px; cursor: pointer; font-size: 15px; }\n" +
    "</style>\n</head>\n<body>\n" +
    '  <!-- Generated by FormForge (#197 Form Builder Drag-Drop). Built by MITHAIGHAR TOUFIQ.\n' +
    "       Point the form action at your own server endpoint to receive submissions. -->\n" +
    '  <form method="post" action="">\n' +
    "    <h1>" + esc(form.title || "Form") + "</h1>\n" +
    (form.description ? '    <p class="desc">' + esc(form.description) + "</p>\n" : "") +
    fieldsHtml + "\n" +
    '    <button type="submit">' + esc(form.submitText || "Submit") + "</button>\n" +
    "  </form>\n</body>\n</html>\n";
}
function generateHtml() {
  var form = currentDraftForm();
  var errors = validateFormSchema(form);
  if (errors.length) { $("saveError").textContent = errors.join(" "); return ""; }
  $("saveError").textContent = "";
  var text = generateHtmlSnippet(form);
  showOutput("html", text, slugify(form.title) + ".html");
  return text;
}
function importForm() {
  var raw = $("importText").value.trim();
  if (!raw) { $("importMsg").textContent = "Paste form schema JSON first."; return 0; }
  var parsed;
  try { parsed = JSON.parse(raw); } catch (e) {
    $("importMsg").textContent = "Import failed: that is not valid JSON.";
    return 0;
  }
  var errors = validateFormSchema(parsed || {});
  if (errors.length) {
    $("importMsg").textContent = "Import failed: " + errors.join(" ");
    return 0;
  }
  var form = normalizeForm(parsed);
  form.id = uid();
  form.createdAt = Date.now();
  form.fields.forEach(function (f) { f.id = uid(); });
  state.forms.push(form);
  save(); renderAll();
  $("importMsg").textContent = "Imported \"" + form.title + "\" with " + form.fields.length + " fields.";
  return 1;
}

/* ---------- submissions ---------- */
function fmtDate(ts) {
  var d = new Date(ts);
  return d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function renderSubSelect(keep) {
  var cur = keep || $("subSelect").value;
  $("subSelect").innerHTML = state.forms.map(function (f) {
    return '<option value="' + esc(f.id) + '">' + esc(f.title) + " (" + submissionsFor(f.id).length + " submissions)</option>";
  }).join("");
  if (formById(cur)) $("subSelect").value = cur;
}
function answerText(v) {
  if (v === undefined || v === null || (Array.isArray(v) && !v.length) || String(v).trim() === "") return "(no answer)";
  return Array.isArray(v) ? v.join(", ") : String(v);
}
function renderSubmissions() {
  renderSubSelect();
  var form = formById($("subSelect").value);
  if (!form) {
    $("subList").innerHTML = "";
    $("subEmpty").hidden = false;
    return;
  }
  var search = $("subSearch").value.trim().toLowerCase();
  var rows = submissionsFor(form.id).slice().sort(function (a, b) { return b.at - a.at; })
    .filter(function (s) {
      if (!search) return true;
      var hay = form.fields.map(function (f) { return answerText(s.answers[f.id]); }).join(" ").toLowerCase();
      return hay.indexOf(search) !== -1;
    });
  $("subEmpty").hidden = rows.length > 0;
  $("subList").innerHTML = rows.map(function (s) {
    var lines = form.fields.map(function (f) {
      return "<p><strong>" + esc(f.label) + ":</strong> " + esc(answerText(s.answers[f.id])) + "</p>";
    }).join("");
    return '<div class="sub-item"><div class="shead"><span>' + esc(fmtDate(s.at)) +
      (s.sample ? ' <span class="sample-tag">SAMPLE</span>' : "") + "</span>" +
      '<button type="button" class="btn danger small" data-del-sub="' + esc(s.id) + '">Delete</button></div>' +
      lines + "</div>";
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll("[data-del-sub]"), function (btn) {
    btn.addEventListener("click", function () {
      state.submissions = state.submissions.filter(function (s) { return s.id !== btn.getAttribute("data-del-sub"); });
      save(); renderAll(); toast("Submission deleted.");
    });
  });
}
function exportSubmissions() {
  var form = formById($("subSelect").value);
  if (!form) return "";
  var payload = {
    form: form.title, exportedAt: new Date().toISOString(),
    submissions: submissionsFor(form.id).map(function (s) {
      var answers = {};
      form.fields.forEach(function (f) { answers[f.label] = s.answers[f.id] === undefined ? "" : s.answers[f.id]; });
      return { id: s.id, at: new Date(s.at).toISOString(), sample: !!s.sample, answers: answers };
    })
  };
  var text = JSON.stringify(payload, null, 2);
  download(slugify(form.title) + "-submissions.json", text, "application/json");
  $("subMsg").textContent = "Exported " + payload.submissions.length + " submission(s) as JSON.";
  return text;
}

function renderAll() {
  renderHeaderStats();
  renderForms();
  renderSubmissions();
}

/* ---------- tabs & events ---------- */
function switchTab(name) {
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
    t.className = "tab" + (t.getAttribute("data-tab") === name ? " active" : "");
  });
  ["forms", "builder", "submissions"].forEach(function (n) {
    $("tab-" + n).className = "panel" + (n === name ? " active" : "");
  });
}
function init() {
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
    t.addEventListener("click", function () { switchTab(t.getAttribute("data-tab")); });
  });
  ["searchInput", "sortSelect"].forEach(function (id) {
    $(id).addEventListener("input", renderForms);
    $(id).addEventListener("change", renderForms);
  });
  $("newFormBtn").addEventListener("click", function () { openInBuilder(null); });
  $("formGrid").addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    var act = btn.getAttribute("data-act");
    if (act === "open") openInBuilder(formById(id));
    else if (act === "subs") { renderSubSelect(id); renderSubmissions(); switchTab("submissions"); }
    else if (act === "duplicate") {
      var f = formById(id);
      if (f) {
        var copy = normalizeForm(JSON.parse(JSON.stringify(f)));
        copy.id = uid();
        copy.title = f.title + " (copy)";
        copy.createdAt = Date.now();
        copy.fields.forEach(function (x) { x.id = uid(); });
        state.forms.push(copy); save(); renderAll(); toast("Form duplicated (no submissions copied).");
      }
    } else if (act === "delete") {
      var form = formById(id);
      if (form && confirm("Delete form \"" + form.title + "\" and its " + submissionsFor(id).length + " submission(s)?")) {
        state.forms = state.forms.filter(function (x) { return x.id !== id; });
        state.submissions = state.submissions.filter(function (s) { return s.formId !== id; });
        if (editingFormId === id) editingFormId = null;
        save(); renderAll(); toast("Form deleted.");
      }
    }
  });
  ["fTitle", "fDesc", "fSubmitText"].forEach(function (id) {
    $(id).addEventListener("input", renderPreview);
  });
  var canvas = $("canvas");
  canvas.addEventListener("dragover", function (ev) {
    ev.preventDefault();
    canvas.className = "drag-over";
    if (ev.dataTransfer) { try { ev.dataTransfer.dropEffect = "copy"; } catch (e) { /* guarded */ } }
  });
  canvas.addEventListener("dragleave", function () { canvas.className = ""; });
  canvas.addEventListener("drop", function (ev) {
    ev.preventDefault();
    canvas.className = "";
    handleDrop(ev, undefined);
  });
  $("saveFormBtn").addEventListener("click", function () { saveForm(false); });
  $("exportSchemaBtn").addEventListener("click", exportSchema);
  $("genHtmlBtn").addEventListener("click", generateHtml);
  $("copyOutputBtn").addEventListener("click", function () {
    var text = $("outputText").value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast("Copied to clipboard."); },
        function () { toast("Copy failed - select the text manually."); });
    } else {
      $("outputText").select();
      toast("Text selected - press Ctrl+C to copy.");
    }
  });
  $("downloadOutputBtn").addEventListener("click", function () {
    if (lastOutput.text) {
      download(lastOutput.filename, lastOutput.text,
        lastOutput.kind === "html" ? "text/html" : "application/json");
    }
  });
  $("importBtn").addEventListener("click", importForm);
  $("subSelect").addEventListener("change", renderSubmissions);
  $("subSearch").addEventListener("input", renderSubmissions);
  $("exportSubsBtn").addEventListener("click", exportSubmissions);
  $("clearSubsBtn").addEventListener("click", function () {
    var form = formById($("subSelect").value);
    if (form && confirm("Clear all submissions for \"" + form.title + "\"?")) {
      state.submissions = state.submissions.filter(function (s) { return s.formId !== form.id; });
      save(); renderAll(); toast("Submissions cleared.");
    }
  });
  renderPalette();
  if (state.forms.length) openInBuilder(state.forms[0]);
  else openInBuilder(null);
  switchTab("forms");
  renderAll();
}
document.addEventListener("DOMContentLoaded", init);

window.FormApp = {
  getState: function () { return state; },
  validateFormSchema: validateFormSchema,
  validateSubmission: validateSubmission,
  addField: addField, moveField: moveField, moveFieldTo: moveFieldTo,
  removeField: removeField, handleDrop: handleDrop,
  getDraftFields: function () { return draftFields; },
  openInBuilder: openInBuilder, saveForm: saveForm,
  submitPreview: submitPreview,
  exportSchema: exportSchema, generateHtml: generateHtml,
  generateHtmlSnippet: generateHtmlSnippet,
  importForm: importForm, exportSubmissions: exportSubmissions,
  submissionsFor: submissionsFor
};
