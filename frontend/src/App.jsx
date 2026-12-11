import React from 'react';
import { useEffect, useState } from "react";
import api from "./api";

const emptyProduct = { name: "", description: "", price: "", stock: "" };

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

function getSavedUser() {
  if (!localStorage.getItem("token")) return null;
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function getSavedCart() {
  try {
    const savedCart = JSON.parse(localStorage.getItem("cart") || "[]");
    if (!Array.isArray(savedCart)) return [];
    return savedCart.filter(item =>
      item &&
      typeof item.productId === "string" &&
      typeof item.name === "string" &&
      Number.isFinite(Number(item.price)) &&
      Number.isInteger(Number(item.quantity)) &&
      Number(item.quantity) > 0
    ).map(item => ({
      productId: item.productId,
      name: item.name,
      price: Number(item.price),
      quantity: Number(item.quantity),
      stock: Number.isInteger(Number(item.stock)) ? Number(item.stock) : 0
    }));
  } catch {
    return [];
  }
}

function App() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [user, setUser] = useState(getSavedUser);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState("home");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [product, setProduct] = useState(emptyProduct);
  const [editingProductId, setEditingProductId] = useState("");
  const [orderQuantity, setOrderQuantity] = useState({});
  const [cart, setCart] = useState(getSavedCart);
  const [checkoutConfirmation, setCheckoutConfirmation] = useState(null);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce((total, item) => total + item.price * item.quantity, 0);

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/products");
      setProducts(response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load products"));
    } finally {
      setLoading(false);
    }
  }

  async function loadOrders(role = user?.role) {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(role === "admin" ? "/orders" : "/orders/my");
      setOrders(response.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load orders"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!products.length) return;
    setCart(currentCart => currentCart.flatMap(item => {
      const product = products.find(candidate => candidate._id === item.productId);
      if (!product) return [];
      return [{
        ...item,
        name: product.name,
        price: Number(product.price),
        stock: Number(product.stock),
        quantity: Math.min(item.quantity, Number(product.stock))
      }].filter(updatedItem => updatedItem.quantity > 0);
    }));
  }, [products]);

  async function register(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await api.post("/auth/register", form);
      setMessage("Registration successful. You can now log in.");
      setPage("login");
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Registration failed"));
    } finally {
      setLoading(false);
    }
  }

  async function login(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await api.post("/auth/login", {
        email: form.email,
        password: form.password
      });
      const signedInUser = { name: response.data.name, role: response.data.role };
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(signedInUser));
      setUser(signedInUser);
      setMessage("Login successful");
      setPage("products");
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Login failed"));
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setOrders([]);
    setPage("products");
    setMessage("Logged out");
    setError("");
  }

  async function saveProduct(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    const body = {
      ...product,
      price: Number(product.price),
      stock: Number(product.stock)
    };
    try {
      if (editingProductId) {
        await api.put(`/products/${editingProductId}`, body);
        setMessage("Product updated");
      } else {
        await api.post("/products", body);
        setMessage("Product added");
      }
      setProduct(emptyProduct);
      setEditingProductId("");
      await loadProducts();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not save product"));
    } finally {
      setLoading(false);
    }
  }

  function editProduct(item) {
    setProduct({
      name: item.name,
      description: item.description || "",
      price: String(item.price),
      stock: String(item.stock)
    });
    setEditingProductId(item._id);
    setPage("admin");
    setError("");
    setMessage("");
  }

  async function deleteProduct(id) {
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await api.delete(`/products/${id}`);
      setMessage("Product deleted");
      await loadProducts();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete product"));
    } finally {
      setLoading(false);
    }
  }

  function addToCart(event, item) {
    event.preventDefault();
    setError("");
    setMessage("");
    const quantity = Number(orderQuantity[item._id] || 1);
    const existingItem = cart.find(cartItem => cartItem.productId === item._id);
    const nextQuantity = (existingItem?.quantity || 0) + quantity;

    if (!Number.isInteger(quantity) || quantity < 1) {
      setError("Quantity must be a positive whole number.");
      return;
    }
    if (nextQuantity > item.stock) {
      setError(`Only ${item.stock} ${item.name} available in stock.`);
      return;
    }

    setCart(currentCart => {
      const existing = currentCart.find(cartItem => cartItem.productId === item._id);
      if (existing) {
        return currentCart.map(cartItem => cartItem.productId === item._id
          ? { ...cartItem, quantity: cartItem.quantity + quantity, stock: item.stock }
          : cartItem);
      }
      return [...currentCart, {
        productId: item._id,
        name: item.name,
        price: Number(item.price),
        quantity,
        stock: item.stock
      }];
    });
    setMessage(`${item.name} added to your cart.`);
  }

  function updateCartQuantity(productId, change) {
    setError("");
    setMessage("");
    setCart(currentCart => currentCart.map(item => {
      if (item.productId !== productId) return item;
      const nextQuantity = Math.min(item.stock, item.quantity + change);
      return { ...item, quantity: Math.max(1, nextQuantity) };
    }));
  }

  function removeFromCart(productId) {
    setCart(currentCart => currentCart.filter(item => item.productId !== productId));
    setMessage("Item removed from your cart.");
    setError("");
  }

  async function checkout() {
    setError("");
    setMessage("");
    if (!user) {
      setError("Please log in as a customer to check out.");
      setPage("login");
      return;
    }
    if (user.role !== "customer") {
      setError("Only customer accounts can place orders.");
      return;
    }
    if (!cart.length) {
      setError("Your cart is empty.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/orders", {
        items: cart.map(item => ({ productId: item.productId, quantity: item.quantity }))
      });
      setCart([]);
      setCheckoutConfirmation({
        id: response.data._id,
        total: response.data.total
      });
      setMessage("Order placed successfully!");
      await loadProducts();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not place your order"));
    } finally {
      setLoading(false);
    }
  }

  async function updateOrder(id, status) {
    setError("");
    setMessage("");
    setLoading(true);
    try {
      await api.put(`/orders/${id}`, { status });
      setMessage("Order status updated");
      await loadOrders();
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not update order"));
    } finally {
      setLoading(false);
    }
  }

  function openOrders() {
    setPage("orders");
    loadOrders();
  }

  function openHome() {
    setPage("home");
    loadProducts();
  }

  const displayedProducts = page === "home"
    ? products.filter(item => item.stock > 0)
    : products;

  return (
    <div className="wrap">
      <header className="site-header">
        <div>
          <h1>OvenBloom Bakehouse</h1>
          <p>Freshly baked. Beautifully made.</p>
        </div>
        <nav className="nav" aria-label="Main navigation">
          <button type="button" onClick={openHome}>Home</button>
          <button type="button" onClick={() => { setPage("products"); loadProducts(); }}>Products</button>
          <button type="button" onClick={() => setPage("cart")}>
            Cart <span className="cart-count" aria-label={`${cartCount} items`}>{cartCount}</span>
          </button>
          {user ? (
            <>
              <button type="button" onClick={openOrders}>Orders</button>
              {user.role === "admin" && (
                <button type="button" onClick={() => setPage("admin")}>Admin dashboard</button>
              )}
              <span className="welcome">Hi, {user.name}</span>
              <button type="button" className="button-light" onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setPage("login")}>Login</button>
              <button type="button" className="button-light" onClick={() => setPage("register")}>Register</button>
            </>
          )}
        </nav>
      </header>

      <main>
        {message && <p className="notice success" role="status">{message}</p>}
        {error && <p className="notice error" role="alert">{error}</p>}
        {loading && <p className="loading" role="status">Loading...</p>}

        {(page === "home" || page === "products") && (
          <section>
            {page === "home" ? (
              <div className="home-hero">
                <p className="eyebrow">Welcome to OvenBloom Bakehouse</p>
                <h2>OvenBloom Bakehouse</h2>
                <p className="home-tagline">Freshly baked. Beautifully made.</p>
                <p>Discover today’s fresh selection, made with care in our bakery.</p>
              </div>
            ) : (
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Freshly baked. Beautifully made.</p>
                  <h2>Our bakery</h2>
                </div>
                <p>Made fresh every day with ingredients we love.</p>
              </div>
            )}
            <div className="grid">
              {displayedProducts.map(item => (
                <article className="card" key={item._id}>
                  <div className="product-mark" aria-hidden="true">✦</div>
                  <h3>{item.name}</h3>
                  <p className="product-description">{item.description || "A freshly baked bakery favorite."}</p>
                  <div className="product-meta">
                    <strong>₹{Number(item.price).toFixed(2)}</strong>
                    <span>{item.stock} in stock</span>
                  </div>
                  {user?.role !== "admin" && (
                    <form className="order-form" onSubmit={event => addToCart(event, item)}>
                      <label>
                        Quantity
                        <input
                          type="number"
                          min="1"
                          max={item.stock}
                          value={orderQuantity[item._id] || 1}
                          onChange={event => setOrderQuantity({
                            ...orderQuantity,
                            [item._id]: event.target.value
                          })}
                          required
                        />
                      </label>
                      <button type="submit" disabled={loading || item.stock < 1}>Add to cart</button>
                    </form>
                  )}
                  {user?.role === "admin" && (
                    <div className="card-actions">
                      <button type="button" className="button-light" onClick={() => editProduct(item)}>Edit</button>
                      <button type="button" className="button-danger" onClick={() => deleteProduct(item._id)}>Delete</button>
                    </div>
                  )}

                  {item.stock < 1 && <p className="sold-out">Currently out of stock</p>}
                </article>
              ))}
              {!displayedProducts.length && !loading && (
                <p className="empty-state">
                  {page === "home" ? "No products are in stock right now." : "No products available yet."}
                </p>
              )}
            </div>
          </section>
        )}

        {page === "cart" && (
          <section className="cart-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Your selections</p>
                <h2>Shopping cart</h2>
              </div>
              <p>{cartCount} {cartCount === 1 ? "item" : "items"} in your cart</p>
            </div>

            {checkoutConfirmation && (
              <div className="order-confirmation" role="status">
                <h3>Thank you for your order!</h3>
                <p>Order confirmation: <strong>{checkoutConfirmation.id}</strong></p>
                <p>Total: <strong>₹{Number(checkoutConfirmation.total).toFixed(2)}</strong></p>
              </div>
            )}

            {cart.length ? (
              <>
                <div className="cart-list">
                  {cart.map(item => (
                    <article className="cart-item" key={item.productId}>
                      <div className="cart-item-details">
                        <h3>{item.name}</h3>
                        <p>₹{Number(item.price).toFixed(2)} each</p>
                        <span>{item.stock} available</span>
                      </div>
                      <div className="quantity-controls" aria-label={`Quantity for ${item.name}`}>
                        <button
                          type="button"
                          className="button-light"
                          onClick={() => updateCartQuantity(item.productId, -1)}
                          disabled={item.quantity <= 1}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          -
                        </button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button
                          type="button"
                          className="button-light"
                          onClick={() => updateCartQuantity(item.productId, 1)}
                          disabled={item.quantity >= item.stock}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          +
                        </button>
                      </div>
                      <strong className="cart-subtotal">₹{(item.price * item.quantity).toFixed(2)}</strong>
                      <button
                        type="button"
                        className="button-danger remove-button"
                        onClick={() => removeFromCart(item.productId)}
                      >
                        Remove
                      </button>
                    </article>
                  ))}
                </div>
                <div className="cart-summary">
                  <div>
                    <span>Grand total</span>
                    <strong>₹{cartTotal.toFixed(2)}</strong>
                  </div>
                  <button type="button" onClick={checkout} disabled={loading}>
                    Checkout
                  </button>
                </div>
              </>
            ) : (
              <div className="empty-cart">
                <p>Your cart is empty.</p>
                <button type="button" onClick={openHome}>Browse products</button>
              </div>
            )}
          </section>
        )}

        {(page === "login" || page === "register") && (
          <section className="panel">
            <p className="eyebrow">Welcome to OvenBloom Bakehouse</p>
            <h2>{page === "login" ? "Sign in" : "Create your account"}</h2>
            <form onSubmit={page === "login" ? login : register}>
              {page === "register" && (
                <label>Name
                  <input
                    autoComplete="name"
                    value={form.name}
                    onChange={event => setForm({ ...form, name: event.target.value })}
                    required
                  />
                </label>
              )}
              <label>Email
                <input
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={event => setForm({ ...form, email: event.target.value })}
                  required
                />
              </label>
              <label>Password
                <input
                  type="password"
                  autoComplete={page === "login" ? "current-password" : "new-password"}
                  minLength="6"
                  value={form.password}
                  onChange={event => setForm({ ...form, password: event.target.value })}
                  required
                />
              </label>
              <button type="submit" disabled={loading}>
                {page === "login" ? "Login" : "Create account"}
              </button>
            </form>
            <p className="form-switch">
              {page === "login" ? "New here?" : "Already have an account?"}{" "}
              <button
                type="button"
                className="text-button"
                onClick={() => setPage(page === "login" ? "register" : "login")}
              >
                {page === "login" ? "Register" : "Login"}
              </button>
            </p>
          </section>
        )}

        {page === "admin" && user?.role === "admin" && (
          <section className="panel admin-panel">
            <p className="eyebrow">Bakery management</p>
            <h2>{editingProductId ? "Edit product" : "Add a product"}</h2>
            <form onSubmit={saveProduct}>
              <label>Product name
                <input value={product.name} onChange={event => setProduct({ ...product, name: event.target.value })} required />
              </label>
              <label>Description
                <textarea value={product.description} onChange={event => setProduct({ ...product, description: event.target.value })} rows="3" />
              </label>
              <div className="form-row">
                <label>Price (₹)
                  <input type="number" min="0" step="0.01" value={product.price} onChange={event => setProduct({ ...product, price: event.target.value })} required />
                </label>
                <label>Stock
                  <input type="number" min="0" step="1" value={product.stock} onChange={event => setProduct({ ...product, stock: event.target.value })} required />
                </label>
              </div>
              <div className="card-actions">
                <button type="submit" disabled={loading}>{editingProductId ? "Save changes" : "Add product"}</button>
                {editingProductId && (
                  <button
                    type="button"
                    className="button-light"
                    onClick={() => { setProduct(emptyProduct); setEditingProductId(""); }}
                  >
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
            <button type="button" className="button-light manage-orders" onClick={openOrders}>Manage customer orders</button>
          </section>
        )}

        {page === "admin" && user?.role !== "admin" && (
          <section className="panel"><h2>Admin access required</h2><p>Sign in with an administrator account to manage the bakery.</p></section>
        )}

        {page === "orders" && user && (
          <section>
            <div className="section-heading">
              <div>
                <p className="eyebrow">{user.role === "admin" ? "Bakery management" : "Your bakery orders"}</p>
                <h2>{user.role === "admin" ? "Customer orders" : "My orders"}</h2>
              </div>
            </div>
            <div className="order-list">
              {orders.map(item => (
                <article className="order" key={item._id}>
                  <div>
                    {user.role === "admin" && item.customer && (
                      <p className="customer-detail">{item.customer.name} · {item.customer.email}</p>
                    )}
                    <p>{item.items.map(line => `${line.name} × ${line.quantity}`).join(", ")}</p>
                    <span className="order-date">{new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="order-total">
                    <strong>₹{Number(item.total).toFixed(2)}</strong>
                    {user.role === "admin" ? (
                      <label className="status-field">Status
                        <select value={item.status} onChange={event => updateOrder(item._id, event.target.value)}>
                          {["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"].map(status => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                    ) : <span className="status-pill">{item.status}</span>}
                  </div>
                </article>
              ))}
              {!orders.length && !loading && <p className="empty-state">No orders to show yet.</p>}
            </div>
          </section>
        )}
      </main>
      <footer>OvenBloom Bakehouse · Freshly baked. Beautifully made. <span aria-hidden="true">♥</span></footer>
    </div>
  );
}

export default App;
