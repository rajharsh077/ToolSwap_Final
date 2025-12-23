import cron from "node-cron";
import Booking from "../models/bookingModel.js";
import User from "../models/userModel.js";
import transporter from "../utils/mailer.js";

// Runs every 1 minute (you can change later)
cron.schedule("* * * * *", async () => {
  console.log("⏳ Cron running: checking expired bookings...");

  const now = new Date();

  // Find all approved bookings whose endDate is passed but not notified yet
  const bookings = await Booking.find({
    status: "approved",
    endDate: { $lt: now },
    deadlineMailSent: { $ne: true }, // custom flag to avoid duplicate mails
  }).populate("tool", "name").populate("owner").populate("borrower");

  for (const booking of bookings) {
    const ownerUser = booking.owner;
    const borrowerUser = booking.borrower;

    // MAIL TO OWNER
    const ownerMail = {
      from: process.env.MAIL_USER,
      to: ownerUser.email,
      subject: "Booking Deadline Passed",
      html: `
        <h2>Hello ${ownerUser.name},</h2>
        <p>The booking for your tool <strong>${booking.tool.name}</strong> has passed its deadline.</p>
      `,
    };

    // MAIL TO BORROWER
    const borrowerMail = {
      from: process.env.MAIL_USER,
      to: borrowerUser.email,
      subject: "Your Booking Has Expired",
      html: `
        <h2>Hello ${borrowerUser.name},</h2>
        <p>Your booking for <strong>${booking.tool.name}</strong> has expired.</p>
      `,
    };

    // Fire and forget
    setImmediate(() => {
      transporter.sendMail(ownerMail)
        .then(() => console.log("📧 Owner expired mail sent"))
        .catch(err => console.log("❌ Owner mail failed:", err));

      transporter.sendMail(borrowerMail)
        .then(() => console.log("📧 Borrower expired mail sent"))
        .catch(err => console.log("❌ Borrower mail failed:", err));
    });

    // Update booking to avoid duplicate emails
    booking.deadlineMailSent = true;
    await booking.save();
  }
});

console.log("⏱ Cron job scheduled");
