function logger(req, res, next) {
  const startedAt = Date.now();
  res.on("finish", () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
}

function validateProduct(req, res, next) {
  req.body = req.body || {};
  const { name, description, price, stock } = req.body;
  const validNumber = value =>
    (typeof value === "number" && Number.isFinite(value)) ||
    (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));
  const parsedPrice = validNumber(price) ? Number(price) : NaN;
  const parsedStock = stock === undefined ? 0 : validNumber(stock) ? Number(stock) : NaN;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    (description !== undefined && typeof description !== "string") ||
    price === undefined ||
    !Number.isFinite(parsedPrice) ||
    parsedPrice < 0 ||
    !Number.isInteger(parsedStock) ||
    parsedStock < 0
  ) {
    return res.status(400).json({ message: "Enter a product name, valid price and non-negative whole-number stock" });
  }
  req.body.name = name.trim();
  req.body.description = typeof description === "string" ? description.trim() : "";
  req.body.price = parsedPrice;
  req.body.stock = parsedStock;
  next();
}

function validateProductUpdate(req, res, next) {
  req.body = req.body || {};
  const allowedFields = ["name", "description", "price", "stock"];
  const keys = Object.keys(req.body);
  if (!keys.length || keys.some(key => !allowedFields.includes(key))) {
    return res.status(400).json({ message: "Provide at least one valid product field to update" });
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "name")) {
    if (typeof req.body.name !== "string" || !req.body.name.trim()) {
      return res.status(400).json({ message: "Product name cannot be empty" });
    }
    req.body.name = req.body.name.trim();
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "description")) {
    if (typeof req.body.description !== "string") {
      return res.status(400).json({ message: "Description must be text" });
    }
    req.body.description = req.body.description.trim();
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "price")) {
    const value = req.body.price;
    const price = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ message: "Price must be a non-negative number" });
    }
    req.body.price = price;
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "stock")) {
    const value = req.body.stock;
    const stock = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
    if (!Number.isInteger(stock) || stock < 0) {
      return res.status(400).json({ message: "Stock must be a non-negative whole number" });
    }
    req.body.stock = stock;
  }
  next();
}

function notFound(req, res) {
  res.status(404).json({ message: "API route not found" });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status || err.statusCode;
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Invalid identifier or value" });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: "A record with that value already exists" });
  }
  if (err instanceof SyntaxError && status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON request body" });
  }

  console.error(err);
  return res.status(status && status >= 400 && status < 600 ? status : 500).json({
    message: status && status < 500 ? err.message : "Server error"
  });
}

module.exports = { logger, validateProduct, validateProductUpdate, notFound, errorHandler };
