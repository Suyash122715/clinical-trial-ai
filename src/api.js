// api.js — All backend API calls
const BASE = "http://localhost:8000";

export async function fetchDashboard() {
  const r = await fetch(`${BASE}/dashboard`);
  return r.json();
}

export async function fetchTrials() {
  const r = await fetch(`${BASE}/trials`);
  return r.json();
}

export async function fetchPatients(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`${BASE}/patients${qs ? "?" + qs : ""}`);
  return r.json();
}

export async function fetchSecurityLogs(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`${BASE}/security/logs${qs ? "?" + qs : ""}`);
  return r.json();
}

export async function fetchRiskScores() {
  const r = await fetch(`${BASE}/security/risk-scores`);
  return r.json();
}

export async function fetchAlerts(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`${BASE}/alerts${qs ? "?" + qs : ""}`);
  return r.json();
}

export async function fetchDataQuality(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`${BASE}/data-quality${qs ? "?" + qs : ""}`);
  return r.json();
}

export async function uploadProtocol(file) {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(`${BASE}/protocol/upload`, { method: "POST", body: fd });
  return r.json();
}

export async function uploadPatient(file, trialId) {
  const fd = new FormData();
  fd.append("file", file);
  if (trialId) fd.append("trial_id", trialId);
  const r = await fetch(`${BASE}/patient/upload`, { method: "POST", body: fd });
  return r.json();
}

export async function simulateSecurity() {
  const r = await fetch(`${BASE}/security/simulate`, { method: "POST" });
  return r.json();
}

export async function updateAlertStatus(id, status) {
  const r = await fetch(`${BASE}/security/alerts/${id}?status=${status}`, { method: "PATCH" });
  return r.json();
}

export async function updateDQIssueStatus(id, status) {
  const r = await fetch(`${BASE}/data-quality/${id}?status=${status}`, { method: "PATCH" });
  return r.json();
}
