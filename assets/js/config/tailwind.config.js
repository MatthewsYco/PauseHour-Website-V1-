tailwind.config = {
    darkMode: "class",
    theme: {
        extend: {
            colors: {
                "brand-orange": "#F57C28",
                "brand-orange-hover": "#e06b1b",
                "brand-orange-light": "#fef4ec",
                "primary": "#0f3b40",
                "primary-hover": "#0a2b2f",
                "gold-accent": "#d4a373",
                "sand": "#f8f6f2",
                "sand-muted": "#f1ede6",
                "dark": "#121617",
                "on-surface": "#1a1a1a",
                "on-surface-muted": "#687076",
                "surface": "#ffffff",
                "outline-light": "#e8e5df"
            },
            borderRadius: {
                "DEFAULT": "0.5rem",
                "lg": "0.75rem",
                "xl": "1rem",
                "2xl": "1.25rem",
                "3xl": "1.75rem",
                "4xl": "2.25rem",
                "full": "9999px"
            },
            spacing: {
                "container-max": "1280px",
                "margin-desktop": "80px",
                "margin-mobile": "20px"
            },
            fontFamily: {
                "sans": ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
                "serif": ["Playfair Display", "Georgia", "serif"]
            },
            boxShadow: {
                "apple": "0 10px 30px -10px rgba(0, 0, 0, 0.08)",
                "apple-hover": "0 20px 40px -15px rgba(0, 0, 0, 0.12)",
                "glass": "0 20px 50px rgba(0, 0, 0, 0.18)",
                "orange-glow": "0 8px 25px -4px rgba(245, 124, 40, 0.3)"
            }
        },
    },
}
