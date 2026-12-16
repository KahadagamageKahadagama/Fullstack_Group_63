const crypto = require("crypto");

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

module.exports = { charge };