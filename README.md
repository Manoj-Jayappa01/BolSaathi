# Zaveri: Online Imitation Jewellery Shopping Platform

<p align="center">
  <strong>Luxury-Minimalist Pan-India Imitation Jewellery Storefront (Android / Jetpack Compose) + Synchronized Web Seller Console + Firebase Backend</strong>
</p>

<p align="center">
  <img src="app/src/main/res/drawable/img_necklace_choker.jpg" alt="Zaveri Rajwada Kundan Pearl Choker" width="210" />
  <img src="app/src/main/res/drawable/img_earrings_jhumka_main.jpg" alt="Zaveri Peacock Meenakari Jhumka" width="210" />
  <img src="app/src/main/res/drawable/img_bangles_duo.jpg" alt="Zaveri Temple & Polki Kadas" width="210" />
  <img src="app/src/main/res/drawable/img_ring_emerald_main.jpg" alt="Zaveri Emerald Polki Statement Ring" width="210" />
</p>

---

## 📋 Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Proposed Solution](#3-proposed-solution)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [Application Architecture](#6-application-architecture)
7. [Screenshots](#7-screenshots)
8. [Live Demo](#8-live-demo)
9. [Android Application (APK)](#9-android-application-apk)
10. [Installation Instructions](#10-installation-instructions)
11. [Firebase Configuration](#11-firebase-configuration)
12. [Payment Gateway (Razorpay Setup)](#12-payment-gateway-razorpay-setup)
13. [Database Structure](#13-database-structure)
14. [Admin Dashboard](#14-admin-dashboard)
15. [Future Enhancements](#15-future-enhancements)
16. [Team Members](#16-team-members)
17. [Hackathon Submission](#17-hackathon-submission)

---

## 1. Project Overview

**Zaveri** (`com.aistudio.zaverijewels.mrkvtp`) is a pan-India imitation and heritage jewelry shopping platform designed for both retail and B2B/bulk buyers (via configurable **Minimum Order Quantity — MOQ**) alongside a dedicated **Web Admin & Inventory Console** (`zaveri-admin.html`).

The platform consists of three synchronized components:
- **Customer Android App (Kotlin + Jetpack Compose + Material 3):** High-contrast luxury storefront featuring dark/light themes, real-time Firestore catalog updates, wishlist, shopping bag with MOQ/stock enforcement, profile autofill checkout, Cash on Delivery (COD), and 5-stage live order tracking.
- **Web Admin & Seller Console (`zaveri-admin.html`):** Standalone browser-based dashboard allowing sellers to self-register, seed demo inventory in one click, manage MOQ/stock/pricing/images, monitor customer accounts, and advance order fulfillment stages in real time.
- **Firebase Cloud Backend:** Firebase Authentication (Email/Password) and Cloud Firestore governed by strict zero-trust security rules (`firestore.rules`).

---

## 2. Problem Statement

India's imitation and fashion jewelry market relies heavily on fragmented WhatsApp catalogs, PDFs, and manual spreadsheets, creating friction on both sides:

- **For Shoppers & Boutique Resellers:** Difficult product discovery, unclear plating/material specifications, inconsistent Minimum Order Quantity (MOQ) rules, repeated address entry, and lack of transparent shipment tracking.
- **For Jewelry Artisans & Sellers:** No lightweight, unified tool to publish updated prices, stock counts, multiple high-resolution product photos, and order status updates directly to a customer mobile app without heavy backend infrastructure.

---

## 3. Proposed Solution

**Zaveri** bridges mobile shoppers and jewelry sellers through a real-time shared Firestore backend:

1. **Mobile-First Customer Discovery:** Clean Material Design 3 storefront organized into four signature categories (**Necklaces**, **Earrings**, **Bangles**, **Rings**) with responsive 2-column horizontal carousels, full search/category filtering, high-contrast dark & light modes, and detailed artisan specifications.
2. **Real-Time Inventory & MOQ Enforcement:** Every product enforces seller-configured **MOQ (`1–100`)**, **available stock (`inventoryCount`)**, and **`inStock` / `active`** visibility flags across product detail, wishlist, cart, and checkout screens.
3. **Self-Service Seller Operations:** Sellers sign up directly via `zaveri-admin.html`, populate the initial 12-item catalog with a single click, upload or link up to 6 product images, and update live order tracking stages (`Confirmed` → `Delivered`) that reflect instantly on customers' phones.

---

## 4. Key Features

### 🛍️ Customer-Facing Features (Android App)
- **Curated Storefront:** Search bar, category filter chips, editorial festive hero banner, pan-India trust highlights, and responsive 2-up horizontal product carousels.
- **Rich Product Detail Page:** Swipeable multi-image gallery, discount badge, star ratings & verified buyer reviews, material/plating/stone/weight specifications, brand heritage promise, and real-time MOQ/stock validation.
- **Wishlist & Shopping Bag:** Persistent Firestore-synced wishlist and cart (`users/{uid}/wishlist` and `users/{uid}/cart`) with MOQ-aware quantity steppers, stock caps, and automatic free insured shipping calculation (free at ₹999+, flat ₹79 below).
- **Fast Pan-India Checkout:** Delivery form with 1-tap **Autofill from My Profile** (name, 10-digit Indian mobile, email, address, city, state, 6-digit PIN code, and delivery note).
- **Payments & Order Tracking:** Cash on Delivery (COD) checkout live end-to-end (`UPI / Cards / NetBanking` placeholder displayed as *"Coming Soon"*), immediately transitioning to a **5-stage live order tracker**.
- **Customer Profile & Theme Toggle:** Email/Password Sign Up, Sign In, Edit Profile, Sign Out, My Orders history, jewelry care/policy modals, and a **Dark / Light Mode Switch** in Settings.

### 🛠️ Admin & Seller-Facing Features (`zaveri-admin.html`)
- **Self-Service Seller Onboarding:** Dedicated Seller Sign Up & Sign In tabs creating verified records in `/admins/{uid}` with `role: "SELLER"`.
- **One-Click Demo Catalog Sync:** Instantly seeds all 12 curated demo jewelry products into Cloud Firestore.
- **Full Product & Inventory CRUD:** Edit prices, MRP, category, badges, descriptions, artisan specifications, **MOQ**, **inventory count**, `inStock`, and `active` status.
- **Multi-Image Management:** Add up to 6 images per product via external HTTPS URLs or direct local file upload with client-side `<canvas>` JPEG compression.
- **Order Fulfillment Pipeline:** View customer shipping/contact info and update each order's active stage (`0–4`) and estimated delivery label.
- **Customer Directory & Theme Support:** View registered customer profiles and toggle between Warm Ivory Light and Obsidian Dark modes.

---

## 5. Technology Stack

| Layer | Technologies Actually Used | Notes / Status |
| :--- | :--- | :--- |
| **Android UI** | Kotlin (`2.4.21`), Jetpack Compose (BOM `2024.09.00`), Material Design 3 | Adaptive layouts (`BoxWithConstraints`, Navigation Bar / Navigation Rail) |
| **Navigation & State** | Navigation Compose (`2.8.9`), Lifecycle `ViewModel` & `StateFlow` | Reactive MVVM architecture |
| **Image Loading** | Coil Compose (`2.7.0`) + Base64 Bitmap decoding + bundled Drawables | Supports HTTPS URLs, compressed `data:image/*`, and offline fallbacks |
| **Android Build** | Gradle Kotlin DSL, AGP `9.1.1`, `compileSdk 36`, `minSdk 24`, `targetSdk 36` | Secrets Gradle Plugin (`2.0.1`), Google Services (`4.5.0`) |
| **Backend & Auth** | Firebase BOM (`35.1.0`), Firebase Authentication (Email/Password), Cloud Firestore | Real-time `snapshots()` listeners |
| **Security & Rules Testing** | `firestore.rules`, `@firebase/rules-unit-testing`, Node.js (`node --test`) | 6/6 rules test suites in `firestore.test.js` |
| **Web Admin Console** | HTML5, CSS3, Vanilla ES Module JS, Firebase Web SDK (`11.0.2`), HTML5 Canvas | Single portable file: `zaveri-admin.html` |
| **Payment Gateway** | Cash on Delivery (`CASH_ON_DELIVERY`) | Razorpay SDK integration is **`TODO`** (`UPI_ONLINE` marked *"Coming Soon"* in UI) |

---

## 6. Application Architecture

```text
┌────────────────────────────────────┐        ┌────────────────────────────────────┐
│     Customer Android App           │        │   Web Seller / Admin Console       │
│  (Kotlin • Jetpack Compose • M3)   │        │  (zaveri-admin.html • Vanilla JS)  │
│                                    │        │                                    │
│  • UI Screens (Home, Detail, Cart, │        │  • Seller Sign Up / Sign In        │
│    Checkout, Payment, Tracking)    │        │  • 1-Click Catalog Seed & CRUD     │
│  • StoreViewModel (StateFlow)      │        │  • MOQ, Stock & Canvas Image Upload│
│  • StoreRepository (Coroutines)    │        │  • Order Fulfillment Updater       │
└─────────────────┬──────────────────┘        └─────────────────┬──────────────────┘
                  │                                             │
                  │   Firebase Android SDK                      │   Firebase Web SDK v11.0.2
                  └──────────────────────┬──────────────────────┘
                                         ▼
              ┌────────────────────────────────────────────────────┐
              │              Firebase Cloud Backend                │
              │                                                    │
              │  • Firebase Authentication (Email / Password)      │
              │  • Cloud Firestore (Real-time Sync + Persistence)  │
              │  • Zero-Trust Security Rules (firestore.rules)     │
              └────────────────────────────────────────────────────┘
                                         │
                                         ▼
              ┌────────────────────────────────────────────────────┐
              │             Payment Layer (Current + Planned)      │
              │                                                    │
              │  • Active: Cash on Delivery (CASH_ON_DELIVERY)     │
              │  • Planned (TODO): Razorpay Checkout SDK + Verify  │
              └────────────────────────────────────────────────────┘
```

### Architecture Breakdown
- **Frontend (`app/src/main/java/com/example/`):** Structured using MVVM. `MainActivity.kt` hosts adaptive Material 3 navigation (`NavigationBar` on phones, `NavigationRail` on tablets). `StoreViewModel.kt` exposes a single immutable `StoreUiState` `StateFlow`, while `StoreRepository.kt` handles Firebase Auth state and real-time Firestore streams (`observeCatalogProducts`, wishlist, cart, profile, orders) with bundled offline demo fallback (`CatalogData.kt`).
- **Backend & Security (`firestore.rules`, `firebase-blueprint.json`):** Enforces default-deny security, UID ownership checks on customer profiles/wishlists/carts/orders, seller role verification via `/admins/{uid}`, strict field/type bounds (e.g., MOQ `1–100`, inventory `0–100000`, max 6 images), and immutable timestamps.
- **Admin Web Console (`zaveri-admin.html`):** Connects directly to the same Firebase Authentication and Cloud Firestore project using modular Firebase Web SDK v11.0.2 over HTTPS.
- **Payment Integration (`PaymentScreen.kt`, `JewelryModels.kt`):** Currently supports Cash on Delivery (`PaymentMethod.CASH_ON_DELIVERY`). Digital payment (`PaymentMethod.UPI_ONLINE`) is intentionally gated as *"Coming Soon"* pending Razorpay SDK integration (`TODO`).

---

## 7. Screenshots

Application screenshots are organized inside the [`screenshots/`](screenshots/) directory:

- [`screenshots/android/`](screenshots/android/) — Customer Android app captures
- [`screenshots/admin/`](screenshots/admin/) — Web Admin Console captures
- [`screenshots/README.md`](screenshots/README.md) — Capture instructions & naming checklist

### Bundled Product Photography Preview (Included in Repository)

| Bridal Kundan Choker | Meenakari Jhumka | Temple & Polki Kadas | Emerald Polki Ring |
| :---: | :---: | :---: | :---: |
| <img src="app/src/main/res/drawable/img_necklace_choker.jpg" width="160" alt="Necklace" /> | <img src="app/src/main/res/drawable/img_earrings_jhumka_main.jpg" width="160" alt="Earrings" /> | <img src="app/src/main/res/drawable/img_bangles_duo.jpg" width="160" alt="Bangles" /> | <img src="app/src/main/res/drawable/img_ring_emerald_main.jpg" width="160" alt="Rings" /> |

### Screen Captures Checklist (`TODO`)

> **Note:** Real emulator/browser UI screenshots have not yet been captured in this headless build environment. Add captures to the paths below before final submission (see [`screenshots/README.md`](screenshots/README.md)).

| Component | Screen / View | Target File Path | Status |
| :--- | :--- | :--- | :--- |
| Android App | Home Storefront (Dark Mode, 2-up Carousels) | `screenshots/android/01-home-dark.png` | `TODO` |
| Android App | Home Storefront (Light Mode) | `screenshots/android/02-home-light.png` | `TODO` |
| Android App | Product Detail, Gallery, Specs & Reviews | `screenshots/android/03-product-detail.png` | `TODO` |
| Android App | Wishlist & Shopping Bag (Cart) | `screenshots/android/04-wishlist-cart.png` | `TODO` |
| Android App | Checkout Form & COD Payment Screen | `screenshots/android/05-checkout-payment.png` | `TODO` |
| Android App | 5-Stage Order Tracking Screen | `screenshots/android/06-order-tracking.png` | `TODO` |
| Android App | Settings, Profile & Dark Mode Switch | `screenshots/android/07-settings-auth.png` | `TODO` |
| Web Admin | Seller Sign In / Sign Up & Dashboard Overview | `screenshots/admin/01-seller-console.png` | `TODO` |
| Web Admin | Product Editor (MOQ, Stock & Image Upload) | `screenshots/admin/02-product-editor.png` | `TODO` |
| Web Admin | Order Fulfillment Stage Manager | `screenshots/admin/03-orders-management.png` | `TODO` |

---

## 8. Live Demo

| Resource | URL / Access Method | Status |
| :--- | :--- | :--- |
| **Public Website URL (Admin Console)** | `TODO: Deploy zaveri-admin.html (Firebase Hosting / GitHub Pages / Netlify) and paste live URL here` | `TODO` |
| **Local Web Console Access** | Open `zaveri-admin.html` directly in Chrome, Edge, or Firefox (or serve via HTTP server) | Available |
| **Demo Walkthrough Video** | `TODO: Add YouTube / Loom / Google Drive demo video link` | `TODO` |

---

## 9. Android Application (APK)

- **Application ID / Package Name:** `com.aistudio.zaverijewels.mrkvtp`
- **Minimum Android Version:** Android 7.0 (`minSdk 24`)
- **Target / Compile SDK:** Android 16 (`compileSdk 36`, `targetSdk 36`)
- **Local Debug APK Path:** `.build-outputs/app-debug.apk` (gitignored; generated locally via `gradle :app:assembleDebug`)
- **Public APK Download Link:** `TODO: Upload signed APK to GitHub Releases and add the release download link here`

---

## 10. Installation Instructions

### Prerequisites
- Android Studio (Meerkat / Narwhal or newer) or JDK 17+ with Android SDK 36 & Gradle
- Node.js 20+ and Firebase CLI (only needed for running Firestore security rule tests)
- A Firebase project with **Email/Password Authentication** and **Cloud Firestore** enabled

### 1. Clone the Repository
```bash
git clone <TODO_YOUR_GITHUB_REPO_URL>
cd zaveri
```

### 2. Add Firebase Configuration
```bash
cp app/google-services.example.json app/google-services.json
# Replace placeholder values in app/google-services.json with your real Firebase Android config
```

### 3. Build & Run the Android App
- Open the project in **Android Studio**, select an emulator or physical Android device (`API 24+`), and click **Run**, **or** build from the command line:
```bash
gradle :app:assembleDebug
```

### 4. Run Unit & Security Rules Tests
```bash
# Android JVM unit tests (catalog, MOQ/inventory rules, wishlist/cart/COD flow)
gradle :app:testDebugUnitTest --tests "com.example.ExampleUnitTest"

# Firestore security rules emulator tests (requires Firestore Emulator running on 127.0.0.1:8085)
node --test firestore.test.js
```

### 5. Launch the Web Admin Console
- Open `zaveri-admin.html` directly in any modern browser, or serve locally:
```bash
python3 -m http.server 8080
# Visit http://localhost:8080/zaveri-admin.html
```
- Click **Seller Sign Up**, create a seller account, and press **Sync All Demo Products** to populate Firestore.

---

## 11. Firebase Configuration

To connect your own Firebase project without exposing private credentials in Git:

1. **Create a Firebase Project** in the [Firebase Console](https://console.firebase.google.com/).
2. **Enable Authentication:** Go to **Build → Authentication → Sign-in method** and enable **Email/Password**.
3. **Create Cloud Firestore:** Go to **Build → Firestore Database** and create the `(default)` database.
4. **Configure the Android App:**
   - Register an Android app with package name `com.aistudio.zaverijewels.mrkvtp`.
   - Download `google-services.json` and place it at `app/google-services.json` (**do not commit this file** — it is listed in `.gitignore`, and a safe redacted template is provided at `app/google-services.example.json`).
5. **Deploy Security Rules:**
   ```bash
   firebase deploy --only firestore:rules
   ```
   (Rules are defined in `firestore.rules`.)
6. **Configure the Web Admin Console:**
   - Register a Web App in your Firebase project and update the `FIREBASE_CONFIG` object inside `zaveri-admin.html` with your project's public web config (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
7. **Secrets & Environment Variables:**
   - Do **not** hardcode private server keys, Razorpay Key Secrets, or release keystore passwords in source files. Use `.env` (gitignored, modeled after `.env.example`) or CI/CD environment secrets.

---

## 12. Payment Gateway (Razorpay Setup)

### Current Implementation Status
- **Active Today:** `PaymentMethod.CASH_ON_DELIVERY` (Cash / UPI collected at doorstep) is fully functional end-to-end and persisted on `/orders/{orderId}` with server validation in `firestore.rules`.
- **Planned (`TODO`):** `PaymentMethod.UPI_ONLINE` (*"UPI / Cards / NetBanking — Launching shortly"*) is currently disabled (`isAvailable = false`) in `JewelryModels.kt` and `PaymentScreen.kt`. **Razorpay is not yet integrated.**

### Planned Razorpay Test Mode Integration (`TODO`)
When enabling online payments for production or hackathon demos:
1. **Create Razorpay Test Keys:** Generate `RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET` from the Razorpay Dashboard in **Test Mode**.
2. **Add Android Dependency:** Add `com.razorpay:checkout:<version>` to `app/build.gradle.kts` (`TODO`).
3. **Store Public Key Safely:** Place `RAZORPAY_KEY_ID` in `.env` / Secrets (loaded via `BuildConfig`, never committed). Keep `RAZORPAY_KEY_SECRET` strictly on a backend Cloud Function / server — **never inside the Android APK or HTML file**.
4. **Server-Side Order & Signature Verification (`TODO`):**
   - Backend Cloud Function creates a Razorpay Order ID and returns it to the Android app.
   - Android app launches Razorpay `Checkout.open(...)` for UPI / Cards / NetBanking in Test Mode.
   - Backend verifies the `razorpay_signature` HMAC-SHA256 before writing `paymentMethod: "RAZORPAY_ONLINE"` and `paymentStatus: "PAID"` to `/orders/{orderId}`.
5. **Update Security Rules:** Extend `isValidOrderCreate` in `firestore.rules` (`TODO`) once verified online orders are enabled.

---

## 13. Database Structure

Schema defined in [`firebase-blueprint.json`](firebase-blueprint.json) and enforced in [`firestore.rules`](firestore.rules):

| Collection / Path | Document ID | Purpose | Access Control |
| :--- | :--- | :--- | :--- |
| `/products/{productId}` | Product slug/ID | Jewelry catalog (pricing, MRP, category, MOQ `1–100`, `inventoryCount`, `inStock`, `active`, specs, brand details, up to 6 `imageUrls`) | Public read when `active == true`; Admin create/update/delete |
| `/users/{userId}` | Firebase Auth UID | Customer profile & pan-India delivery address (`fullName`, `mobileNumber`, `email`, `addressLine`, `city`, `state`, `pinCode`) | Owner read/write/delete; Admin read/list |
| `/users/{userId}/wishlist/{productId}` | Product ID | Saved customer wishlist references (`productId`, `addedAt`) | Strict owner read/create/delete |
| `/users/{userId}/cart/{productId}` | Product ID | Shopping bag items & validated quantity `1–100` (`productId`, `quantity`, `updatedAt`) | Strict owner read/create/update/delete |
| `/orders/{orderId}` | Generated Order ID | Customer COD order line items, total INR, delivery address, ETA, and tracking stage `0–4` | Authenticated owner create/read; Admin read & stage update |
| `/admins/{adminId}` | Firebase Auth UID | Seller/admin registry (`uid`, `email`, `sellerName`, `storeName`, `role: "SELLER"`, `createdAt`) | Self-get & single-time self-create (`SELLER`); Admin list |

---

## 14. Admin Dashboard

[`zaveri-admin.html`](zaveri-admin.html) provides a zero-build, single-file seller console with responsive Light & Dark themes:

- **Authentication:** Switch between **Seller Sign In** and **Seller Sign Up** (`Email`, `Password`, `Seller Name`, optional `Store / Atelier Name`). Signing up registers both Firebase Auth credentials and the corresponding `/admins/{uid}` document.
- **Demo Catalog Seeding:** New sellers can click **Sync All Demo Products** to batch-write the 12 default items (`nck_*`, `ear_*`, `bng_*`, `rng_*`) into `/products`.
- **Inventory & Pricing Controls:** Adjust selling price (`₹`), original MRP (`₹`), **MOQ**, live **Stock Count**, `In Stock` toggle, and storefront `Active` visibility.
- **Image Studio:** Attach up to **6 images** per product via HTTPS URLs or local file uploads (automatically resized & JPEG-compressed via HTML5 `<canvas>` within Firestore document limits).
- **Order Fulfillment:** Filter orders and update tracking stage (`0: Order Confirmed` → `1: Quality Check & Velvet Packaging` → `2: Dispatched` → `3: Out for Delivery` → `4: Delivered`) plus ETA text.
- **Customer Directory:** Inspect registered customer profiles and shipping cities for pan-India order support.

---

## 15. Future Enhancements

- [ ] **Razorpay Online Checkout:** Enable UPI, Cards, and NetBanking (`PaymentMethod.UPI_ONLINE`) with Cloud Functions signature verification.
- [ ] **Atomic Inventory Transactions:** Decrement `inventoryCount` server-side via Firestore Transactions / Cloud Functions upon order placement.
- [ ] **Firebase Cloud Storage Media:** Store high-resolution product galleries and customer review photos in Cloud Storage instead of inline compressed data URIs.
- [ ] **Order Push Notifications (FCM):** Notify Android customers automatically whenever a seller advances an order's fulfillment stage.
- [ ] **B2B Tiered Pricing & GST Invoices:** Bulk discount slabs above MOQ thresholds and downloadable PDF tax invoices.
- [ ] **Live Web Hosting:** Deploy `zaveri-admin.html` and a customer web storefront via Firebase Hosting.

---

## 16. Team Members

| Name | Role | Focus Area | GitHub / Contact |
| :--- | :--- | :--- | :--- |
| `TODO: Team Member 1` | `TODO: Role (e.g., Android & UI/UX Developer)` | `TODO: Responsibility` | `TODO: @github-handle` |
| `TODO: Team Member 2` | `TODO: Role (e.g., Firebase & Security Engineer)` | `TODO: Responsibility` | `TODO: @github-handle` |
| `TODO: Team Member 3` | `TODO: Role (e.g., Web Admin & Product Design)` | `TODO: Responsibility` | `TODO: @github-handle` |

---

## 17. Hackathon Submission

| Field | Details |
| :--- | :--- |
| **Project Name** | Zaveri: Online Imitation Jewellery Shopping Platform |
| **Hackathon Name** | `TODO: Enter Hackathon Name` |
| **Track / Category** | `TODO: Enter Track (e.g., Mobile App / E-Commerce / FinTech)` |
| **Submission Date** | `TODO: Enter Submission Date` |
| **Android Package ID** | `com.aistudio.zaverijewels.mrkvtp` |
| **Public Website URL** | `TODO: Add Deployed Website URL` |
| **Demo Video URL** | `TODO: Add Walkthrough Video URL` |
| **APK Download Link** | `TODO: Add GitHub Releases APK Link` |
| **Verified Checks** | Android `assembleDebug` & `:app:testDebugUnitTest` (`ExampleUnitTest`); Firestore Emulator Rules (`firestore.test.js` — 6/6 suites) |

---

<p align="center">
  Built with Kotlin, Jetpack Compose, Material Design 3, and Firebase.
</p>
