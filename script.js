/* ============================================
   RIPPED — Frontend JavaScript
   
   This file handles:
   1. Fetching products from the backend API
   2. Rendering product cards on all pages
   3. Cart management using localStorage
   4. Dynamic UI updates (badge, totals, etc.)
   5. Toast notifications
   6. Mobile menu toggle
   7. Product detail page (loads single product)
   8. Checkout page (order form + submit)
   ============================================ */

// ──────────────────────────────────────────────
// CONFIGURATION
// ──────────────────────────────────────────────

// Backend API base URL (change this if your server runs on a different port)
const API_BASE = 'http://localhost:5000/api';

// Promo code definitions: CODE → discount fraction
const PROMO_CODES = {
  'RIPPED20': 0.20,
  'GYMRAT10': 0.10,
  'WELCOME15': 0.15
};

// Supabase order database (paste your keys from supabase.com → Settings → API)
const SUPABASE_URL = 'https://nnzxpviiamvukzfypulj.supabase.com';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5uenhwdmlpYW12dWt6ZnlwdWxqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyODcwNDYsImV4cCI6MjA5MTg2MzA0Nn0.5zJMM36yfsoOFL7-_hmL6wwQ543_W1w9aYGV4z17_BM';

// Currently applied promo (survives re-renders)
let appliedPromo = null; // { code: string, discount: number }

// ──────────────────────────────────────────────
// CART MANAGEMENT (localStorage)
// ──────────────────────────────────────────────

/**
 * Get the cart array from localStorage.
 * Each item looks like: { _id, name, price, image, quantity, size }
 */
function getCart() {
  const cart = localStorage.getItem('ripped_cart');
  return cart ? JSON.parse(cart) : [];
}

/**
 * Save the cart array to localStorage.
 */
function saveCart(cart) {
  localStorage.setItem('ripped_cart', JSON.stringify(cart));
  updateCartBadge(); // Always update badge when cart changes
}

/**
 * Add a product to the cart.
 * If it already exists (same ID + same size), increase quantity by 1.
 */
function addToCart(product) {
  const cart = getCart();

  // Use size from product object (default to 'M' if not set)
  const size = product.size || 'M';

  // Check if product with same ID AND same size already exists
  const existingIndex = cart.findIndex(
    item => item._id === product._id && item.size === size
  );

  if (existingIndex !== -1) {
    // Product exists with same size — increase quantity
    cart[existingIndex].quantity += 1;
  } else {
    // New product — add with quantity 1
    cart.push({
      _id: product._id,
      name: product.name,
      price: product.price,
      image: product.image,
      quantity: 1,
      size: size
    });
  }

  saveCart(cart);
  showToast(`${product.name} (${size}) added to cart!`);
}

/**
 * Remove a product from the cart by its ID and size.
 */
function removeFromCart(productId, size) {
  let cart = getCart();
  cart = cart.filter(item => !(item._id === productId && item.size === size));
  saveCart(cart);
}

/**
 * Update the quantity of a cart item.
 * If quantity drops to 0, remove the item.
 */
function updateQuantity(productId, size, newQuantity) {
  const cart = getCart();
  const item = cart.find(item => item._id === productId && item.size === size);

  if (item) {
    if (newQuantity <= 0) {
      // Remove item if quantity is 0 or less
      removeFromCart(productId, size);
    } else {
      item.quantity = newQuantity;
      saveCart(cart);
    }
  }
}

/**
 * Calculate the total price of all items in the cart.
 */
function getCartTotal() {
  const cart = getCart();
  return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
}

/**
 * Get total number of items in cart.
 */
function getCartCount() {
  const cart = getCart();
  return cart.reduce((count, item) => count + item.quantity, 0);
}

// ──────────────────────────────────────────────
// CART BADGE (number on nav cart icon)
// ──────────────────────────────────────────────

/**
 * Update the cart badge in the navigation bar.
 */
function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;

  const count = getCartCount();
  badge.textContent = count;

  if (count > 0) {
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

// ──────────────────────────────────────────────
// TOAST NOTIFICATION
// ──────────────────────────────────────────────

/**
 * Show a small pop-up notification at the bottom-right.
 */
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add('show');

  // Hide after 2.5 seconds
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}

