import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { CHECKLIST_ITEMS } from "../../shared/quote-catalog.mjs";
import Quote from "../src/models/Quote.js";
import { validateQuoteInput } from "../src/quote-validation.js";

function validQuoteInput() {
  const checklist = Object.fromEntries(CHECKLIST_ITEMS.map(({ code }) => [code, "Y"]));
  checklist.A2 = "N";
  checklist.C1 = "N";
  checklist.D1 = "P";
  checklist.G2 = "U";
  return {
    employees: 2,
    devices: 8,
    industry: "Retail",
    currency: "php",
    validUntil: "2099-12-01",
    taxRate: 10,
    discountRate: 5,
    checklist,
    lineItems: [
      { code: "SA-01", quantity: 1 },
      { code: "SA-05", quantity: 2 },
      { code: "SA-06", quantity: 1 },
    ],
    phase2Items: [{ code: "TA-01", quantity: 1 }],
    notes: "Coordinate with the store manager.",
  };
}

test("validates findings, enforces rate-card pricing, and totals phase 1 only", () => {
  const result = validateQuoteInput(validQuoteInput());
  assert.equal(result.value.currency, "PHP");
  assert.deepEqual(result.value.findings.map(({ code, priority }) => [code, priority]), [
    ["A2", "Critical"],
    ["C1", "Critical"],
    ["D1", "Medium"],
    ["G2", "Uncertain"],
  ]);
  assert.deepEqual(result.value.lineItems.map(({ code, unitPriceCents, lineTotalCents }) => [
    code,
    unitPriceCents,
    lineTotalCents,
  ]), [
    ["SA-01", 150000, 150000],
    ["SA-05", 3500, 7000],
    ["SA-06", 50000, 50000],
  ]);
  assert.equal(result.value.subtotalCents, 207000);
  assert.equal(result.value.discountCents, 10350);
  assert.equal(result.value.taxCents, 19665);
  assert.equal(result.value.totalCents, 216315);
  assert.equal(result.value.phase2SubtotalCents, 60000);
  assert.deepEqual(result.value.phase2Items.map(({ code }) => code), ["TA-01"]);
});

test("requires complete checklist data, recommended critical work, and correct per-user quantities", () => {
  const missingChecklist = validQuoteInput();
  delete missingChecklist.checklist.A1;
  assert.match(validateQuoteInput(missingChecklist).error, /exactly the supported/);

  const missingCriticalService = validQuoteInput();
  missingCriticalService.lineItems = missingCriticalService.lineItems.filter(({ code }) => code !== "SA-06");
  assert.match(validateQuoteInput(missingCriticalService).error, /SA-06/);

  const wrongUserQuantity = validQuoteInput();
  wrongUserQuantity.lineItems.find(({ code }) => code === "SA-05").quantity = 1;
  assert.match(validateQuoteInput(wrongUserQuantity).error, /employee count/);

  const invalidPhase2 = validQuoteInput();
  invalidPhase2.phase2Items[0].quantity = 0;
  assert.match(validateQuoteInput(invalidPhase2).error, /quantity/);
});

test("rejects client-supplied prices and invalid quote terms", () => {
  const priceOverride = validQuoteInput();
  priceOverride.lineItems[0].unitPriceCents = 1;
  assert.match(validateQuoteInput(priceOverride).error, /unitPriceCents/);

  const invalidRate = validQuoteInput();
  invalidRate.taxRate = 101;
  assert.match(validateQuoteInput(invalidRate).error, /taxRate/);
});

test("persists and serializes a quote with its checklist", async () => {
  const validation = validateQuoteInput(validQuoteInput());
  const quote = new Quote({
    ...validation.value,
    quoteNumber: "SS-2099-TEST0001",
    requestId: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
    client: {
      name: "Jamie Taylor",
      company: "Example Co",
      email: "jamie@example.test",
      ...validation.value.client,
    },
    quoteDate: new Date("2099-11-01T00:00:00.000Z"),
    sentAt: new Date("2099-11-01T00:00:00.000Z"),
  });
  await assert.doesNotReject(quote.validate());
  const serialized = quote.toJSON();
  assert.equal(serialized.quoteNumber, "SS-2099-TEST0001");
  assert.equal(serialized.checklist.A2, "N");
  assert.equal(serialized.userId, undefined);
  assert.equal(serialized.requestId, undefined);
});
