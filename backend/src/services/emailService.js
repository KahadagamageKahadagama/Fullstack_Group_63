const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

// Sends the booking confirmation + QR ticket to any real email address,
// via a dedicated Gmail account's App Password (free, no domain needed).
async function sendBookingConfirmation({ to, seatLabels, totalAmount, paymentReference, qrDataUrl }) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
    console.warn("EMAIL_USER/EMAIL_APP_PASSWORD not set - skipping confirmation email");
    return { sent: false };
  }

  const base64 = qrDataUrl.split(",")[1]; // strip the "data:image/png;base64," prefix

  try {
    await transporter.sendMail({
      from: `"Cinema Tickets" <${process.env.EMAIL_USER}>`,
      to,
      subject: "Your Cinema Booking Confirmation",
      html: `
        <h2>Booking Confirmed</h2>
        <p>Seats: <strong>${seatLabels.join(", ")}</strong></p>
        <p>Total paid: Rs. ${totalAmount}</p>
        <p>Payment reference: ${paymentReference}</p>
        <p>Your ticket QR code is attached. Show it at the entrance.</p>
      `,
      attachments: [{ filename: "ticket-qr.png", content: base64, encoding: "base64" }],
    });
    return { sent: true };
  } catch (err) {
    console.error("Gmail SMTP email error:", err.message);
    return { sent: false };
  }
}

module.exports = { sendBookingConfirmation };