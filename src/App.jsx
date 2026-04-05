import { useState, useEffect, useRef, useCallback } from "react";
import { fetchDashboard, fetchTrials, fetchPatients, fetchSecurityLogs, fetchRiskScores, fetchAlerts, fetchDataQuality, uploadProtocol, uploadPatient, simulateSecurity } from "./api";

// ═══════════════════════════════════════════════════════════
// MOCK DATA — Simulates backend responses for demo
// ═══════════════════════════════════════════════════════════
const FALLBACK_PROTOCOL = {
  trial_name: "CARDIO-SHIELD Phase III — Novel ACE Inhibitor Study",
  phase: "Phase III",
  sponsor: "BioNexus Therapeutics Inc.",
  protocol_id: "BNT-2024-CS-003",
  indication: "Hypertension & Cardiovascular Risk Reduction",
  inclusion_criteria: [
    "Age 18–75 years",
    "Diagnosed hypertension (SBP ≥ 140 mmHg)",
    "eGFR ≥ 45 mL/min/1.73m²",
    "Willing to provide informed consent",
    "No current ACE inhibitor therapy"
  ],
  exclusion_criteria: [
    "Pregnancy or lactation",
    "Severe renal impairment (eGFR < 30)",
    "Known hypersensitivity to ACE inhibitors",
    "Concurrent use of potassium-sparing diuretics",
    "History of angioedema"
  ],
  visit_schedule: [
    { visit: "Screening", week: -2, procedures: ["Medical history", "Physical exam", "ECG", "Lab panel"] },
    { visit: "Baseline (V0)", week: 0, procedures: ["Randomization", "First dose", "Vitals", "Blood draw"] },
    { visit: "Visit 1", week: 4, procedures: ["Vitals", "Safety labs", "AE assessment"] },
    { visit: "Visit 2", week: 12, procedures: ["Vitals", "Efficacy labs", "ECG", "AE assessment"] },
    { visit: "Visit 3", week: 24, procedures: ["Vitals", "Primary endpoint labs", "ECG", "Quality of life"] },
    { visit: "End of Study", week: 52, procedures: ["Final assessment", "Unblinding", "Follow-up plan"] }
  ],
  required_tests: ["CBC", "BMP", "LFTs", "Lipid panel", "HbA1c", "ECG", "Urinalysis", "24h urine protein"],
  primary_endpoint: "Reduction in SBP by ≥ 10 mmHg at Week 24",
  secondary_endpoints: ["Change in DBP", "MACE events", "eGFR preservation", "Quality of Life score"],
  sample_size: 486
};

const FALLBACK_PATIENTS = [
  {
    id: "PT-1001", age: 58, gender: "M", visit: "Visit 2",
    vitals: { sbp: 138, dbp: 88, hr: 72, weight: 82 },
    labs: { hgb: 13.2, wbc: 7.1, creatinine: 0.9, egfr: 78, potassium: 4.1 },
    redacted: ["Name", "Phone", "Address", "Email"],
    status: "Active", risk: "Low",
    flags: []
  },
  {
    id: "PT-1002", age: 64, gender: "F", visit: "Visit 1",
    vitals: { sbp: 155, dbp: 95, hr: 80, weight: 71 },
    labs: { hgb: 11.8, wbc: 6.8, creatinine: 1.1, egfr: 62, potassium: 5.2 },
    redacted: ["Name", "DOB", "NID"],
    status: "Active", risk: "Medium",
    flags: ["Elevated K+: 5.2 mEq/L — monitor closely"]
  },
  {
    id: "PT-1003", age: 71, gender: "M", visit: "Baseline",
    vitals: { sbp: 162, dbp: 101, hr: 88, weight: 95 },
    labs: { hgb: 12.5, wbc: 8.2, creatinine: 1.4, egfr: 51, potassium: 4.5 },
    redacted: ["Name", "Phone", "Address"],
    status: "Active", risk: "High",
    flags: ["BP significantly above target", "eGFR borderline — renal monitoring required"]
  },
  {
    id: "PT-1004", age: 45, gender: "F", visit: "Visit 3",
    vitals: { sbp: 128, dbp: 82, hr: 68, weight: 63 },
    labs: { hgb: 12.9, wbc: 6.5, creatinine: 0.8, egfr: 88, potassium: 4.0 },
    redacted: ["Name", "Email"],
    status: "Active", risk: "Low",
    flags: []
  },
  {
    id: "PT-1005", age: 67, gender: "M", visit: "Visit 1",
    vitals: { sbp: 145, dbp: 92, hr: 76, weight: 110 },
    labs: { hgb: 14.1, wbc: 7.9, creatinine: 1.2, egfr: 58, potassium: 4.8 },
    redacted: ["Name", "Phone"],
    status: "Active", risk: "Medium",
    flags: ["Weight anomaly detected: 110kg — verify measurement"]
  }
];

const FALLBACK_SECURITY_LOGS = [
  { id: 1, user: "Dr_Patel_PI", role: "Principal Investigator", action: "Viewed patient record PT-1001", time: "09:14:22", records: 1, risk: "Low", ip: "192.168.1.10" },
  { id: 2, user: "Researcher_3", role: "Research Coordinator", action: "Bulk export — 200 records", time: "09:31:05", records: 200, risk: "High", ip: "10.0.0.45" },
  { id: 3, user: "Nurse_Williams", role: "Clinical Nurse", action: "Updated vitals PT-1003", time: "10:02:17", records: 1, risk: "Low", ip: "192.168.1.22" },
  { id: 4, user: "Monitor_01", role: "CRA Monitor", action: "Audit trail access — 45 records", time: "10:45:33", records: 45, risk: "Medium", ip: "172.16.0.8" },
  { id: 5, user: "Researcher_3", role: "Research Coordinator", action: "Login from new location", time: "11:10:00", records: 0, risk: "High", ip: "203.0.113.42" },
  { id: 6, user: "DataMgr_Lee", role: "Data Manager", action: "Ran inconsistency report", time: "11:22:48", records: 12, risk: "Low", ip: "192.168.1.33" },
  { id: 7, user: "Dr_Santos", role: "Sub-Investigator", action: "Reviewed visit data PT-1002", time: "13:05:11", records: 1, risk: "Low", ip: "192.168.1.18" },
  { id: 8, user: "Unknown_Session", role: "Unknown", action: "Failed authentication × 5", time: "14:30:00", records: 0, risk: "Critical", ip: "198.51.100.22" }
];

const FALLBACK_INCONSISTENCIES = [
  { id: 1, patient: "PT-1003", field: "Body Weight", visit1: "Visit 1: 72 kg", visit2: "Visit 2: 150 kg", severity: "Critical", type: "Data Jump", status: "Open" },
  { id: 2, patient: "PT-1002", field: "Potassium", value: "5.2 mEq/L", normal: "3.5–5.0", severity: "Warning", type: "Abnormal Value", status: "Under Review" },
  { id: 3, patient: "PT-1001", field: "Visit Date", value: "V2 before V1", normal: "Sequential order", severity: "Critical", type: "Sequence Error", status: "Open" },
  { id: 4, patient: "PT-1005", field: "Creatinine", visit1: "Screening: 0.9", visit2: "V1: 1.8", severity: "Warning", type: "Rapid Change", status: "Resolved" },
  { id: 5, patient: "PT-1004", field: "Missing ECG", value: "No ECG at V2", normal: "Required per protocol", severity: "Info", type: "Missing Data", status: "Open" }
];

