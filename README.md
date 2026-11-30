# Pausehour Website Documentation & File Architecture

## Overview
This codebase represents the cleaned, corporate-grade file structure for the Pausehour luxury day-use hospitality web application.

---

w## Directory & File Architecture

```
pausehour-website/
├── index.html                      # Main Landing & Home Page
├── README.md                       # Architecture & Documentation
│
├── assets/
│   ├── css/                        # Modular CSS Files
│   │   ├── global.css              # Typography, resets, glass effects, animations
│   │   ├── home.css                # Home hero & city card styles
│   │   ├── explore.css             # Map integration & listing card styles
│   │   ├── property.css            # Property detail view styles
│   │   ├── checkout.css            # Checkout step animation styles
│   │   ├── boarding-pass.css       # Ticket perforation & print styles
│   │   ├── bookings.css            # My Bookings dashboard styles
│   │   └── auth.css                # Login card shadow styles
│   │
│   ├── js/                         # Feature-based JavaScript Modules
│   │   ├── config/
│   │   │   └── tailwind.config.js  # Unified Tailwind theme configuration
│   │   ├── shared/
│   │   │   └── auth.js             # Shared auth helper & navbar renderer
│   │   ├── home.js                 # Landing page interactions & search widget
│   │   ├── explore.js              # Leaflet map, city boundaries, filter & sort engine
│   │   ├── property.js             # Property page sticky CTA & booking handlers
│   │   ├── checkout.js             # Multi-step checkout transitions
│   │   └── boarding-pass.js        # Ticket interaction script
│   │
│   └── images/                     # Categorized Media Assets
│       ├── logo_transparent.png
│       ├── logo_trimmed.png
│       └── cities/
│           ├── hyderabad.jpeg
│           ├── goa.jpg
│           ├── delhi.webp
│           └── mumbai.webp
│
├── pages/                          # Application Routes
│   ├── explore.html                # Explore spaces & map search
│   ├── property.html               # Space & room details, pricing, reviews
│   ├── checkout.html               # Two-step booking & payment
│   ├── boarding-pass.html          # Digital booking confirmation pass
│   ├── bookings.html               # My Bookings dashboard
│   └── login.html                  # OTP Login & authentication
│
└── docs/
    └── DESIGN_SYSTEM.md            # Brand design system tokens & guidelines
```

---

## Technical Highlights
1. **Shared Tailwind Configuration**: Concentrated in `assets/js/config/tailwind.config.js` to avoid code duplication across HTML files.
2. **Separation of Concerns**: Clean HTML markup linking to external CSS stylesheets and modular JavaScript files.
3. **Responsive Navigation**: Includes desktop sticky headers with dynamic authentication states and mobile bottom action bars.
4. **Dynamic Path Resolution**: `auth.js` detects path depth automatically to support both root (`index.html`) and sub-folder (`/pages/`) navigation smoothly.

---

## Tech Stack & Tooling

This section outlines the specific libraries, frameworks, and mock systems used to build the current iteration of the platform.

### Core Frontend
- **Languages:** HTML5, Vanilla JavaScript (ES6+), CSS3
- **Styling Framework:** TailwindCSS (loaded via CDN) utilizing custom design tokens (like the `#F57C28` PauseHour brand orange) and container queries.
- **Typography & Icons:** 
  - Google Fonts: **Inter** (Primary UI font) & **Playfair Display** (Headings/Hero text).
  - Icons: **Google Material Symbols** (Outlined).

### Search Engine ("Where" Section)
- **Current Integration:** The "Where" destination search and autocomplete is currently powered by a **local, hardcoded JavaScript array** (`indianDestinations`). 
- **Tool Used:** Vanilla JavaScript array filtering. There is currently **no external Geocoding API** (e.g., Google Places API or Mapbox) integrated for live city searching.

### Interactive Maps (Explore Page)
- **Map Engine:** **Leaflet.js** (v1.9.4) – A lightweight, open-source JavaScript library for mobile-friendly interactive maps.
- **Map Tile Provider:** **CARTO (Voyager Base Map)** – Used specifically for its clean, premium, and uncluttered aesthetic that perfectly matches the PauseHour brand, replacing standard noisy Google Maps tiles.
- **Map Data:** Property pins are generated on the frontend using local mock arrays (`mockProperties`) with hardcoded lat/lng coordinates.

### State & Authentication
- **Data Persistence:** The **Browser LocalStorage API** is used extensively to mock backend behavior. It stores authentication state (`isLoggedIn`), user profiles, saved favorites, and upcoming bookings so the app functions seamlessly across page reloads without a real database.