// ──────────────────────────────────────────────
// FETCH PRODUCTS FROM BACKEND
// ──────────────────────────────────────────────

/**
 * Fetch all products from the backend API.
 * Returns an array of product objects.
 */
async function fetchProducts() {
  try {
    const response = await fetch(`${API_BASE}/products`);

    if (!response.ok) {
      throw new Error('Failed to fetch products');
    }

    const products = await response.json();
    return products;
  } catch (error) {
    console.error('Error fetching products:', error);
    // Return fallback products if API is not available
    return getFallbackProducts();
  }
}

/**
 * Fetch a single product by its ID from the backend API.
 * Falls back to local data if the API is not available.
 */
async function fetchProductById(productId) {
  try {
    const response = await fetch(`${API_BASE}/products/${productId}`);

    if (!response.ok) {
      throw new Error('Failed to fetch product');
    }

    const product = await response.json();
    return product;
  } catch (error) {
    console.error('Error fetching product:', error);
    // Fallback: find product in local fallback data
    const fallback = getFallbackProducts();
    return fallback.find(p => p._id === productId) || null;
  }
}

/**
 * Fallback products in case the backend is not running.
 * This makes the frontend work standalone during development.
 */
function getFallbackProducts() {
  return [
    {
      _id: 'prod_001',
      name: 'Shadow Pro Compression',
      price: 59.99,
      image: 'images/product-1.png',
      description: 'All-black stealth compression tee with targeted muscle support zones.',
      badge: 'BESTSELLER'
    },
    {
      _id: 'prod_002',
      name: 'Crimson Blaze Tee',
      price: 54.99,
      image: 'images/product-2.png',
      description: 'Bold red compression shirt with moisture-wicking technology.',
      badge: ''
    },
    {
      _id: 'prod_003',
      name: 'Titanium Grey Fit',
      price: 49.99,
      image: 'images/product-3.png',
      description: 'Charcoal grey compression with breathable mesh panels.',
      badge: 'NEW'
    },
    {
      _id: 'prod_004',
      name: 'Arctic White Pro',
      price: 54.99,
      image: 'images/product-4.png',
      description: 'Clean white compression tee with reinforced stitching.',
      badge: ''
    },
    {
      _id: 'prod_005',
      name: 'Tactical Camo Fit',
      price: 64.99,
      image: 'images/product-5.png',
      description: 'Military-inspired camo compression with 4-way stretch.',
      badge: 'BESTSELLER'
    },
    {
      _id: 'prod_006',
      name: 'Stealth Series',
      price: 64.99,
      image: 'images/product-7.png',
      description: 'Matte black premium compression with stealth-mode design.',
      badge: ''
    },
    {
      _id: 'prod_007',
      name: 'Navy Commander',
      price: 52.99,
      image: 'images/product-6.png',
      description: 'Deep navy compression tee built for intense training sessions.',
      badge: 'NEW'
    },
    {
      _id: 'prod_008',
      name: 'Blood Rush Elite',
      price: 69.99,
      image: 'images/product-8.png',
      description: 'Deep crimson elite compression with maximum support.',
      badge: 'BESTSELLER'
    }
  ];
}

// ──────────────────────────────────────────────
// RENDER PRODUCT CARDS
// ──────────────────────────────────────────────

/**
 * Create the HTML for a single product card.
 * Cards are now clickable — they link to the product detail page.
 * Also includes urgency/offer tags if badge is BESTSELLER.
 */