// ═══════════════════════════════════════════════════════════
// API — Anthropic API calls
// ═══════════════════════════════════════════════════════════
async function callClaude(systemPrompt, userMessage, onStream) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      stream: true,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }]
    })
  });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value);
    const lines = chunk.split("\n");
    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6);
        if (data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data);
          if (parsed.type === "content_block_delta" && parsed.delta?.text) {
            fullText += parsed.delta.text;
            onStream(fullText);
          }
        } catch {}
      }
    }
  }
  return fullText;
}

// ═══════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════

// Status badge component
const Badge = ({ text, type }) => {
  const styles = {
    Low: { bg: "#d1fae5", color: "#065f46", border: "#a7f3d0" },
    Medium: { bg: "#fef3c7", color: "#92400e", border: "#fde68a" },
    High: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
    Critical: { bg: "#fce7f3", color: "#9d174d", border: "#f9a8d4" },
    Active: { bg: "#dbeafe", color: "#1e40af", border: "#bfdbfe" },
    Resolved: { bg: "#d1fae5", color: "#065f46", border: "#a7f3d0" },
    Open: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" },
    "Under Review": { bg: "#fef3c7", color: "#92400e", border: "#fde68a" },
    Info: { bg: "#e0f2fe", color: "#075985", border: "#bae6fd" },
    Warning: { bg: "#fef3c7", color: "#92400e", border: "#fde68a" }
  };
  const s = styles[text] || styles["Info"];
  return (
    <span style={{
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      letterSpacing: "0.02em", whiteSpace: "nowrap"
    }}>{text}</span>
  );
};

// Metric card
const MetricCard = ({ label, value, sub, color = "#3b82f6", icon }) => (
  <div style={{
    background: "#fff", borderRadius: 16, border: "1px solid #f1f5f9",
    padding: "20px 22px", flex: 1, minWidth: 140,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)"
  }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
      <div>
        <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500, marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}>{label}</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: "#0f172a", lineHeight: 1 }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{sub}</div>}
      </div>
      {icon && <div style={{ fontSize: 22, opacity: 0.7 }}>{icon}</div>}
    </div>
    <div style={{ height: 3, background: "#f1f5f9", borderRadius: 99, marginTop: 16 }}>
      <div style={{ height: 3, background: color, borderRadius: 99, width: "60%" }}></div>
    </div>
  </div>
);

// AI Chat panel
const AIChat = ({ context, systemPrompt, placeholder }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setLoading(true);
    const aiMsgId = Date.now();
    setMessages(prev => [...prev, { role: "ai", text: "", id: aiMsgId }]);

    try {
      await callClaude(
        systemPrompt + "\n\nContext data:\n" + JSON.stringify(context, null, 2),
        userMsg,
        (streamed) => {
          setMessages(prev => prev.map(m => m.id === aiMsgId ? { ...m, text: streamed } : m));
        }
      );
    } catch (e) {
      setMessages(prev => prev.map(m => m.id === aiMsgId ? { ...m, text: "⚠️ API error — check your connection." } : m));
    }
    setLoading(false);
  };

  return (
    <div style={{ background: "#f8fafc", borderRadius: 14, border: "1px solid #e2e8f0", overflow: "hidden" }}>
      <div style={{ background: "linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)", padding: "12px 18px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ade80" }}></div>
        <span style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>AI Clinical Assistant</span>
      </div>
      <div style={{ height: 220, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
        {messages.length === 0 && (
          <div style={{ color: "#94a3b8", fontSize: 13, textAlign: "center", marginTop: 60 }}>{placeholder}</div>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{
              maxWidth: "80%", padding: "9px 14px", borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
              background: m.role === "user" ? "#2563eb" : "#fff",
              color: m.role === "user" ? "#fff" : "#0f172a",
              fontSize: 13, lineHeight: 1.55,
              border: m.role === "ai" ? "1px solid #e2e8f0" : "none",
              boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
              whiteSpace: "pre-wrap"
            }}>
              {m.text || (loading && m.role === "ai" ? <span style={{ opacity: 0.5 }}>Thinking...</span> : "")}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div style={{ padding: "10px 14px", borderTop: "1px solid #e2e8f0", display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && send()}
          placeholder="Ask about this data..."
          style={{ flex: 1, padding: "9px 14px", borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, outline: "none", background: "#fff" }}
        />
        <button
          onClick={send}
          disabled={loading}
          style={{
            padding: "9px 18px", background: loading ? "#93c5fd" : "#2563eb", color: "#fff",
            borderRadius: 10, border: "none", cursor: loading ? "not-allowed" : "pointer",
            fontSize: 13, fontWeight: 600
          }}
        >Send</button>
      </div>
    </div>
  );
};

// File upload zone
const UploadZone = ({ label, onUpload, accept, icon }) => {
  const [dragging, setDragging] = useState(false);
  const [uploaded, setUploaded] = useState(null);
  const ref = useRef();

  const handle = (file) => {
    if (file) {
      setUploaded(file.name);
      onUpload(file);
    }
  };

  return (
    <div
      onClick={() => ref.current.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files[0]); }}
      style={{
        border: `2px dashed ${dragging ? "#2563eb" : uploaded ? "#22c55e" : "#cbd5e1"}`,
        borderRadius: 14, padding: "32px 24px", textAlign: "center", cursor: "pointer",
        background: dragging ? "#eff6ff" : uploaded ? "#f0fdf4" : "#f8fafc",
        transition: "all 0.2s"
      }}
    >
      <input ref={ref} type="file" accept={accept} style={{ display: "none" }} onChange={e => handle(e.target.files[0])} />
      <div style={{ fontSize: 32, marginBottom: 10 }}>{uploaded ? "✅" : icon}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color: uploaded ? "#16a34a" : "#334155" }}>
        {uploaded ? `Uploaded: ${uploaded}` : label}
      </div>
      <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>
        {uploaded ? "Click to replace" : "Click or drag & drop"}
      </div>
    </div>
  );
};

