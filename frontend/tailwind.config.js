/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        lab: {
          bg: "#F7F7F5",
          card: "#FFFFFF",
          text: "#0A0A0A",
          muted: "#5C5C58",
          border: "#E4E4E0",
          sidebar: "#0A0A0A",
        },
        status: {
          anomaly: "#B91C1C",
          anomalyBg: "#FEF2F2",
          anomalyBorder: "#FECACA",
          conflict: "#B45309",
          conflictBg: "#FFFBEB",
          conflictBorder: "#FDE68A",
          verified: "#15803D",
          verifiedBg: "#F0FDF4",
          verifiedBorder: "#BBF7D0",
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        lab: "4px",
      },
    },
  },
  plugins: [],
};
