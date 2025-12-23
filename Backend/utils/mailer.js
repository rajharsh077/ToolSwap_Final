import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,   // your Gmail App Password
  },
});


transporter.verify((err, success) => {
  if (err) console.log("❌ SMTP Error:", err);
  else console.log("✅ SMTP Ready");
});


// Export as default for ESM
export default transporter;