// Progress bar
const ProgressBar = ({ value, max, color = "#2563eb", label }) => (
  <div style={{ marginBottom: 10 }}>
    {label && <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
      <span style={{ fontSize: 12, color: "#64748b" }}>{label}</span>
      <span style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>{Math.round(value / max * 100)}%</span>
    </div>}
    <div style={{ height: 8, background: "#f1f5f9", borderRadius: 99 }}>
      <div style={{ height: 8, width: `${value / max * 100}%`, background: color, borderRadius: 99, transition: "width 0.6s ease" }}></div>
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════
export default function ClinicalTrialAI() {
  const [page, setPage] = useState("overview");
  const [protocolProcessed, setProtocolProcessed] = useState(false);
  const [patientDataProcessed, setPatientDataProcessed] = useState(false);
  const [processingProtocol, setProcessingProtocol] = useState(false);
  const [processingPatient, setProcessingPatient] = useState(false);
  const [protocolAnalysis, setProtocolAnalysis] = useState("");
  const [patientAnalysis, setPatientAnalysis] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);

  // ── Live API state ──
  const [apiProtocol, setApiProtocol] = useState(null);
  const [apiPatients, setApiPatients] = useState([]);
  const [apiSecurityLogs, setApiSecurityLogs] = useState([]);
  const [apiRiskScores, setApiRiskScores] = useState([]);
  const [apiAlerts, setApiAlerts] = useState([]);
  const [apiDQIssues, setApiDQIssues] = useState([]);
  const [apiDashboard, setApiDashboard] = useState(null);
  const [backendUp, setBackendUp] = useState(false);

  // Fallback: use mock data if backend is down
  const protocol = apiProtocol || FALLBACK_PROTOCOL;
  const patients = apiPatients.length > 0 ? apiPatients : FALLBACK_PATIENTS;
  const securityLogs = apiSecurityLogs.length > 0 ? apiSecurityLogs : FALLBACK_SECURITY_LOGS;
  const inconsistencies = apiDQIssues.length > 0 ? apiDQIssues : FALLBACK_INCONSISTENCIES;
  const alertCount = backendUp ? (apiAlerts.filter(a => a.status === "Open").length || 0) : inconsistencies.filter(i => i.status === "Open").length;
  const securityAlertCount = backendUp ? (apiSecurityLogs.filter(l => l.risk_level === "High" || l.risk_level === "Critical").length || 0) : securityLogs.filter(l => l.risk === "High" || l.risk === "Critical").length;

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, trialsRes, patsRes, logsRes, riskRes, alertsRes, dqRes] = await Promise.all([
        fetchDashboard(), fetchTrials(), fetchPatients(), fetchSecurityLogs(), fetchRiskScores(), fetchAlerts(), fetchDataQuality()
      ]);
      setBackendUp(true);
      setApiDashboard(dashRes);
      if (trialsRes.trials?.length > 0) setApiProtocol(trialsRes.trials[0]);
      if (patsRes.patients) setApiPatients(patsRes.patients.map(p => ({ id: p.patient_id, age: p.age, gender: p.gender, visit: p.current_visit, vitals: p.structured_data?.vitals || {}, labs: p.structured_data?.labs || {}, redacted: p.phi_types || [], status: "Active", risk: p.risk_level, flags: p.flags || [] })));
      if (logsRes.logs) setApiSecurityLogs(logsRes.logs.map(l => ({ id: l.id, user: l.user, role: l.role, action: l.action, time: l.timestamp?.split("T")[1]?.slice(0,8) || "", records: l.records_accessed, risk: l.risk_level, ip: l.ip_address, anomaly_score: l.anomaly_score })));
      if (riskRes.risk_scores) setApiRiskScores(riskRes.risk_scores);
      if (alertsRes.alerts) setApiAlerts(alertsRes.alerts);
      if (dqRes.issues) setApiDQIssues(dqRes.issues.map(i => ({ id: i.id, patient: i.patient_id, field: i.field, severity: i.severity, type: i.issue_type, status: i.status, value: i.description, normal: "", visit1: "", visit2: "" })));
    } catch { setBackendUp(false); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const processProtocol = async (file) => {
    setProcessingProtocol(true);
    try {
      const res = await uploadProtocol(file);
      if (res.trial) { setApiProtocol(res.trial); setProtocolProcessed(true); setProtocolAnalysis(`Protocol "${res.trial.name}" (${res.trial.phase}) parsed successfully. ${res.trial.inclusion_criteria?.length || 0} inclusion and ${res.trial.exclusion_criteria?.length || 0} exclusion criteria extracted. Primary endpoint: ${res.trial.primary_endpoint || "N/A"}.`); loadAll(); }
      else { setProtocolAnalysis("Upload succeeded but no structured data was returned."); setProtocolProcessed(true); }
    } catch (e) {
      setProtocolAnalysis("⚠️ Backend error — check if server is running on port 8000.");
    }
    setProcessingProtocol(false);
  };

  const processPatient = async (file) => {
    setProcessingPatient(true);
    try {
      const res = await uploadPatient(file, apiProtocol?.id);
      if (res.patient) { setPatientDataProcessed(true); setPatientAnalysis(`Patient ${res.patient_id} processed. PHI types detected: ${(res.phi_types_detected || []).join(", ") || "none"}. Risk level: ${res.risk_level}. ${res.data_quality_issues} quality issues found.`); loadAll(); }
      else { setPatientAnalysis("Upload succeeded."); setPatientDataProcessed(true); }
    } catch (e) {
      setPatientAnalysis("⚠️ Backend error — check if server is running on port 8000.");
    }
    setProcessingPatient(false);
  };

  const navItems = [
    { id: "overview", label: "Overview", icon: "⬡" },
    { id: "protocol", label: "Protocol Reader", icon: "📋" },
    { id: "patients", label: "Patient Data", icon: "👤" },
    { id: "security", label: "Security Monitor", icon: "🔐" },
    { id: "quality", label: "Data Quality", icon: "🔬" },
    { id: "progress", label: "Trial Progress", icon: "📈" }
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif", background: "#f0f4f8" }}>

      {/* ── SIDEBAR ── */}
      <div style={{
        width: 230, background: "#0f172a", flexShrink: 0,
        display: "flex", flexDirection: "column", padding: "0 0 24px"
      }}>
        {/* Logo */}
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid #1e293b" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #2563eb, #7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⊕</div>
            <div>
              <div style={{ color: "#f8fafc", fontWeight: 700, fontSize: 14, lineHeight: 1.2 }}>TrialAI</div>
              <div style={{ color: "#64748b", fontSize: 10, letterSpacing: "0.06em" }}>CLINICAL MGMT</div>
            </div>
          </div>
        </div>

        {/* SDG Badge */}
        <div style={{ margin: "14px 16px", background: "#1e293b", borderRadius: 10, padding: "8px 12px", border: "1px solid #334155" }}>
          <div style={{ color: "#4ade80", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em" }}>🌍 SDG-3 ALIGNED</div>
          <div style={{ color: "#64748b", fontSize: 10, marginTop: 2 }}>Good Health & Well-Being</div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "8px 12px" }}>
          {navItems.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10,
                padding: "10px 12px", marginBottom: 2, borderRadius: 10, border: "none", cursor: "pointer",
                background: page === item.id ? "linear-gradient(90deg, #2563eb22, #7c3aed11)" : "transparent",
                borderLeft: page === item.id ? "3px solid #3b82f6" : "3px solid transparent",
                color: page === item.id ? "#e2e8f0" : "#64748b",
                fontSize: 13, fontWeight: page === item.id ? 600 : 400, textAlign: "left",
                transition: "all 0.15s"
              }}>
              <span style={{ fontSize: 15 }}>{item.icon}</span>
              {item.label}
              {item.id === "security" && securityAlertCount > 0 && (
                <span style={{ marginLeft: "auto", background: "#ef4444", color: "#fff", borderRadius: 99, fontSize: 10, padding: "2px 6px", fontWeight: 700 }}>{securityAlertCount}</span>
              )}
              {item.id === "quality" && alertCount > 0 && (
                <span style={{ marginLeft: "auto", background: "#f59e0b", color: "#fff", borderRadius: 99, fontSize: 10, padding: "2px 6px", fontWeight: 700 }}>{alertCount}</span>
              )}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div style={{ padding: "0 16px" }}>
          <div style={{ background: "#1e293b", borderRadius: 10, padding: "10px 14px", border: "1px solid #334155" }}>
            <div style={{ color: "#4ade80", fontSize: 11, fontWeight: 600 }}>● System Online</div>
            <div style={{ color: "#475569", fontSize: 10, marginTop: 2 }}>Protocol: BNT-2024-CS-003</div>
          </div>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <div style={{ flex: 1, overflow: "auto" }}>

        {/* Top bar */}
        <div style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", padding: "14px 28px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 10 }}>
          <div>
            <h1 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: 0 }}>
              {navItems.find(n => n.id === page)?.label}
            </h1>
            <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>CARDIO-SHIELD Phase III · {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {(alertCount + securityAlertCount) > 0 && (
              <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "6px 14px", fontSize: 12, color: "#dc2626", fontWeight: 600 }}>
                ⚠ {alertCount + securityAlertCount} Alerts
              </div>
            )}
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #7c3aed)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 700 }}>PI</div>
          </div>
        </div>

        {/* Page content */}
        <div style={{ padding: 28 }}>

          {/* ─── OVERVIEW PAGE ─── */}
          {page === "overview" && (
            <div>
              {/* Metrics */}
              <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
                <MetricCard label="Total Participants" value="486" sub="Target enrollment" color="#2563eb" icon="👥" />
                <MetricCard label="Enrolled" value="312" sub="64.2% of target" color="#22c55e" icon="✓" />
                <MetricCard label="Active Trials" value="3" sub="1 Phase III, 2 Phase II" color="#7c3aed" icon="⊕" />
                <MetricCard label="Open Alerts" value={alertCount + securityAlertCount} sub="Requires action" color="#ef4444" icon="⚠" />
              </div>

              {/* Protocol summary card */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Active Protocol</h2>
                  <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                    <Badge text="Active" type="Active" />
                    <Badge text={protocol.phase} type="Medium" />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "#1e293b", marginBottom: 4 }}>{protocol.trial_name || protocol.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginBottom: 14 }}>{protocol.indication}</div>
                  {[
                    ["Protocol ID", protocol.protocol_id],
                    ["Sponsor", protocol.sponsor],
                    ["Sample Size", protocol.sample_size + " participants"],
                    ["Primary Endpoint", protocol.primary_endpoint]
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #f8fafc", fontSize: 12 }}>
                      <span style={{ color: "#94a3b8" }}>{k}</span>
                      <span style={{ color: "#334155", fontWeight: 500, textAlign: "right", maxWidth: 200 }}>{v}</span>
                    </div>
                  ))}
                </div>

                {/* Enrollment chart visual */}
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, boxShadow: "0 1px 4px rgba(0,0,0,0.05)" }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Enrollment Progress</h2>
                  <ProgressBar value={312} max={486} color="#2563eb" label="Total Enrollment" />
                  <ProgressBar value={280} max={312} color="#22c55e" label="Active Participants" />
                  <ProgressBar value={24} max={312} color="#f59e0b" label="Screen Failures" />
                  <ProgressBar value={8} max={312} color="#ef4444" label="Dropouts" />
                  <div style={{ marginTop: 16, background: "#f8fafc", borderRadius: 10, padding: "12px 14px" }}>
                    <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>Visit Completion by Phase</div>
                    {[
                      { visit: "Screening", pct: 100, col: "#22c55e" },
                      { visit: "Baseline (V0)", pct: 96, col: "#22c55e" },
                      { visit: "Visit 1 (Wk 4)", pct: 88, col: "#2563eb" },
                      { visit: "Visit 2 (Wk 12)", pct: 71, col: "#7c3aed" },
                      { visit: "Visit 3 (Wk 24)", pct: 42, col: "#f59e0b" }
                    ].map(v => (
                      <div key={v.visit} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 5 }}>
                        <div style={{ fontSize: 11, color: "#64748b", width: 110 }}>{v.visit}</div>
                        <div style={{ flex: 1, height: 6, background: "#e2e8f0", borderRadius: 99 }}>
                          <div style={{ height: 6, width: v.pct + "%", background: v.col, borderRadius: 99 }}></div>
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#334155", width: 30 }}>{v.pct}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent alerts */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, boxShadow: "0 1px 4px rgba(0,0,0,0.05)", marginBottom: 24 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Recent Alerts</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {securityLogs.filter(l => l.risk !== "Low").slice(0, 3).map(log => (
                    <div key={log.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "#fef2f2", borderRadius: 10, border: "1px solid #fecaca" }}>
                      <span style={{ fontSize: 16 }}>🔐</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#991b1b" }}>{log.action}</div>
                        <div style={{ fontSize: 11, color: "#b91c1c" }}>{log.user} · {log.time} · {log.ip}</div>
                      </div>
                      <Badge text={log.risk} />
                    </div>
                  ))}
                  {inconsistencies.filter(i => i.severity === "Critical").map(inc => (
                    <div key={inc.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "#fffbeb", borderRadius: 10, border: "1px solid #fde68a" }}>
                      <span style={{ fontSize: 16 }}>🔬</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#92400e" }}>{inc.patient}: {inc.field} anomaly</div>
                        <div style={{ fontSize: 11, color: "#b45309" }}>{inc.visit1} → {inc.visit2}</div>
                      </div>
                      <Badge text={inc.severity} />
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Overview Assistant */}
              <AIChat
                context={{ protocol: protocol, patients: patients, alerts: inconsistencies }}
                systemPrompt="You are an AI assistant for the CARDIO-SHIELD Phase III clinical trial. Answer questions about trial status, patient data, alerts, and protocol. Be concise and clinically accurate."
                placeholder="Ask me about trial status, patient data quality, or protocol compliance..."
              />
            </div>
          )}

          {/* ─── PROTOCOL READER PAGE ─── */}
          {page === "protocol" && (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
                <UploadZone label="Upload Clinical Trial Protocol (PDF)" icon="📄" accept=".pdf" onUpload={processProtocol} />
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 20 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#334155", marginBottom: 10 }}>AI Extraction Pipeline</div>
                  {[
                    { step: "PDF Parsing", status: protocolProcessed ? "done" : "wait", detail: "pdfplumber / PyMuPDF" },
                    { step: "NLP Extraction", status: protocolProcessed ? "done" : "wait", detail: "LLM-based structured extraction" },
                    { step: "Schema Validation", status: protocolProcessed ? "done" : "wait", detail: "JSON schema compliance" },
                    { step: "Protocol Ready", status: protocolProcessed ? "done" : "wait", detail: "Dashboard integration" }
                  ].map((s, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <div style={{ width: 22, height: 22, borderRadius: "50%", background: s.status === "done" ? "#22c55e" : processingProtocol ? "#f59e0b" : "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#fff", flexShrink: 0 }}>
                        {s.status === "done" ? "✓" : i + 1}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>{s.step}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>{s.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Analysis */}
              {protocolAnalysis && (
                <div style={{ background: "linear-gradient(135deg, #eff6ff, #f0fdf4)", border: "1px solid #bfdbfe", borderRadius: 14, padding: 18, marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8", marginBottom: 6, letterSpacing: "0.04em" }}>🤖 AI PROTOCOL ANALYSIS</div>
                  <div style={{ fontSize: 13, color: "#1e3a5f", lineHeight: 1.7 }}>{protocolAnalysis}</div>
                </div>
              )}

              {/* Protocol Data */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
                {/* Structured Output */}
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Extracted Protocol JSON</h2>
                  <pre style={{ background: "#0f172a", color: "#4ade80", borderRadius: 10, padding: 16, fontSize: 11, overflow: "auto", maxHeight: 280, lineHeight: 1.6 }}>
{JSON.stringify({
  trial_name: protocol.trial_name || protocol.name,
  phase: protocol.phase,
  protocol_id: protocol.protocol_id,
  sample_size: protocol.sample_size,
  inclusion_criteria: protocol.inclusion_criteria.slice(0, 3).concat(["..."]),
  exclusion_criteria: protocol.exclusion_criteria.slice(0, 3).concat(["..."]),
  required_tests: protocol.required_tests,
  primary_endpoint: protocol.primary_endpoint
}, null, 2)}
                  </pre>
                </div>

                {/* Criteria */}
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 14px" }}>Inclusion / Exclusion Criteria</h2>
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#16a34a", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ background: "#dcfce7", border: "1px solid #86efac", borderRadius: 6, padding: "2px 8px" }}>✓ INCLUSION</span>
                    </div>
                    {protocol.inclusion_criteria.map((c, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, marginBottom: 5, fontSize: 12, color: "#374151" }}>
                        <span style={{ color: "#22c55e", flexShrink: 0 }}>▸</span>{c}
                      </div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#dc2626", marginBottom: 8 }}>
                      <span style={{ background: "#fee2e2", border: "1px solid #fca5a5", borderRadius: 6, padding: "2px 8px" }}>✕ EXCLUSION</span>
                    </div>
                    {protocol.exclusion_criteria.map((c, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, marginBottom: 5, fontSize: 12, color: "#374151" }}>
                        <span style={{ color: "#ef4444", flexShrink: 0 }}>▸</span>{c}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visit Schedule */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Visit Schedule</h2>
                <div style={{ display: "flex", gap: 0, overflowX: "auto", paddingBottom: 8 }}>
                  {protocol.visit_schedule.map((v, i) => (
                    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, minWidth: 110 }}>
                      <div style={{ width: 36, height: 36, borderRadius: "50%", background: i === 0 ? "#1e40af" : i === protocol.visit_schedule.length - 1 ? "#7c3aed" : "#3b82f6", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 12, fontWeight: 700, zIndex: 1 }}>
                        {i === 0 ? "S" : `V${i}`}
                      </div>
                      {i < protocol.visit_schedule.length - 1 && (
                        <div style={{ position: "absolute", width: "calc(100% - 36px)", height: 2, background: "#e2e8f0", marginTop: 17, marginLeft: 36 }}></div>
                      )}
                      <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: "#334155", textAlign: "center" }}>{v.visit}</div>
                      <div style={{ fontSize: 10, color: "#94a3b8", textAlign: "center" }}>Wk {v.week}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                  {protocol.visit_schedule.slice(0, 6).map((v, i) => (
                    <div key={i} style={{ background: "#f8fafc", borderRadius: 10, padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "#334155", marginBottom: 4 }}>{v.visit}</div>
                      {v.procedures.map((p, j) => (
                        <div key={j} style={{ fontSize: 11, color: "#64748b" }}>• {p}</div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <AIChat
                context={protocol}
                systemPrompt="You are a clinical trial protocol expert. Answer specific questions about this protocol's eligibility criteria, visit schedule, procedures, endpoints, and compliance. Be precise and reference specific protocol details."
                placeholder="Ask about eligibility criteria, visit schedule, endpoints, or required tests..."
              />
            </div>
          )}

          {/* ─── PATIENT DATA PAGE ─── */}
          {page === "patients" && (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 24 }}>
                <UploadZone label="Upload Lab Reports / Medical PDFs" icon="🧪" accept=".pdf,.png,.jpg" onUpload={processPatient} />
                <UploadZone label="Upload Doctor Notes (OCR)" icon="📝" accept=".pdf,.jpg,.png" onUpload={() => {}} />
                <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e2e8f0", padding: 18 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#334155", marginBottom: 12 }}>PHI Detection Status</div>
                  {[
                    { type: "Patient Names", count: 5, status: "Redacted" },
                    { type: "Phone Numbers", count: 3, status: "Redacted" },
                    { type: "Addresses", count: 4, status: "Redacted" },
                    { type: "ID Numbers", count: 2, status: "Redacted" },
                    { type: "Email Addresses", count: 2, status: "Redacted" }
                  ].map((phi, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
                      <div style={{ fontSize: 12, color: "#475569" }}>{phi.type}</div>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span style={{ fontSize: 11, color: "#94a3b8" }}>×{phi.count}</span>
                        <Badge text={phi.status} type="Active" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {patientAnalysis && (
                <div style={{ background: "linear-gradient(135deg, #eff6ff, #f0fdf4)", border: "1px solid #bfdbfe", borderRadius: 14, padding: 18, marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8", marginBottom: 6 }}>🤖 AI DATA QUALITY ANALYSIS</div>
                  <div style={{ fontSize: 13, color: "#1e3a5f", lineHeight: 1.7 }}>{patientAnalysis}</div>
                </div>
              )}

              {/* Patient Table */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Patient Records — PHI Redacted</h2>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc" }}>
                        {["Patient ID", "Age/Sex", "Visit", "SBP/DBP", "Hgb", "eGFR", "K+", "Risk", "PHI Redacted", "Flags"].map(h => (
                          <th key={h} style={{ padding: "10px 12px", textAlign: "left", color: "#64748b", fontWeight: 600, borderBottom: "2px solid #e2e8f0", whiteSpace: "nowrap" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {patients.map((p, i) => (
                        <tr key={p.id}
                          onClick={() => setSelectedPatient(selectedPatient?.id === p.id ? null : p)}
                          style={{ cursor: "pointer", background: selectedPatient?.id === p.id ? "#eff6ff" : i % 2 === 0 ? "#fff" : "#f8fafc", transition: "background 0.1s" }}>
                          <td style={{ padding: "10px 12px", fontWeight: 700, color: "#2563eb" }}>{p.id}</td>
                          <td style={{ padding: "10px 12px", color: "#334155" }}>{p.age}y / {p.gender}</td>
                          <td style={{ padding: "10px 12px", color: "#475569" }}>{p.visit}</td>
                          <td style={{ padding: "10px 12px", color: p.vitals.sbp > 150 ? "#dc2626" : "#334155", fontWeight: p.vitals.sbp > 150 ? 700 : 400 }}>{p.vitals.sbp}/{p.vitals.dbp}</td>
                          <td style={{ padding: "10px 12px", color: p.labs.hgb < 12 ? "#d97706" : "#334155" }}>{p.labs.hgb}</td>
                          <td style={{ padding: "10px 12px", color: p.labs.egfr < 60 ? "#dc2626" : "#334155" }}>{p.labs.egfr}</td>
                          <td style={{ padding: "10px 12px", color: p.labs.potassium > 5.0 ? "#dc2626" : "#334155", fontWeight: p.labs.potassium > 5.0 ? 700 : 400 }}>{p.labs.potassium}</td>
                          <td style={{ padding: "10px 12px" }}><Badge text={p.risk} /></td>
                          <td style={{ padding: "10px 12px" }}>
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                              {p.redacted.map(r => <span key={r} style={{ background: "#fef3c7", color: "#92400e", fontSize: 10, padding: "1px 6px", borderRadius: 8 }}>{r}</span>)}
                            </div>
                          </td>
                          <td style={{ padding: "10px 12px", color: "#dc2626", fontSize: 11 }}>
                            {p.flags.length > 0 ? `⚠ ${p.flags.length} flag(s)` : <span style={{ color: "#22c55e" }}>✓ Clean</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Selected Patient Detail */}
              {selectedPatient && (
                <div style={{ background: "#fff", borderRadius: 16, border: "2px solid #2563eb", padding: 22, marginBottom: 20 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: 0 }}>
                      Patient Detail — {selectedPatient.id}
                    </h2>
                    <button onClick={() => setSelectedPatient(null)} style={{ background: "#f1f5f9", border: "none", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontSize: 12 }}>Close</button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
                    <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 8 }}>VITALS</div>
                      {[["SBP", selectedPatient.vitals.sbp, "mmHg", selectedPatient.vitals.sbp > 150],
                        ["DBP", selectedPatient.vitals.dbp, "mmHg", selectedPatient.vitals.dbp > 95],
                        ["HR", selectedPatient.vitals.hr, "bpm", false],
                        ["Weight", selectedPatient.vitals.weight, "kg", false]].map(([k, v, u, warn]) => (
                        <div key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <span style={{ fontSize: 12, color: "#64748b" }}>{k}</span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: warn ? "#dc2626" : "#334155" }}>{v} <span style={{ fontWeight: 400, color: "#94a3b8" }}>{u}</span></span>
                        </div>
                      ))}
                    </div>
                    <div style={{ background: "#f8fafc", borderRadius: 12, padding: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 8 }}>LAB RESULTS</div>
                      {[["Hgb", selectedPatient.labs.hgb, "g/dL", selectedPatient.labs.hgb < 12],
                        ["WBC", selectedPatient.labs.wbc, "×10³", false],
                        ["Creatinine", selectedPatient.labs.creatinine, "mg/dL", selectedPatient.labs.creatinine > 1.3],
                        ["eGFR", selectedPatient.labs.egfr, "mL/min", selectedPatient.labs.egfr < 60],
                        ["K+", selectedPatient.labs.potassium, "mEq/L", selectedPatient.labs.potassium > 5.0]].map(([k, v, u, warn]) => (
                        <div key={k} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <span style={{ fontSize: 12, color: "#64748b" }}>{k}</span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: warn ? "#dc2626" : "#334155" }}>{v} <span style={{ fontWeight: 400, color: "#94a3b8" }}>{u}</span></span>
                        </div>
                      ))}
                    </div>
                    <div style={{ background: "#fef3c7", borderRadius: 12, padding: 16, border: "1px solid #fde68a" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e", marginBottom: 8 }}>🔒 PHI REDACTED</div>
                      {selectedPatient.redacted.map(r => (
                        <div key={r} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
                          <span style={{ fontSize: 12 }}>▓▓▓▓▓▓▓</span>
                          <span style={{ fontSize: 11, color: "#b45309" }}>[{r}]</span>
                        </div>
                      ))}
                      <div style={{ marginTop: 8, fontSize: 11, color: "#92400e" }}>Detected by NER/Regex pipeline</div>
                    </div>
                  </div>
                  {selectedPatient.flags.length > 0 && (
                    <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: 14 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#dc2626", marginBottom: 6 }}>⚠ Clinical Flags</div>
                      {selectedPatient.flags.map((f, i) => <div key={i} style={{ fontSize: 12, color: "#991b1b", marginBottom: 4 }}>• {f}</div>)}
                    </div>
                  )}
                </div>
              )}

              <AIChat
                context={{ patients: patients }}
                systemPrompt="You are a clinical trial data management AI. Analyze patient records, flag anomalies, assess protocol compliance, and answer questions about individual patient data, PHI status, and data quality. Be clinical and precise."
                placeholder="Ask about patient data quality, specific records, or PHI redaction status..."
              />
            </div>
          )}

          {/* ─── SECURITY MONITOR PAGE ─── */}
          {page === "security" && (
            <div>
              <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
                <MetricCard label="Total Events" value={securityLogs.length} sub="Last 24 hours" color="#64748b" icon="📋" />
                <MetricCard label="High Risk" value={securityLogs.filter(l => l.risk === "High").length} sub="Requires investigation" color="#f59e0b" icon="⚠" />
                <MetricCard label="Critical" value={securityLogs.filter(l => l.risk === "Critical").length} sub="Immediate action" color="#ef4444" icon="🚨" />
                <MetricCard label="Anomaly Score" value="87" sub="Isolation Forest result" color="#7c3aed" icon="🤖" />
              </div>

              {/* Critical Alert Banner */}
              {securityLogs.filter(l => l.risk === "Critical").map(log => (
                <div key={log.id} style={{ background: "#7f1d1d", borderRadius: 14, padding: "16px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ fontSize: 24 }}>🚨</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#fca5a5", fontWeight: 700, fontSize: 14 }}>CRITICAL SECURITY ALERT</div>
                    <div style={{ color: "#fecaca", fontSize: 13 }}>{log.action} · User: {log.user} · IP: {log.ip} · {log.time}</div>
                  </div>
                  <div style={{ background: "#dc2626", color: "#fff", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 700 }}>Investigate</div>
                </div>
              ))}

              {/* Risk Analysis */}
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20, marginBottom: 20 }}>
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Access Log Monitor</h2>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          {["User", "Role", "Action", "Records", "Time", "IP", "Risk"].map(h => (
                            <th key={h} style={{ padding: "8px 12px", textAlign: "left", color: "#64748b", fontWeight: 600, borderBottom: "2px solid #e2e8f0" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {securityLogs.map((log, i) => (
                          <tr key={log.id} style={{ background: log.risk === "Critical" ? "#fef2f2" : log.risk === "High" ? "#fffbeb" : i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                            <td style={{ padding: "9px 12px", fontWeight: 600, color: "#334155" }}>{log.user}</td>
                            <td style={{ padding: "9px 12px", color: "#64748b" }}>{log.role}</td>
                            <td style={{ padding: "9px 12px", color: "#475569" }}>{log.action}</td>
                            <td style={{ padding: "9px 12px", textAlign: "center", color: log.records > 50 ? "#dc2626" : "#334155", fontWeight: log.records > 50 ? 700 : 400 }}>{log.records}</td>
                            <td style={{ padding: "9px 12px", color: "#94a3b8" }}>{log.time}</td>
                            <td style={{ padding: "9px 12px", color: "#94a3b8", fontFamily: "monospace" }}>{log.ip}</td>
                            <td style={{ padding: "9px 12px" }}><Badge text={log.risk} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Anomaly Detection */}
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Anomaly Detection</h2>
                  <div style={{ fontSize: 12, color: "#64748b", marginBottom: 14 }}>Isolation Forest · Real-time scoring</div>
                  {[
                    { user: "Researcher_3", score: 92, reason: "200 records bulk access", risk: "High" },
                    { user: "Unknown_Session", score: 98, reason: "5 failed auth attempts", risk: "Critical" },
                    { user: "Monitor_01", score: 45, reason: "Routine audit access", risk: "Medium" },
                    { user: "Dr_Patel_PI", score: 12, reason: "Normal access pattern", risk: "Low" },
                    { user: "Nurse_Williams", score: 8, reason: "Single record update", risk: "Low" }
                  ].map((a, i) => (
                    <div key={i} style={{ marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: "#334155" }}>{a.user}</span>
                        <Badge text={a.risk} />
                      </div>
                      <div style={{ height: 8, background: "#f1f5f9", borderRadius: 99, marginBottom: 3 }}>
                        <div style={{ height: 8, width: a.score + "%", background: a.score > 80 ? "#ef4444" : a.score > 50 ? "#f59e0b" : "#22c55e", borderRadius: 99 }}></div>
                      </div>
                      <div style={{ fontSize: 10, color: "#94a3b8" }}>Score: {a.score}/100 · {a.reason}</div>
                    </div>
                  ))}

                  <div style={{ background: "#f0fdf4", borderRadius: 10, padding: "10px 14px", marginTop: 16, border: "1px solid #bbf7d0" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#16a34a", marginBottom: 4 }}>MODEL INFO</div>
                    <div style={{ fontSize: 11, color: "#15803d" }}>Algorithm: Isolation Forest</div>
                    <div style={{ fontSize: 11, color: "#15803d" }}>Features: access_count, time_delta, ip_change, role_deviation</div>
                    <div style={{ fontSize: 11, color: "#15803d" }}>Contamination: 0.1</div>
                  </div>
                </div>
              </div>

              <AIChat
                context={{ logs: securityLogs }}
                systemPrompt="You are a clinical trial security AI analyst. Analyze access logs, detect suspicious patterns, and provide recommendations for addressing security concerns. Be specific about risks and remediation steps."
                placeholder="Ask about specific security events, risk assessment, or remediation recommendations..."
              />
            </div>
          )}

          {/* ─── DATA QUALITY PAGE ─── */}
          {page === "quality" && (
            <div>
              <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
                <MetricCard label="Total Checks" value="142" sub="Across 5 patients" color="#2563eb" icon="🔬" />
                <MetricCard label="Open Issues" value={inconsistencies.filter(i => i.status === "Open").length} sub="Require resolution" color="#ef4444" icon="⚠" />
                <MetricCard label="Warnings" value={inconsistencies.filter(i => i.severity === "Warning").length} sub="Under review" color="#f59e0b" icon="⚡" />
                <MetricCard label="Data Completeness" value="94%" sub="Protocol compliance" color="#22c55e" icon="✓" />
              </div>

              {/* Inconsistency Cards */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Data Inconsistencies Detected</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {inconsistencies.map(inc => (
                    <div key={inc.id} style={{
                      border: `1px solid ${inc.severity === "Critical" ? "#fca5a5" : inc.severity === "Warning" ? "#fde68a" : "#bae6fd"}`,
                      borderLeft: `4px solid ${inc.severity === "Critical" ? "#ef4444" : inc.severity === "Warning" ? "#f59e0b" : "#0ea5e9"}`,
                      borderRadius: 12, padding: "14px 18px",
                      background: inc.severity === "Critical" ? "#fef2f2" : inc.severity === "Warning" ? "#fffbeb" : "#f0f9ff"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <Badge text={inc.severity} />
                          <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{inc.patient} — {inc.field}</span>
                        </div>
                        <Badge text={inc.status} />
                      </div>
                      <div style={{ fontSize: 12, color: "#475569", marginBottom: 6 }}>
                        <strong>Type:</strong> {inc.type}
                      </div>
                      {inc.visit1 && (
                        <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 12 }}>
                          <span style={{ background: "#e0f2fe", color: "#0369a1", padding: "4px 10px", borderRadius: 8 }}>{inc.visit1}</span>
                          <span style={{ color: "#94a3b8", fontWeight: 700 }}>→</span>
                          <span style={{ background: "#fee2e2", color: "#dc2626", padding: "4px 10px", borderRadius: 8, fontWeight: 700 }}>{inc.visit2}</span>
                          {inc.severity === "Critical" && <span style={{ color: "#dc2626", fontSize: 11, fontWeight: 700 }}>⚠ ABNORMAL DATA DETECTED</span>}
                        </div>
                      )}
                      {inc.value && (
                        <div style={{ fontSize: 12, color: "#475569" }}>
                          Value: <strong>{inc.value}</strong> · Expected: <em>{inc.normal}</em>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Data Quality Heatmap */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Data Completeness Heatmap</h2>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "3px", fontSize: 11 }}>
                    <thead>
                      <tr>
                        <th style={{ padding: "6px 10px", textAlign: "left", color: "#64748b" }}>Patient</th>
                        {["Vitals", "CBC", "BMP", "LFTs", "ECG", "Urinalysis", "Protocol", "AE Form"].map(h => (
                          <th key={h} style={{ padding: "6px 8px", color: "#64748b", textAlign: "center", fontWeight: 500 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {patients.map(p => {
                        const vals = [100, 100, 100, p.id === "PT-1005" ? 0 : 100, p.id === "PT-1004" ? 0 : 100, 100, p.id === "PT-1001" ? 0 : 100, 100];
                        return (
                          <tr key={p.id}>
                            <td style={{ padding: "6px 10px", fontWeight: 600, color: "#334155" }}>{p.id}</td>
                            {vals.map((v, i) => (
                              <td key={i} style={{ padding: 4, textAlign: "center" }}>
                                <div style={{
                                  width: 40, height: 26, borderRadius: 6, margin: "0 auto",
                                  background: v === 0 ? "#fee2e2" : "#dcfce7",
                                  display: "flex", alignItems: "center", justifyContent: "center",
                                  fontSize: 12, fontWeight: 700,
                                  color: v === 0 ? "#dc2626" : "#16a34a"
                                }}>
                                  {v === 0 ? "✕" : "✓"}
                                </div>
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Validation Rules */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Validation Rules Active</h2>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                  {[
                    { rule: "Weight range check", range: "30–200 kg", passes: 4, fails: 1 },
                    { rule: "BP physiological bounds", range: "60–250 mmHg", passes: 5, fails: 0 },
                    { rule: "Potassium safety", range: "3.0–6.0 mEq/L", passes: 4, fails: 1 },
                    { rule: "eGFR eligibility", range: "≥ 45 mL/min", passes: 5, fails: 0 },
                    { rule: "Visit sequence check", range: "Chronological order", passes: 4, fails: 1 },
                    { rule: "Required fields complete", range: "All mandatory fields", passes: 3, fails: 2 }
                  ].map((r, i) => (
                    <div key={i} style={{ background: "#f8fafc", borderRadius: 12, padding: "12px 14px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "#334155", marginBottom: 4 }}>{r.rule}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 8 }}>Range: {r.range}</div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <span style={{ background: "#dcfce7", color: "#16a34a", fontSize: 11, padding: "2px 8px", borderRadius: 8, fontWeight: 600 }}>✓ {r.passes}</span>
                        {r.fails > 0 && <span style={{ background: "#fee2e2", color: "#dc2626", fontSize: 11, padding: "2px 8px", borderRadius: 8, fontWeight: 600 }}>✕ {r.fails}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <AIChat
                context={{ inconsistencies: inconsistencies, patients: patients }}
                systemPrompt="You are a clinical trial data quality AI. Analyze data inconsistencies, explain why they are problematic, suggest corrective actions, and assess impact on trial integrity. Be specific and actionable."
                placeholder="Ask about specific data issues, validation failures, or data quality remediation..."
              />
            </div>
          )}

          {/* ─── TRIAL PROGRESS PAGE ─── */}
          {page === "progress" && (
            <div>
              <div style={{ display: "flex", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
                <MetricCard label="Enrolled" value="312" sub="of 486 target" color="#2563eb" icon="✓" />
                <MetricCard label="Screen Failures" value="24" sub="7.7% failure rate" color="#f59e0b" icon="⊘" />
                <MetricCard label="Dropouts" value="8" sub="2.6% dropout rate" color="#ef4444" icon="↩" />
                <MetricCard label="Completions" value="132" sub="42.3% of enrolled" color="#22c55e" icon="★" />
              </div>

              {/* Enrollment timeline */}
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20, marginBottom: 20 }}>
                <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                  <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Enrollment by Site</h2>
                  {[
                    { site: "AIIMS Delhi", enrolled: 88, target: 120, color: "#2563eb" },
                    { site: "Tata Memorial Mumbai", enrolled: 72, target: 100, color: "#7c3aed" },
                    { site: "PGIMER Chandigarh", enrolled: 65, target: 90, color: "#0ea5e9" },
                    { site: "NIMHANS Bangalore", enrolled: 54, target: 80, color: "#22c55e" },
                    { site: "KEM Hospital Mumbai", enrolled: 33, target: 96, color: "#f59e0b" }
                  ].map(s => (
                    <div key={s.site} style={{ marginBottom: 16 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 13, fontWeight: 500, color: "#334155" }}>{s.site}</span>
                        <span style={{ fontSize: 12, color: "#64748b" }}>{s.enrolled} / {s.target}</span>
                      </div>
                      <div style={{ height: 10, background: "#f1f5f9", borderRadius: 99 }}>
                        <div style={{ height: 10, width: `${s.enrolled / s.target * 100}%`, background: s.color, borderRadius: 99 }}></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Participant flow */}
                  <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 14px" }}>Participant Flow</h2>
                    {[
                      { stage: "Screened", n: 336, color: "#3b82f6" },
                      { stage: "Randomized", n: 312, color: "#2563eb" },
                      { stage: "On Treatment", n: 280, color: "#1d4ed8" },
                      { stage: "Completed", n: 132, color: "#22c55e" },
                      { stage: "Withdrawn", n: 8, color: "#ef4444" }
                    ].map((s, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: s.color, flexShrink: 0 }}></div>
                        <span style={{ fontSize: 12, color: "#64748b", flex: 1 }}>{s.stage}</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{s.n}</span>
                      </div>
                    ))}
                  </div>

                  {/* Timeline status */}
                  <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22 }}>
                    <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 14px" }}>Trial Timeline</h2>
                    {[
                      { milestone: "Protocol Approved", date: "Mar 2024", done: true },
                      { milestone: "Site Initiation", date: "Apr 2024", done: true },
                      { milestone: "First Patient In", date: "May 2024", done: true },
                      { milestone: "50% Enrollment", date: "Sep 2024", done: true },
                      { milestone: "Full Enrollment", date: "Dec 2024", done: false },
                      { milestone: "Last Patient Out", date: "Dec 2025", done: false },
                      { milestone: "DB Lock", date: "Jan 2026", done: false }
                    ].map((m, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
                        <div style={{ width: 20, height: 20, borderRadius: "50%", background: m.done ? "#22c55e" : "#e2e8f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: m.done ? "#fff" : "#94a3b8", flexShrink: 0 }}>
                          {m.done ? "✓" : "○"}
                        </div>
                        <div style={{ flex: 1, fontSize: 12, color: m.done ? "#334155" : "#94a3b8" }}>{m.milestone}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>{m.date}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visit completion */}
              <div style={{ background: "#fff", borderRadius: 16, border: "1px solid #e2e8f0", padding: 22, marginBottom: 20 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, color: "#0f172a", margin: "0 0 16px" }}>Visit Completion Summary</h2>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc" }}>
                        {["Visit", "Week", "Expected", "Completed", "Missed", "Window Violations", "Completion Rate"].map(h => (
                          <th key={h} style={{ padding: "10px 12px", textAlign: "left", color: "#64748b", fontWeight: 600, borderBottom: "2px solid #e2e8f0" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { visit: "Screening", week: -2, expected: 336, completed: 336, missed: 0, violations: 2, rate: 100 },
                        { visit: "Baseline (V0)", week: 0, expected: 312, completed: 300, missed: 12, violations: 5, rate: 96 },
                        { visit: "Visit 1", week: 4, expected: 300, completed: 264, missed: 36, violations: 8, rate: 88 },
                        { visit: "Visit 2", week: 12, expected: 280, completed: 198, missed: 82, violations: 12, rate: 71 },
                        { visit: "Visit 3", week: 24, expected: 240, completed: 101, missed: 139, violations: 6, rate: 42 }
                      ].map((v, i) => (
                        <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                          <td style={{ padding: "9px 12px", fontWeight: 600, color: "#334155" }}>{v.visit}</td>
                          <td style={{ padding: "9px 12px", color: "#64748b" }}>Wk {v.week}</td>
                          <td style={{ padding: "9px 12px", color: "#334155" }}>{v.expected}</td>
                          <td style={{ padding: "9px 12px", color: "#22c55e", fontWeight: 600 }}>{v.completed}</td>
                          <td style={{ padding: "9px 12px", color: v.missed > 50 ? "#dc2626" : "#f59e0b" }}>{v.missed}</td>
                          <td style={{ padding: "9px 12px", color: v.violations > 8 ? "#dc2626" : "#64748b" }}>{v.violations}</td>
                          <td style={{ padding: "9px 12px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <div style={{ width: 60, height: 8, background: "#f1f5f9", borderRadius: 99 }}>
                                <div style={{ height: 8, width: v.rate + "%", background: v.rate > 80 ? "#22c55e" : v.rate > 60 ? "#f59e0b" : "#ef4444", borderRadius: 99 }}></div>
                              </div>
                              <span style={{ fontWeight: 600, color: v.rate > 80 ? "#16a34a" : v.rate > 60 ? "#92400e" : "#991b1b" }}>{v.rate}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <AIChat
                context={{ protocol: protocol, patients: patients }}
                systemPrompt="You are a clinical trial operations AI. Provide insights on trial progress, enrollment trends, visit completion patterns, and operational recommendations to improve trial efficiency and data quality."
                placeholder="Ask about enrollment trends, site performance, or trial completion forecasts..."
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