function createProductCard(product) {
  // Determine badge class (green for NEW, red for BESTSELLER)
  let badgeHTML = '';
  if (product.badge) {
    const badgeClass = product.badge === 'NEW' ? 'product-badge new' : 'product-badge';
    badgeHTML = `<span class="${badgeClass}">${product.badge}</span>`;
  }

  // Add urgency offer tag on product cards
  let offerTagHTML = '';
  if (product.badge === 'BESTSELLER') {
    offerTagHTML = `<span class="product-offer-tag">🔥 20% OFF</span>`;
  }

  return `
    <div class="product-card" id="product-${product._id}">
      ${badgeHTML}
      ${offerTagHTML}
      <a href="product.html?id=${product._id}" class="product-card-link">
        <div class="product-image-wrapper">
          <img src="${product.image}" alt="${product.name}" loading="lazy">
        </div>
      </a>
      <div class="product-info">
        <a href="product.html?id=${product._id}" class="product-name-link">
          <h3 class="product-name">${product.name}</h3>
        </a>
        <p class="product-description">${product.description}</p>
        <div class="product-bottom">
          <span class="product-price">$${product.price.toFixed(2)}</span>
          <button class="add-to-cart-btn" onclick="handleAddToCart('${product._id}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="9" cy="21" r="1"></circle>
              <circle cx="20" cy="21" r="1"></circle>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
            </svg>
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * Render products into a grid element.
 * @param {string} gridId - The ID of the grid container element
 * @param {Array} products - Array of product objects to render
 */
function renderProducts(gridId, products) {
  const grid = document.getElementById(gridId);
  if (!grid) return;

  // Clear loading spinner
  grid.innerHTML = '';

  // Create and insert cards
  products.forEach(product => {
    grid.innerHTML += createProductCard(product);
  });
}

// ──────────────────────────────────────────────
// PRODUCT DETAIL PAGE
// ──────────────────────────────────────────────

// Track which size the user selected (default: M)
let selectedSize = 'M';

/**
 * Render the product detail page.
 * Reads the product ID from the URL (?id=xxx) and shows full details.
 */
async function renderProductDetail() {
  const container = document.getElementById('productDetailContainer');
  if (!container) return;

  // Step 1: Read the product ID from the URL
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  // If no ID in URL, show error
  if (!productId) {
    container.innerHTML = `
      <div class="cart-empty">
        <h2>Product Not Found</h2>
        <p>No product ID was provided in the URL.</p>
        <a href="products.html">Browse Products
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>
      </div>
    `;
    return;
  }

  // Step 2: Fetch the product data
  const product = await fetchProductById(productId);

  if (!product) {
    container.innerHTML = `
      <div class="cart-empty">
        <h2>Product Not Found</h2>
        <p>We couldn't find a product with that ID.</p>
        <a href="products.html">Browse Products
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>
      </div>
    `;
    return;
  }

  // Update the page title
  document.title = `${product.name} — RIPPED`;

  // Determine badge
  let badgeHTML = '';
  if (product.badge) {
    const badgeClass = product.badge === 'NEW' ? 'detail-badge new' : 'detail-badge';
    badgeHTML = `<span class="${badgeClass}">${product.badge}</span>`;
  }

  // Step 3: Build the product detail HTML
  container.innerHTML = `
    <div class="product-detail-layout">
      <!-- LEFT: Product Image -->
      <div class="detail-image-wrapper">
        <img src="${product.image}" alt="${product.name}" id="detailImage">
      </div>

      <!-- RIGHT: Product Info -->
      <div class="detail-info">
        ${badgeHTML}

        <!-- Urgency Offers -->
        <div class="detail-offers">
          <span class="offer-badge fire">🔥 20% OFF Today</span>
          <span class="offer-badge lightning">⚡ Limited Stock</span>
        </div>

        <h1 class="detail-name">${product.name}</h1>
        <p class="detail-price">$${product.price.toFixed(2)}</p>

        <p class="detail-description">${product.description}</p>

        <!-- Star Rating -->
        <div class="detail-rating">
          <span class="detail-stars">★★★★★</span>
          <span class="detail-rating-count">(128 reviews)</span>
        </div>

        <!-- Size Selection -->
        <div class="size-selector">
          <h4>Select Size:</h4>
          <div class="size-options">
            <button class="size-btn" data-size="S" onclick="selectSize('S')">S</button>
            <button class="size-btn active" data-size="M" onclick="selectSize('M')">M</button>
            <button class="size-btn" data-size="L" onclick="selectSize('L')">L</button>
            <button class="size-btn" data-size="XL" onclick="selectSize('XL')">XL</button>
          </div>
        </div>

        <!-- Add to Cart Button -->
        <button class="detail-add-to-cart" id="detailAddToCart" onclick="handleDetailAddToCart()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="21" r="1"></circle>
            <circle cx="20" cy="21" r="1"></circle>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
          </svg>
          Add to Cart
        </button>

        <!-- Trust Mini Badges (inline) -->
        <div class="detail-trust-row">
          <span>💰 Cash on Delivery</span>
          <span>🔄 Free Returns</span>
          <span>🔒 Secure Payment</span>
        </div>
      </div>
    </div>
  `;

  // Store current product for the Add to Cart handler
  window.currentDetailProduct = product;
}

/**
 * Handle size button click on product detail page.
 */
function selectSize(size) {
  selectedSize = size;

  // Update active button visually
  document.querySelectorAll('.size-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.size === size) {
      btn.classList.add('active');
    }
  });
}

/**
 * Handle "Add to Cart" on the product detail page.
 * Uses the selected size.
 */
function handleDetailAddToCart() {
  if (!window.currentDetailProduct) return;

  const product = {
    ...window.currentDetailProduct,
    size: selectedSize
  };

  addToCart(product);
}

// ──────────────────────────────────────────────
// CART PAGE RENDERING
// ──────────────────────────────────────────────

/**
 * Render the entire cart page (items list + summary).
 */
function renderCartPage() {
  const container = document.getElementById('cartContainer');
  if (!container) return;

  const cart = getCart();

  // If cart is empty, show empty state
  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="9" cy="21" r="1"></circle>
          <circle cx="20" cy="21" r="1"></circle>
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
        </svg>
        <h2>Your Cart Is Empty</h2>
        <p>Looks like you haven't added any gear yet.</p>
        <a href="products.html">
          Browse Products
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>
      </div>
    `;
    return;
  }

  // Calculate totals
  const subtotal = getCartTotal();
  const shipping = subtotal > 100 ? 0 : 9.99;
  const total = subtotal + shipping;

  // Build cart items HTML
  let itemsHTML = '';
  cart.forEach(item => {
    // Show size if available
    const sizeLabel = item.size ? ` — Size: ${item.size}` : '';

    itemsHTML += `
      <div class="cart-item" id="cart-item-${item._id}-${item.size || 'default'}">
        <div class="cart-item-image">
          <img src="${item.image}" alt="${item.name}">
        </div>
        <div class="cart-item-details">
          <h3 class="cart-item-name">${item.name}</h3>
          <p class="cart-item-price">$${item.price.toFixed(2)}${sizeLabel}</p>
        </div>
        <div class="quantity-controls">
          <button class="qty-btn" onclick="handleQuantityChange('${item._id}', '${item.size || 'M'}', ${item.quantity - 1})">−</button>
          <span class="qty-value">${item.quantity}</span>
          <button class="qty-btn" onclick="handleQuantityChange('${item._id}', '${item.size || 'M'}', ${item.quantity + 1})">+</button>
        </div>
        <button class="remove-btn" onclick="handleRemoveItem('${item._id}', '${item.size || 'M'}')" title="Remove item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;
  });

  // Build the full cart layout
  container.innerHTML = `
    <div class="cart-layout">
      <div class="cart-items-wrapper">
        <h2>Shopping Cart (${getCartCount()} items)</h2>
        ${itemsHTML}
      </div>
      <div class="cart-summary">
        <h3>Order Summary</h3>
        <div class="summary-row">
          <span class="label">Subtotal</span>
          <span class="value">$${subtotal.toFixed(2)}</span>
        </div>
        <div class="summary-row">
          <span class="label">Shipping</span>
          <span class="value">${shipping === 0 ? 'FREE' : '$' + shipping.toFixed(2)}</span>
        </div>
        <div class="summary-row total">
          <span class="label">Total</span>
          <span class="value">$${total.toFixed(2)}</span>
        </div>
        <a href="checkout.html" class="checkout-btn" id="checkoutBtn">
          Proceed to Checkout
        </a>
        <p style="text-align: center; font-size: 0.75rem; color: #666; margin-top: 12px;">
          ${shipping > 0 ? 'Free shipping on orders over $100' : '🎉 You qualify for free shipping!'}
        </p>
      </div>
    </div>
  `;
}

// ──────────────────────────────────────────────
// CHECKOUT PAGE
// ──────────────────────────────────────────────

/**
 * Render the checkout page with order form and cart summary.
 */
function renderCheckoutPage() {
  const container = document.getElementById('checkoutContainer');
  if (!container) return;

  const cart = getCart();

  // If cart is empty, redirect to cart page
  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <h2>Your Cart Is Empty</h2>
        <p>Add some items before checking out.</p>
        <a href="products.html">
          Browse Products
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </a>
      </div>
    `;
    return;
  }

  // Calculate totals
  const subtotal = getCartTotal();
  const shipping = subtotal > 100 ? 0 : 9.99;
  const discountFraction = appliedPromo ? appliedPromo.discount : 0;
  const discountAmount = subtotal * discountFraction;
  const total = subtotal - discountAmount + shipping;

  // Build order items summary
  let itemsSummaryHTML = '';
  cart.forEach(item => {
    const sizeLabel = item.size ? ` (${item.size})` : '';
    itemsSummaryHTML += `
      <div class="checkout-item">
        <div class="checkout-item-image">
          <img src="${item.image}" alt="${item.name}">
        </div>
        <div class="checkout-item-info">
          <h4>${item.name}${sizeLabel}</h4>
          <p>Qty: ${item.quantity} × $${item.price.toFixed(2)}</p>
        </div>
        <div class="checkout-item-total">
          $${(item.price * item.quantity).toFixed(2)}
        </div>
      </div>
    `;
  });

  // Build promo code applied badge or empty string
  const promoAppliedHTML = appliedPromo ? `
    <div class="promo-applied">
      <span>✅ Code <strong>${appliedPromo.code}</strong> applied — ${Math.round(appliedPromo.discount * 100)}% off</span>
      <button type="button" class="promo-remove-btn" onclick="handleRemovePromo()">✕</button>
    </div>
  ` : '';

  // Build discount row for the summary
  const discountRowHTML = appliedPromo ? `
    <div class="summary-row discount">
      <span class="label">Discount (${appliedPromo.code})</span>
      <span class="value">−$${discountAmount.toFixed(2)}</span>
    </div>
  ` : '';

  container.innerHTML = `
    <h1 class="checkout-title">Checkout</h1>
    <div class="checkout-layout">
      <!-- LEFT: Customer Info Form -->
      <div class="checkout-form-wrapper">
        <h3>Shipping Information</h3>
        <form id="checkoutForm" onsubmit="handlePlaceOrder(event)">
          <div class="form-group">
            <label for="customerName">Full Name</label>
            <input type="text" id="customerName" name="name" placeholder="Enter your full name" required>
          </div>
          <div class="form-group">
            <label for="customerPhone">Phone Number</label>
            <input type="tel" id="customerPhone" name="phone" placeholder="Enter your phone number" required>
          </div>
          <div class="form-group">
            <label for="customerAddress">Delivery Address</label>
            <textarea id="customerAddress" name="address" placeholder="Enter your full address" rows="3" required></textarea>
          </div>

          <!-- Promo Code -->
          <div class="promo-section">
            <label for="promoCodeInput">Promo Code</label>
            <div class="promo-input-row">
              <input type="text" id="promoCodeInput" placeholder="Enter code" ${appliedPromo ? 'disabled' : ''}>
              <button type="button" class="promo-apply-btn" id="promoApplyBtn" onclick="handleApplyPromo()" ${appliedPromo ? 'disabled' : ''}>Apply</button>
            </div>
            <div id="promoMessage"></div>
            ${promoAppliedHTML}
          </div>

          <button type="submit" class="place-order-btn" id="placeOrderBtn">
            🛒 Place Order — $${total.toFixed(2)}
          </button>
        </form>
      </div>

      <!-- RIGHT: Order Summary -->
      <div class="checkout-summary">
        <h3>Order Summary</h3>
        <div class="checkout-items-list">
          ${itemsSummaryHTML}
        </div>
        <div class="summary-row">
          <span class="label">Subtotal</span>
          <span class="value">$${subtotal.toFixed(2)}</span>
        </div>
        ${discountRowHTML}
        <div class="summary-row">
          <span class="label">Shipping</span>
          <span class="value">${shipping === 0 ? 'FREE' : '$' + shipping.toFixed(2)}</span>
        </div>
        <div class="summary-row total">
          <span class="label">Total</span>
          <span class="value">$${total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Handle "Apply" promo code button click.
 */
function handleApplyPromo() {
  const input = document.getElementById('promoCodeInput');
  const msgEl = document.getElementById('promoMessage');
  const code = input.value.trim().toUpperCase();

  if (!code) {
    msgEl.innerHTML = '<span class="promo-error">Please enter a code</span>';
    return;
  }

  if (PROMO_CODES.hasOwnProperty(code)) {
    // Valid code — store and re-render
    appliedPromo = { code: code, discount: PROMO_CODES[code] };
    showToast(`🎉 Promo ${code} applied!`);
    renderCheckoutPage();
  } else {
    // Invalid code
    msgEl.innerHTML = '<span class="promo-error">Invalid promo code</span>';
    input.classList.add('promo-input-error');
    setTimeout(() => input.classList.remove('promo-input-error'), 1500);
  }
}

/**
 * Remove the currently applied promo code.
 */
function handleRemovePromo() {
  appliedPromo = null;
  showToast('Promo code removed');
  renderCheckoutPage();
}

/**
 * Handle the "Place Order" form submission.
 * Builds a formatted WhatsApp message and opens wa.me to send the order.
 */
function handlePlaceOrder(event) {
  // Prevent the form from doing a normal page refresh
  event.preventDefault();

  const cart = getCart();
  if (cart.length === 0) return;

  // Get customer info from form
  const name = document.getElementById('customerName').value.trim();
  const phone = document.getElementById('customerPhone').value.trim();
  const address = document.getElementById('customerAddress').value.trim();

  // Simple validation
  if (!name || !phone || !address) {
    showToast('Please fill in all fields');
    return;
  }

  // Disable button while processing
  const btn = document.getElementById('placeOrderBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Opening WhatsApp...';

  // Calculate totals
  const subtotal = getCartTotal();
  const shipping = subtotal > 100 ? 0 : 9.99;
  const discountFraction = appliedPromo ? appliedPromo.discount : 0;
  const discountAmount = subtotal * discountFraction;
  const total = subtotal - discountAmount + shipping;
  const shippingLabel = shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`;

  // Build itemized list
  const itemLines = cart.map(item => {
    const size = item.size || 'M';
    const lineTotal = (item.price * item.quantity).toFixed(2);
    return `- ${item.name} (Size: ${size}) × ${item.quantity} — $${lineTotal}`;
  }).join('\n');

  // Build discount line for the message (only if promo applied)
  const discountLine = appliedPromo
    ? `\n🏷️ Discount (${appliedPromo.code} — ${Math.round(appliedPromo.discount * 100)}%): −$${discountAmount.toFixed(2)}`
    : '';

  // Build the formatted WhatsApp message
  const message =
    `🛒 NEW ORDER — RIPPED
━━━━━━━━━━━━━━━━━━
👤 Name: ${name}
📞 Phone: ${phone}
📍 Address: ${address}
━━━━━━━━━━━━━━━━━━
🧾 Items:
${itemLines}
━━━━━━━━━━━━━━━━━━
📦 Subtotal: $${subtotal.toFixed(2)}${discountLine}
🚚 Shipping: ${shippingLabel}
💰 Total: $${total.toFixed(2)}`;

  // Encode and open WhatsApp
  const encodedMessage = encodeURIComponent(message);
  window.open(`https://wa.me/201019156507?text=${encodedMessage}`, '_blank');

  // Save order to Supabase database
  saveOrderToSupabase(cart, name, phone, address, total);

  // Clear cart and show success screen
  handleOrderSuccess();
}

