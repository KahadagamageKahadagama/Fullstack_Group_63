const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_APP_PASSWORD },
});

function canSend() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
    console.warn("EMAIL_USER/EMAIL_APP_PASSWORD not set - skipping email");
    return false;
  }
  return true;
}

async function sendBookingConfirmation({ to, seatLabels, totalAmount, paymentReference, qrDataUrl }) {
  if (!canSend()) return { sent: false };
  const base64 = qrDataUrl.split(",")[1];
  try {
    await transporter.sendMail({
      from: `"Cinema Tickets" <${process.env.EMAIL_USER}>`,
      to,
      subject: "Your Cinema Booking Confirmation",
      html: `<h2>Booking Confirmed</h2><p>Seats: <strong>${seatLabels.join(", ")}</strong></p><p>Total paid: Rs. ${totalAmount}</p><p>Payment reference: ${paymentReference}</p><p>Your ticket QR code is attached.</p>`,
      attachments: [{ filename: "ticket-qr.png", content: base64, encoding: "base64" }],
    });
    return { sent: true };
  } catch (err) {
    console.error("Gmail SMTP email error:", err.message);
    return { sent: false };
  }
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  if (!canSend()) return { sent: false };
  try {
    await transporter.sendMail({
      from: `"Cinema Tickets" <${process.env.EMAIL_USER}>`,
      to,
      subject: "Reset your password",
      html: `<h2>Password Reset Requested</h2><p>Click below to set a new password. This link expires in 15 minutes and works once.</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you didn't request this, ignore this email.</p>`,
    });
    return { sent: true };
  } catch (err) {
    console.error("Password reset email error:", err.message);
    return { sent: false };
  }
}

async function sendPasswordChangedNotice({ to }) {
  if (!canSend()) return { sent: false };
  try {
    await transporter.sendMail({
      from: `"Cinema Tickets" <${process.env.EMAIL_USER}>`,
      to,
      subject: "Your password was changed",
      html: `<h2>Password Changed</h2><p>Your password was just changed. All other sessions have been signed out.</p><p>If this wasn't you, contact your branch or head office immediately.</p>`,
    });
    return { sent: true };
  } catch (err) {
    console.error("Password-changed notice error:", err.message);
    return { sent: false };
  }
}

async function sendNewLoginNotice({ to, ip, when }) {
  if (!canSend()) return { sent: false };
  try {
    await transporter.sendMail({
      from: `"Cinema Tickets" <${process.env.EMAIL_USER}>`,
      to,
      subject: "New sign-in to your account",
      html: `<h2>New Sign-In Detected</h2><p>Your account was signed in from a new location (IP: ${ip}) at ${when.toLocaleString()}.</p><p>If this wasn't you, change your password immediately.</p>`,
    });
    return { sent: true };
  } catch (err) {
    console.error("New-login notice error:", err.message);
    return { sent: false };
  }
}

module.exports = { sendBookingConfirmation, sendPasswordResetEmail, sendPasswordChangedNotice, sendNewLoginNotice };