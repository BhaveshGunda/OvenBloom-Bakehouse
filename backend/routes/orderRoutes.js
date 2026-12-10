const router = require("express").Router();
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { auth, adminOnly, customerOnly } = require("../middleware/auth");

router.post("/", auth, customerOnly, async (req, res, next) => {
  const stockChanges = [];
  const restoreStock = async () => {
    for (const change of stockChanges.reverse()) {
      try {
        await Product.updateOne(
          { _id: change.productId },
          { $inc: { stock: change.quantity } }
        );
      } catch (rollbackError) {
        console.error("Could not restore product stock after failed order:", rollbackError);
      }
    }
  };

  try {
    const body = req.body || {};
    const rawItems = Array.isArray(body.items)
      ? body.items
      : body.productId
        ? [{ productId: body.productId, quantity: body.quantity }]
        : [];

    if (!rawItems.length) {
      return res.status(400).json({ message: "At least one cart item is required" });
    }

    const groupedItems = new Map();
    for (const item of rawItems) {
      if (!item || !mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({ message: "Every cart item requires a valid product ID" });
      }
      const quantityValue = item.quantity;
      const quantity = typeof quantityValue === "number"
        ? quantityValue
        : typeof quantityValue === "string" && quantityValue.trim()
          ? Number(quantityValue)
          : NaN;
      if (!Number.isSafeInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: "Every quantity must be a positive whole number" });
      }

      const productId = item.productId.toString();
      const totalQuantity = (groupedItems.get(productId) || 0) + quantity;
      if (!Number.isSafeInteger(totalQuantity)) {
        return res.status(400).json({ message: "Cart quantity is too large" });
      }
      groupedItems.set(productId, totalQuantity);
    }

    const orderItems = [];
    try {
      for (const [productId, quantity] of groupedItems) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: productId, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { new: true }
        );
        if (!updatedProduct) {
          const stillExists = await Product.exists({ _id: productId });
          const error = new Error(stillExists ? "Not enough stock" : "Product not found");
          error.status = stillExists ? 409 : 404;
          throw error;
        }
        stockChanges.push({ productId, quantity });
        orderItems.push({
          product: updatedProduct._id,
          name: updatedProduct.name,
          quantity,
          price: updatedProduct.price
        });
      }

      const order = await Order.create({
        customer: req.user.id,
        items: orderItems,
        total: orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
      });
      res.status(201).json(order);
    } catch (err) {
      await restoreStock();
      throw err;
    }
  } catch (err) { next(err); }
});

router.get("/my", auth, customerOnly, async (req, res, next) => {
  try { res.json(await Order.find({ customer: req.user.id }).sort({ createdAt: -1 })); }
  catch (err) { next(err); }
});

router.get("/", auth, adminOnly, async (req, res, next) => {
  try { res.json(await Order.find().populate("customer", "name email")); }
  catch (err) { next(err); }
});

router.put("/:id", auth, adminOnly, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }
    const allowedStatuses = ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"];
    const body = req.body || {};
    if (!allowedStatuses.includes(body.status)) {
      return res.status(400).json({ message: "Enter a valid order status" });
    }
    const order = await Order.findByIdAndUpdate(req.params.id, { status: body.status }, { new: true });
    if (!order) return res.status(404).json({ message: "Order not found" });
    res.json(order);
  } catch (err) { next(err); }
});

module.exports = router;