// ──────────────────────────────────────────────
// ORDER LOGGING (Supabase Database)
// ──────────────────────────────────────────────

/**
 * Save order data to Supabase.
 * Inserts rows directly into your cloud database via REST API.
 * Each cart item becomes one row.
 *
 * Columns: order_date | customer_name | phone | address | product_name | size | qty | unit_price | item_total | order_total
 */
function saveOrderToSupabase(cart, customerName, phone, address, orderTotal) {
  // Guard: skip if Supabase isn't configured yet
  if (!SUPABASE_URL || SUPABASE_URL === 'PASTE_YOUR_SUPABASE_URL_HERE') {
    console.warn('Supabase not configured — skipping order logging.');
    return;
  }

  const orderDate = new Date().toLocaleString();

  // Build one row per cart item
  const rows = cart.map(item => {
    const size = item.size || 'M';
    const qty = item.quantity;
    const unitPrice = item.price;
    const itemTotal = unitPrice * qty;

    return {
      order_date: orderDate,
      customer_name: customerName,
      phone: phone,
      address: address,
      product_name: item.name,
      size: size,
      qty: qty,
      unit_price: unitPrice,
      item_total: itemTotal,
      order_total: orderTotal
    };
  });

  // POST to Supabase REST API
  fetch(`${SUPABASE_URL}/rest/v1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    },
    body: JSON.stringify(rows)
  })
    .then(res => {
      if (res.ok) {
        console.log(`✅ Order saved to Supabase (${rows.length} items)`);
      } else {
        res.text().then(t => console.error('❌ Supabase error:', t));
      }
    })
    .catch(err => console.error('❌ Failed to save order:', err));
}

/**
 * Show order success message and clear cart.
 */
function handleOrderSuccess() {
  // Clear the cart and promo
  localStorage.removeItem('ripped_cart');
  appliedPromo = null;
  updateCartBadge();

  // Show success UI
  const container = document.getElementById('checkoutContainer');
  container.innerHTML = `
    <div class="order-success">
      <div class="success-icon">✅</div>
      <h2>Order Sent via WhatsApp!</h2>
      <p>Your order has been sent to our team. Please complete the message in the WhatsApp tab that just opened.</p>
      <p class="success-note">We'll confirm your order and delivery details shortly.</p>
      <a href="index.html" class="hero-btn" style="margin-top: 24px;">
        Continue Shopping
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12h14M12 5l7 7-7 7"/>
        </svg>
      </a>
    </div>
  `;

  showToast('🎉 Order sent via WhatsApp!');
}

// ──────────────────────────────────────────────
// EVENT HANDLERS
// ──────────────────────────────────────────────

// Store all products in memory so we can look them up when adding to cart
let allProducts = [];

/**
 * Handle "Add to Cart" button click from product cards.
 */
function handleAddToCart(productId) {
  const product = allProducts.find(p => p._id === productId);
  if (product) {
    addToCart(product);
  }
}

/**
 * Handle quantity change in the cart page.
 */
function handleQuantityChange(productId, size, newQuantity) {
  updateQuantity(productId, size, newQuantity);
  renderCartPage(); // Re-render cart page
}

/**
 * Handle remove item from cart.
 */
function handleRemoveItem(productId, size) {
  removeFromCart(productId, size);
  renderCartPage(); // Re-render cart page
  showToast('Item removed from cart');
}

/**
 * Handle checkout / place order button (old — now redirects to checkout page).
 */
function handleCheckout() {
  window.location.href = 'checkout.html';
}

// ──────────────────────────────────────────────
// MOBILE MENU TOGGLE
// ──────────────────────────────────────────────

function setupMobileMenu() {
  const toggle = document.getElementById('menuToggle');
  const navLinks = document.getElementById('navLinks');

  if (toggle && navLinks) {
    toggle.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });

    // Close menu when a link is clicked
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('open');
      });
    });
  }
}

// ──────────────────────────────────────────────
// PAGE INITIALIZATION
// ──────────────────────────────────────────────

/**
 * Main initialization function.
 * Determines which page we're on and sets up accordingly.
 */
async function init() {
  // Always update the cart badge on every page
  updateCartBadge();

  // Setup mobile menu
  setupMobileMenu();

  // Detect which page we're on
  const path = window.location.pathname;

  // ── Homepage ──
  if (path.endsWith('index.html') || path.endsWith('/') || path === '') {
    // Fetch products and show first 4 as "featured"
    allProducts = await fetchProducts();
    const featured = allProducts.slice(0, 4);
    renderProducts('featuredGrid', featured);
  }

  // ── Products Page ──
  if (path.endsWith('products.html')) {
    allProducts = await fetchProducts();
    renderProducts('allProductsGrid', allProducts);
  }

  // ── Cart Page ──
  if (path.endsWith('cart.html')) {
    // We need all products info to display cart items
    allProducts = await fetchProducts();
    renderCartPage();
  }

  // ── Product Detail Page ──
  if (path.endsWith('product.html')) {
    allProducts = await fetchProducts();
    renderProductDetail();
  }

  // ── Checkout Page ──
  if (path.endsWith('checkout.html')) {
    renderCheckoutPage();
  }
}

// Run initialization when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', init);
