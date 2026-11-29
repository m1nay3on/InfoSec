import {
  CHECKLIST_ITEMS,
  CHECKLIST_STATUSES,
  RATE_CARD,
  getChecklistPriority,
  recommendQuoteItems,
} from "../../shared/quote-catalog.mjs";

const rateCardByCode = new Map(RATE_CARD.map((item) => [item.code, item]));
const CHECKLIST_CODES = new Set(CHECKLIST_ITEMS.map(({ code }) => code));

function isNonNegativeRate(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

function normalizeLineItems(items, phase, checklist, findings, notes) {
  if (!Array.isArray(items) || items.length > RATE_CARD.length) {
    return { error: `${phase} must be a list of rate-card services.` };
  }
  const seen = new Set();
  const result = [];

  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: `${phase} entries must be objects.` };
    }
    const unsupportedField = Object.keys(item).find((field) => !["code", "quantity"].includes(field));
    if (unsupportedField) return { error: `${unsupportedField} is not a supported service field.` };
    const service = rateCardByCode.get(item.code);
    if (!service) return { error: "Every service must use a supported rate-card code." };
    if (seen.has(item.code)) return { error: `${item.code} may only appear once in ${phase}.` };
    seen.add(item.code);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000) {
      return { error: `${item.code} quantity must be an integer between 1 and 10000.` };
    }

    const relatedFindings = findings.filter(({ code }) => service.checklistCodes.includes(code));
    const uncertainFindings = service.code === "SA-01"
      ? findings.filter(({ response }) => response === "U")
      : [];
    const fixes = relatedFindings.length
      ? `Address: ${relatedFindings.map(({ code, label }) => `${code} ${label}`).join("; ")}.`
      : uncertainFindings.length
        ? `Assess uncertain controls: ${uncertainFindings.map(({ code, label }) => `${code} ${label}`).join("; ")}.`
        : service.code === "CN-01"
          ? notes || "Scoped consultant support for needs not covered by the listed services."
          : service.code === "SA-01"
            ? "Establish a baseline and prioritize security improvements."
            : `${service.service} as agreed with the client.`;

    const unitPriceCents = service.price * 100;
    result.push({
      code: service.code,
      service: service.service,
      fixes,
      quantity: item.quantity,
      unit: service.unit,
      unitPriceCents,
      lineTotalCents: item.quantity * unitPriceCents,
    });
  }

  return { value: result };
}

