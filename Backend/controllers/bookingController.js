import Booking from '../models/bookingModel.js';
import Tool from '../models/toolModel.js';
import { io, activeUsers } from '../index.js';
import transporter from "../utils/mailer.js";
import User from "../models/userModel.js";


export const createBookingRequest = async (req, res, next) => {
  const { toolId, startDate, endDate } = req.body;
  const borrowerId = req.user._id;

  try {
    const tool = await Tool.findById(toolId);
    if (!tool) {
      res.status(404);
      throw new Error('Tool not found');
    }

    if (tool.owner.toString() === borrowerId.toString()) {
      res.status(400);
      throw new Error('You cannot book your own tool');
    }
    
    const booking = await Booking.create({
      tool: toolId,
      borrower: borrowerId,
      owner: tool.owner,
      startDate,
      endDate,
    });

    // SEND EMAIL TO OWNER
const owner = await User.findById(tool.owner);

await transporter.sendMail({
  from: process.env.MAIL_USER,
  to: owner.email,
  subject: "New Booking Request",
  html: `
    <h2>You have a new booking request!</h2>
    <p>Tool: <b>${tool.name}</b></p>
    <p>From: ${startDate}</p>
    <p>To: ${endDate}</p>
  `,
});

console.log("📧 Email sent to:", owner.email);

    // --- THIS IS THE FIX ---
    // Get the owner's full info object from activeUsers
    const ownerInfo = activeUsers[tool.owner.toString()];
    if (ownerInfo) {
      // Use the .socketId property to send the notification
      io.to(ownerInfo.socketId).emit('new_booking_request', {
        message: `You have a new booking request for your tool: ${tool.name}`,
        bookingDetails: booking,
      });
      console.log(`Notification sent to owner ${tool.owner}`);
    } else {
      console.log(`Owner ${tool.owner} is not online.`);
    }
    // --- END OF FIX ---

    res.status(201).json(booking);
  } catch (error) {
    next(error); 
  }
};

export const getUserBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({
      $or: [{ borrower: req.user._id }, { owner: req.user._id }],
    })
    .populate('tool', 'name imageUrl')
    .populate('borrower', 'name')
    .populate('owner', 'name')
    .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    next(error);
  }
};

export const updateBookingStatus = async (req, res, next) => {
  const { status } = req.body;

  try {
    const booking = await Booking.findById(req.params.id).populate('tool', 'name owner');

    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }

    // ---------- BORROWER RETURNS TOOL ----------
    if (status === "returned") {
      if (booking.borrower.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error("Only borrower can return the tool");
      }

      booking.status = "returned";

      // Make tool available again
      await Tool.findByIdAndUpdate(booking.tool._id, { availability: true });

      const updated = await booking.save();

      // Notify owner
      const ownerInfo = activeUsers[booking.owner.toString()];
      if (ownerInfo) {
        io.to(ownerInfo.socketId).emit("booking_status_updated", {
          message: `Tool "${booking.tool.name}" has been returned.`,
          bookingDetails: updated,
        });
      }

      return res.json(updated);
    }

    // ---------- OWNER APPROVES/DECLINES ----------
    if (booking.owner.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error("Only owner can approve/decline");
    }

    booking.status = status;

    // If approved, make tool unavailable
    if (status === "approved") {
      await Tool.findByIdAndUpdate(booking.tool._id, { availability: false });
    }

    const updated = await booking.save();

    // Notify borrower
    const borrowerInfo = activeUsers[booking.borrower.toString()];
    if (borrowerInfo) {
      io.to(borrowerInfo.socketId).emit("booking_status_updated", {
        message: `Your request for "${booking.tool.name}" has been ${status}.`,
        bookingDetails: updated,
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
};