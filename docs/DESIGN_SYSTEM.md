---
name: Luminous Sanctuary
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae7e7'
  surface-container-highest: '#e5e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#3e494a'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0ef'
  outline: '#6f797a'
  outline-variant: '#bec8ca'
  surface-tint: '#006972'
  primary: '#00535b'
  on-primary: '#ffffff'
  primary-container: '#006d77'
  on-primary-container: '#9becf7'
  inverse-primary: '#82d3de'
  secondary: '#236863'
  on-secondary: '#ffffff'
  secondary-container: '#a9ece5'
  on-secondary-container: '#286d67'
  tertiary: '#713d10'
  on-tertiary: '#ffffff'
  tertiary-container: '#8e5426'
  on-tertiary-container: '#ffd7bd'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#9ff0fb'
  primary-fixed-dim: '#82d3de'
  on-primary-fixed: '#001f23'
  on-primary-fixed-variant: '#004f56'
  secondary-fixed: '#acefe7'
  secondary-fixed-dim: '#90d3cb'
  on-secondary-fixed: '#00201e'
  on-secondary-fixed-variant: '#00504b'
  tertiary-fixed: '#ffdcc5'
  tertiary-fixed-dim: '#ffb783'
  on-tertiary-fixed: '#301400'
  on-tertiary-fixed-variant: '#6d390c'
  background: '#fcf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e5e2e1'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md-mobile:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  container-max: 1280px
  gutter: 24px
  margin-desktop: 80px
  margin-mobile: 20px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
  section-gap: 64px
---

## Brand & Style

The design system is built on a philosophy of "Luminous Minimalism," prioritizing absolute clarity and an expansive sense of space. It is designed for high-end hospitality and travel platforms where the imagery and content are the protagonists. The aesthetic is heavily inspired by modern white-label editorial design, utilizing pure white surfaces to eliminate visual noise and evoke a sense of professional serenity.

The target audience values efficiency and premium aesthetics. The UI should feel "airy" and "unbounded," achieving an emotional response of calm, reliability, and luxury through generous white space and precise typographic hierarchy.

## Colors

This design system utilizes a high-contrast, clinical palette to ensure maximum legibility against a pure white backdrop.

- **Primary (#006d77):** A Deep Teal used for key actions, active states, and brand-critical accents. It provides a sophisticated anchor to the white environment.
- **Secondary (#83c5be):** A muted seafoam used for subtle highlights, success states, or soft decorative elements.
- **Neutral/Text (#222222):** A Charcoal grey applied to all primary body text and headings to maintain accessibility standards without the harshness of pure black.
- **Surface & Background (#ffffff):** The core of the system. Every layer—from the base background to modal surfaces—uses pure white to maintain the "airy" narrative. Depth is created through shadows rather than tonal shifts.

## Typography

The typographic strategy pairs the classical elegance of **Playfair Display** for headings with the contemporary geometric clarity of **Plus Jakarta Sans** for functional text. 

Headings should be treated with editorial care, using generous leading to allow the serif letterforms to breathe. Body text is set in Plus Jakarta Sans to provide a friendly, approachable, and highly readable experience, especially in data-dense layouts. Use `body-lg` for primary descriptions and `label-md` for interactive components like buttons and navigation items.

## Layout & Spacing

The layout follows a fluid-to-fixed grid model. On desktop, content is constrained to a 1280px central container to prevent line lengths from becoming unreadable on ultra-wide monitors.

- **Grid:** A 12-column grid with 24px gutters.
- **Margins:** Aggressive outer margins (80px on desktop) reinforce the "white space dominance" of the design system.
- **Rhythm:** All spacing follows a 4px baseline grid. Section gaps should be significant (64px+) to clearly delineate different content blocks without the need for horizontal dividers.
- **Mobile:** Transition to a 4-column grid with 20px margins, maintaining the same 4px vertical rhythm.

## Elevation & Depth

Because the system uses a mono-color (#FFFFFF) for both background and surfaces, depth is established exclusively through **Subtle Drop Shadows** and **Thin Borders**.

- **Level 1 (Cards/Containers):** A very soft, diffused shadow: `0px 4px 12px rgba(0, 0, 0, 0.05)`. This creates a "floating" effect on the white background.
- **Level 2 (Modals/Popovers):** A slightly deeper shadow to imply high priority: `0px 12px 24px rgba(0, 0, 0, 0.08)`.
- **Boundaries:** Where shadows are not appropriate (e.g., input fields), use a 1px border in a very light neutral (#EAEAEA) to define the shape without breaking the white aesthetic.

## Shapes

The design system uses a consistent **20px (1.25rem)** corner radius for all primary containers and cards. This large radius softens the high-contrast typography and contributes to a welcoming, premium feel. 

- **Base Radius:** 20px for cards, images, and large containers.
- **Component Radius:** 12px for buttons and input fields to maintain harmony with the larger containers.
- **Small Elements:** 4px for checkboxes and tags.

## Components

- **Buttons:** Primary buttons use the Deep Teal (#006d77) background with white text. Secondary buttons are "ghost" style with a 1px border of #222222 or the primary color.
- **Input Fields:** Pure white background with a 1px #EAEAEA border. On focus, the border transitions to the primary color with a 2px stroke.
- **Cards:** White surfaces with 20px rounded corners and Level 1 shadows. Content within cards should have 24px–32px of internal padding.
- **Chips/Tags:** Small, pill-shaped elements with #F7F7F7 backgrounds and #222222 text, used for categories or filters.
- **Lists:** Clean rows separated by 1px light grey lines (#F0F0F0) or simply by generous vertical whitespace (16px+).
- **Navigation:** Top-bar navigation should remain sticky, using a backdrop-blur (glassmorphism effect) on a white base to ensure it stays legible over scrolling content while maintaining the airy feel.