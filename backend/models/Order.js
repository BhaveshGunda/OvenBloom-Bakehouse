const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  items: {
    type: [{
      product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
      price: { type: Number, required: true, min: 0 }
    }],
    required: true,
    validate: items => items.length > 0
  },
  total: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"],
    default: "Pending"
  }
}, { timestamps: true });

module.exports = mongoose.model("Order", schema);