export function validateQuoteInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Quote details must be an object." };
  }
  const supportedFields = [
    "employees", "devices", "industry", "currency", "validUntil",
    "taxRate", "discountRate", "checklist", "lineItems", "phase2Items", "notes",
  ];
  const unsupportedField = Object.keys(input).find((field) => !supportedFields.includes(field));
  if (unsupportedField) return { error: `${unsupportedField} is not a supported quote field.` };

  if (!Number.isInteger(input.employees) || input.employees < 1 || input.employees > 100000) {
    return { error: "employees must be an integer between 1 and 100000." };
  }
  if (!Number.isInteger(input.devices) || input.devices < 1 || input.devices > 100000) {
    return { error: "devices must be an integer between 1 and 100000." };
  }
  if (typeof input.industry !== "string" || !input.industry.trim() || input.industry.trim().length > 100) {
    return { error: "industry is required and must be 100 characters or fewer." };
  }
  if (typeof input.currency !== "string" || !/^[A-Za-z]{3}$/.test(input.currency.trim())) {
    return { error: "currency must be a three-letter currency code." };
  }
  if (typeof input.validUntil !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.validUntil)) {
    return { error: "validUntil must be a date in YYYY-MM-DD format." };
  }
  const validUntil = new Date(`${input.validUntil}T23:59:59.999+08:00`);
  if (!Number.isFinite(validUntil.getTime()) || validUntil.toISOString().slice(0, 10) !== input.validUntil) {
    return { error: "validUntil must be a valid calendar date." };
  }
  if (validUntil.getTime() <= Date.now()) return { error: "validUntil must be today or a future date." };
  if (!isNonNegativeRate(input.taxRate)) return { error: "taxRate must be between 0 and 100." };
  if (!isNonNegativeRate(input.discountRate)) return { error: "discountRate must be between 0 and 100." };
  if (typeof input.notes !== "string" || input.notes.length > 4000) {
    return { error: "notes must be 4000 characters or fewer." };
  }

  const checklist = input.checklist;
  if (!checklist || typeof checklist !== "object" || Array.isArray(checklist)) {
    return { error: "checklist must include a response for every control." };
  }
  const checklistKeys = Object.keys(checklist);
  if (checklistKeys.length !== CHECKLIST_CODES.size || checklistKeys.some((code) => !CHECKLIST_CODES.has(code))) {
    return { error: "checklist must include exactly the supported control codes." };
  }
  for (const { code } of CHECKLIST_ITEMS) {
    if (!CHECKLIST_STATUSES.includes(checklist[code])) {
      return { error: `${code} must be marked Y, P, N, or U.` };
    }
  }

  const findings = CHECKLIST_ITEMS.flatMap((item) => {
    const response = checklist[item.code];
    const priority = getChecklistPriority(item.code, response);
    return response === "Y" ? [] : [{
      code: item.code,
      area: item.area,
      label: item.label,
      response,
      priority,
    }];
  });
  const lineItems = normalizeLineItems(input.lineItems, "Phase 1 items", checklist, findings, input.notes);
  if (lineItems.error) return lineItems;
  if (lineItems.value.length === 0) return { error: "Add at least one Phase 1 service before sending a quote." };
  const phase2Items = normalizeLineItems(input.phase2Items ?? [], "Phase 2 items", checklist, findings, input.notes);
  if (phase2Items.error) return phase2Items;
  const recommendations = recommendQuoteItems(checklist);
  const phase1Codes = new Set(lineItems.value.map(({ code }) => code));
  const duplicateAcrossPhases = phase2Items.value.find(({ code }) => phase1Codes.has(code));
  if (duplicateAcrossPhases) {
    return { error: `${duplicateAcrossPhases.code} can only be included in one phase.` };
  }
  const missingCriticalServices = recommendations.phase1.filter((code) => !phase1Codes.has(code));
  if (missingCriticalServices.length) {
    return { error: `Phase 1 must include recommended services: ${missingCriticalServices.join(", ")}.` };
  }
  for (const item of lineItems.value.filter(({ unit }) => unit === "user" || unit === "device")) {
    const expectedQuantity = item.unit === "user" ? input.employees : input.devices;
    if (item.quantity !== expectedQuantity) {
      return { error: `${item.code} quantity must match the ${item.unit === "user" ? "employee" : "device"} count.` };
    }
  }
  for (const item of phase2Items.value.filter(({ unit }) => unit === "user" || unit === "device")) {
    const expectedQuantity = item.unit === "user" ? input.employees : input.devices;
    if (item.quantity !== expectedQuantity) {
      return { error: `${item.code} quantity must match the ${item.unit === "user" ? "employee" : "device"} count.` };
    }
  }

  const subtotalCents = lineItems.value.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const discountCents = Math.round(subtotalCents * input.discountRate / 100);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = Math.round(taxableCents * input.taxRate / 100);

  return {
    value: {
      client: {
        employees: input.employees,
        devices: input.devices,
        industry: input.industry.trim(),
      },
      currency: input.currency.trim().toUpperCase(),
      validUntil,
      taxRate: input.taxRate,
      discountRate: input.discountRate,
      checklist: Object.fromEntries(CHECKLIST_ITEMS.map(({ code }) => [code, checklist[code]])),
      findings,
      lineItems: lineItems.value,
      phase2Items: phase2Items.value,
      notes: input.notes.trim(),
      subtotalCents,
      discountCents,
      taxCents,
      totalCents: taxableCents + taxCents,
      phase2SubtotalCents: phase2Items.value.reduce((sum, item) => sum + item.lineTotalCents, 0),
    },
  };
}
