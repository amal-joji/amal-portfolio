# AMAL JOJI — PORTFOLIO

> A dark-and-light theme-aware personal developer portfolio for **Amal Joji** (Software Engineer & AI Engineer), built with **Next.js 16.5.1 (App Router)**, **React 19**, **Tailwind CSS 3**, **Framer Motion**, **GSAP ScrollTrigger**, and **Lucide React**.

---

## Tech Stack

- **Framework:** Next.js `16.5.1` (App Router, Turbopack)
- **UI & Styling:** React `19.3.1`, Tailwind CSS `3.4`, CSS theme variables (`data-theme="dark" | "light"`), `next/font/google` (`Inter`)
- **Animations & Interactions:** Framer Motion (`useScroll`, `useTransform`), GSAP ScrollTrigger, custom desktop cursor (`requestAnimationFrame`)
- **Icons:** Lucide React
- **Contact Delivery & Rate Limiting:** Next.js Route Handler (`/api/contact`), Resend API, optional Upstash Redis REST rate limiting

---

## Prerequisites

- **Node.js** `>= 20.x` (tested on Node `v26.13.0`)
- **npm** `>= 10.x`

---

## Installation & Local Development

1. **Clone the repository and install dependencies:**
   ```bash
   git clone https://github.com/amal-joji/amal-portfolio.git
   cd amal-portfolio
   npm install
   ```

2. **Configure environment variables (for contact form email delivery):**
   Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Next.js development server (`next dev`) |
| `npm run lint` | Runs ESLint (`eslint .`) using `eslint-config-next/core-web-vitals` |
| `npm run build` | Builds the optimized production bundle (`next build`) |
| `npm run start` | Serves the production build locally (`next start`) |

---

## Project Structure

```text
Portfolio/
├── next.config.mjs                 # Next.js configuration
├── eslint.config.mjs               # ESLint 9 flat config (Next.js core-web-vitals)
├── tailwind.config.cjs             # Theme tokens, CSS variable mappings, border radii
├── postcss.config.cjs              # PostCSS pipeline
├── .env.example                    # Template for required/optional env variables
├── public/
│   ├── images/
│   │   ├── profile.jpg             # Hero portrait photograph
│   │   └── cfg/cfg-01..05.jpg      # JPMorgan Chase Code for Good stage photos
│   └── resumes/
│       ├── amal-joji-sde-resume.pdf
│       └── amal-joji-ai-ml-resume.pdf
└── src/
    ├── app/
    │   ├── layout.jsx              # Root server layout, Metadata API, JSON-LD, Inter font
    │   ├── page.jsx                # Main portfolio composition
    │   ├── globals.css             # Dark/light CSS variables, interactive hover & cursor rules
    │   ├── robots.js               # Dynamic /robots.txt route
    │   ├── sitemap.js              # Dynamic /sitemap.xml route
    │   └── api/contact/route.js    # POST /api/contact route handler (Resend + rate limiting)
    ├── context/
    │   ├── ThemeContext.jsx        # Dark/light theme state synced via localStorage & data-theme
    │   └── ResumeContext.jsx       # Resume selector modal state
    ├── data/                       # Centralized editable content modules
    │   ├── profile.js
    │   ├── experiences.js
    │   ├── projects.js
    │   ├── skills.js
    │   ├── achievements.js
    │   ├── certifications.js
    │   └── leadership.js
    └── components/
        ├── Providers.jsx           # Client providers wrapper
        ├── Navbar.jsx              # Responsive sticky navbar with theme toggle & resume button
        ├── Hero.jsx                # Scroll-driven 5-line kinetic typography + Next Image portrait
        ├── About.jsx               # Interactive bio + Undergraduate & School Education cards
        ├── Experience.jsx          # GSAP ScrollTrigger 5-stage JPMorgan Code for Good showcase
        ├── Projects.jsx            # 4 featured projects + GitHub CTA
        ├── ProjectCard.jsx         # Rounded project card with expandable highlights & GitHub link
        ├── ProjectVisuals.jsx      # Custom technical telemetry graphics
        ├── Skills.jsx              # Filterable technical skill categories
        ├── Achievements.jsx        # 6 numbered recognition cards
        ├── Certifications.jsx      # 3 NPTEL IIT Kharagpur certificates
        ├── Leadership.jsx          # School/college leadership + IEEE Computer Society section
        ├── BeyondCode.jsx          # Engineering & AI areas of interest
        ├── Contact.jsx             # Validated contact form + Email/GitHub/LinkedIn links
        ├── Footer.jsx              # Brand footer + back-to-top button
        ├── ResumeModal.jsx         # SDE vs AI/ML resume selector modal
        ├── ScrollProgress.jsx      # Top viewport scroll progress indicator
        ├── SectionHeading.jsx      # Numbered editorial section headings
        └── CustomCursor.jsx        # Fine-pointer desktop custom cursor
```

---

## Environment Variables

Configure these in `.env.local` for local testing and in **Vercel → Project Settings → Environment Variables** for production:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `RESEND_API_KEY` | Yes (for email) | Resend API key (`re_...`). Never expose to client code. |
| `CONTACT_FROM_EMAIL` | Yes (for email) | Verified Resend sender (e.g. `Amal Joji Portfolio <onboarding@resend.dev>` or custom domain). |
| `CONTACT_TO_EMAIL` | Yes (for email) | Recipient email address (defaults to `aj1319@srmist.edu.in` if omitted). |
| `UPSTASH_REDIS_REST_URL` | Recommended (Prod) | Upstash Redis REST URL for persistent distributed rate limiting on `/api/contact`. |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended (Prod) | Upstash Redis REST token paired with `UPSTASH_REDIS_REST_URL`. |

### Rate Limiting Note

`/api/contact` enforces a **5 requests per 10 minutes** limit per hashed client IP (`sha256` prefix) plus honeypot spam filtering and strict field/length validation:
- When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, rate limits are stored atomically in Upstash Redis across all serverless function instances (with a 3s timeout).
- When Upstash credentials are omitted (or temporarily unreachable), `/api/contact` falls back to an in-memory `Map`, which is **best-effort only** and does not persist across serverless cold starts or multiple Vercel instances.

---

## Deployment on Vercel

1. Push the branch to GitHub (`amal-joji/amal-portfolio`).
2. Import or link the project in **Vercel** (framework preset: **Next.js** — Vercel auto-detects `next build`).
3. Add the required environment variables under **Project Settings → Environment Variables**.
4. Deploy. Production site URL: **[https://amal-joji.vercel.app](https://amal-joji.vercel.app)**.
