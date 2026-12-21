const crypto = require("crypto");

// Mock payment gateway. Swap this file for a real integration (e.g. PayHere)
// without changing any calling code - charge()/refund() keep the same shape.
async function charge({ amount, cardNumber }) {
  await new Promise((resolve) => setTimeout(resolve, 300)); // simulate network latency

  if (!amount || amount <= 0) {
    return { success: false, message: "Invalid amount" };
  }
  if (cardNumber === "4000000000000002") {
    return { success: false, message: "Card declined" };
  }
  return { success: true, reference: `MOCK-${crypto.randomBytes(8).toString("hex").toUpperCase()}` };
}

async function refund({ reference, amount }) {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return { success: true, reference: `REFUND-${reference}`, amount };
}

module.exports = { charge, refund };