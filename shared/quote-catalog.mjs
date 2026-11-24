export const CHECKLIST_STATUSES = ["Y", "P", "N", "U"];

export const CHECKLIST_ITEMS = [
  { code: "A1", area: "Access", label: "Strong, unique passwords or a password manager" },
  { code: "A2", area: "Access", label: "MFA on email and key accounts" },
  { code: "A3", area: "Access", label: "Former staff access is removed" },
  { code: "A4", area: "Access", label: "Admin rights are limited" },
  { code: "B1", area: "Devices", label: "Automatic updates are enabled" },
  { code: "B2", area: "Devices", label: "Antivirus is installed on all devices" },
  { code: "B3", area: "Devices", label: "Device disks are encrypted" },
  { code: "B4", area: "Devices", label: "A device inventory is maintained" },
  { code: "C1", area: "Backups", label: "Regular backups are performed" },
  { code: "C2", area: "Backups", label: "Backups include an offline or offsite copy" },
  { code: "C3", area: "Backups", label: "Backup restores have been tested" },
  { code: "D1", area: "Email", label: "Staff receive phishing awareness training" },
  { code: "D2", area: "Email", label: "Email filtering is configured" },
  { code: "D3", area: "Email", label: "SPF, DKIM, and DMARC are configured" },
  { code: "E1", area: "Network", label: "Wi-Fi is configured securely" },
  { code: "E2", area: "Network", label: "Guest Wi-Fi is separate" },
  { code: "E3", area: "Network", label: "Router passwords have been changed" },
  { code: "F1", area: "Incident readiness", label: "An incident response plan exists" },
  { code: "F2", area: "Incident readiness", label: "Staff know who to report incidents to" },
  { code: "F3", area: "Incident readiness", label: "Key incident contacts are listed" },
  { code: "G1", area: "Policy", label: "A security policy exists" },
  { code: "G2", area: "Policy", label: "Applicable laws and standards are understood" },
];

export const RATE_CARD = [
  { code: "SA-01", service: "Security assessment", unit: "project", price: 1500, checklistCodes: [] },
  { code: "SA-02", service: "Extra devices reviewed", unit: "device", price: 40, checklistCodes: ["B1", "B2", "B3", "B4"] },
  { code: "SA-03", service: "Network/Wi-Fi review", unit: "site", price: 450, checklistCodes: ["E1", "E2", "E3"] },
  { code: "SA-04", service: "Email security setup", unit: "domain", price: 350, checklistCodes: ["D2", "D3"] },
  { code: "SA-05", service: "MFA + password manager rollout", unit: "user", price: 35, checklistCodes: ["A1", "A2", "A3", "A4"] },
  { code: "SA-06", service: "Backup review + restore test", unit: "project", price: 500, checklistCodes: ["C1", "C2", "C3"] },
  { code: "TA-01", service: "Awareness training", unit: "session", price: 600, checklistCodes: ["D1"] },
  { code: "TA-02", service: "Phishing simulation", unit: "campaign", price: 400, checklistCodes: ["D1", "D2"] },
  { code: "IR-01", service: "Incident response plan", unit: "project", price: 900, checklistCodes: ["F1", "F2", "F3"] },
  { code: "IR-02", service: "Tabletop exercise", unit: "session", price: 750, checklistCodes: ["F1", "F2", "F3"] },
  { code: "PL-01", service: "Security policy pack", unit: "project", price: 650, checklistCodes: ["G1", "G2"] },
  { code: "CN-01", service: "Consultant hours", unit: "hour", price: 120, checklistCodes: [] },
];

export const CRITICAL_CHECKLIST_CODES = new Set(["A2", "C1", "C2", "F1"]);

export function getChecklistPriority(code, status) {
  if (status === "N") return CRITICAL_CHECKLIST_CODES.has(code) ? "Critical" : "High";
  if (status === "P") return "Medium";
  if (status === "U") return "Uncertain";
  return null;
}

export function recommendQuoteItems(checklist) {
  const phase1 = new Set();
  const phase2 = new Set();
  for (const item of CHECKLIST_ITEMS) {
    const status = checklist[item.code];
    if (status === "U") {
      phase1.add("SA-01");
    } else if (status === "N" || status === "P") {
      const target = status === "N" ? phase1 : phase2;
      for (const service of RATE_CARD) {
        if (service.checklistCodes.includes(item.code)) target.add(service.code);
      }
    }
  }
  for (const code of phase1) phase2.delete(code);
  return { phase1: [...phase1], phase2: [...phase2] };
}
