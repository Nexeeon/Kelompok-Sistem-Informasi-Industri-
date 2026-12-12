import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Monochrome palette
        'nexatech-bg': '#FFFFFF',
        'nexatech-secondary-bg': '#F9FAFB',
        'nexatech-card-bg': '#FFFFFF',
        'nexatech-border': '#E5E7EB',
        'nexatech-text-primary': '#111827',
        'nexatech-text-secondary': '#4B5563',
        'nexatech-text-muted': '#6B7280',
        'nexatech-button-primary': '#111827',
        'nexatech-button-hover': '#374151',
        'nexatech-badge-bg': '#F3F4F6',
      },
    },
  },
  plugins: [],
};

export default config;
