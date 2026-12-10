# OvenBloom Bakehouse

## Bakery Order Management System

Freshly baked. Beautifully made.

- Express.js REST backend
- MongoDB models and CRUD
- bcrypt password hashing and JWT login
- Customer/Admin role authorization
- Logging, validation, authentication, authorization and error middleware
- Postman-ready APIs
- React frontend using Axios
- Loading, error and authentication states

## Requirements
Node.js 18+ and MongoDB (local or Atlas).

## Run backend
```bash
cd backend
npm install
```
If this project is already configured, keep the existing `backend/.env` unchanged. For a new local setup only, create it from `.env.example` and set `MONGO_URI` and `JWT_SECRET`.
```bash
npm run dev
```
Backend: http://localhost:5000

The existing admin account is preserved. `npm run seed:admin` is only needed when setting up an admin account for the first time; its credentials come from the existing `.env` values.

## Run frontend (second terminal)
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal.

## Main API endpoints
- POST `/api/auth/register`
- POST `/api/auth/login`
- GET `/api/products`
- GET `/api/products/:id`
- POST `/api/products` (Admin)
- PUT `/api/products/:id` (Admin)
- DELETE `/api/products/:id` (Admin)
- POST `/api/orders` (Customer)
- GET `/api/orders/my` (Customer)
- GET `/api/orders` (Admin)
- PUT `/api/orders/:id` (Admin)

Register creates a customer. Use `Authorization: Bearer YOUR_JWT_TOKEN` for protected routes. The frontend stores the login token and adds this header automatically.

## Test with Thunder Client
Start the backend, then send requests to `http://localhost:5000`.

1. **Register a customer** — `POST /api/auth/register`, JSON:
   ```json
   { "name": "Test Customer", "email": "customer@example.com", "password": "Bakery123" }
   ```
   Expected: `201 Created`. Repeating the same email returns `409 Conflict`.
2. **Log in** — `POST /api/auth/login`, JSON:
   ```json
   { "email": "customer@example.com", "password": "Bakery123" }
   ```
   Expected: `200 OK`. Copy the returned `token`.
   To test admin operations, send the same login request with the existing admin email and password already configured in `backend/.env`; copy that response's token separately. Do not reseed or replace the existing admin credentials.
3. **List products** — `GET /api/products` (public). Create a product with the admin token first if none are listed.
4. **Create a product** — `POST /api/products` with the admin token in `Authorization: Bearer <token>` and JSON:
   ```json
   { "name": "Sourdough Loaf", "description": "Freshly baked", "price": 180, "stock": 10 }
   ```
   Expected: `201 Created`. `GET /api/products/:id` reads it; `PUT /api/products/:id` updates valid fields; `DELETE /api/products/:id` removes it. These write operations require the admin token.
5. **Place an order** — `POST /api/orders` with the customer token and JSON:
   ```json
   {
     "items": [
       { "productId": "PRODUCT_ID_FROM_STEP_4", "quantity": 2 }
     ]
   }
   ```
   The older `{ "productId": "...", "quantity": 2 }` shape remains supported. Expected: `201 Created`; product stock decreases by two. Missing/invalid customer tokens are rejected, and insufficient stock returns `409 Conflict`.
6. **View orders** — `GET /api/orders/my` with the customer token. `GET /api/orders` requires the admin token.
7. **Update order status** — `PUT /api/orders/ORDER_ID` with the admin token and JSON:
   ```json
   { "status": "Preparing" }
   ```

Try a missing token (`401`), a customer token on an admin route (`403`), and invalid product/order fields (`400`) to check validation and access control.

## Build the frontend
```bash
cd frontend
npm run build
```
