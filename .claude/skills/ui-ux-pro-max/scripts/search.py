#!/usr/bin/env python3
"""
search.py - UI-UX Pro Max Design System & Guidelines Finder
Generates and searches UI/UX design systems and stack-specific guidelines.
"""

import argparse
import sys
import os
import urllib.request
import urllib.error
import json
import re

# ==========================================
# CONSTANTS & TERMINAL COLOR UTILITIES
# ==========================================
IS_TTY = sys.stdout.isatty()

# ANSI Escape Codes for Styling
CLR_RESET = "\033[0m" if IS_TTY else ""
CLR_BOLD = "\033[1m" if IS_TTY else ""
CLR_DIM = "\033[2m" if IS_TTY else ""
CLR_ITALIC = "\033[3m" if IS_TTY else ""
CLR_UNDERLINE = "\033[4m" if IS_TTY else ""

# Foregrounds
CLR_PRIMARY = "\033[38;5;72m" if IS_TTY else ""     # Sage Green
CLR_SECONDARY = "\033[38;5;179m" if IS_TTY else ""  # Terracotta/Gold
CLR_NEON = "\033[38;5;86m" if IS_TTY else ""       # Neon Teal
CLR_DARK = "\033[38;5;235m" if IS_TTY else ""       # Charcoal
CLR_LIGHT = "\033[38;5;253m" if IS_TTY else ""      # Cool Grey/White
CLR_RED = "\033[31m" if IS_TTY else ""
CLR_GREEN = "\033[32m" if IS_TTY else ""
CLR_YELLOW = "\033[33m" if IS_TTY else ""

# Backgrounds
BG_PANEL = "\033[48;5;234m" if IS_TTY else ""

# ==========================================
# CURATED OFFLINE DATABASE
# ==========================================
OFFLINE_DATA = {
    "beauty_spa": {
        "project": "Serenity Spa",
        "concept": "Organic Minimalism & Sensory Peace",
        "colors": [
            ("Primary (Sage Green)", "#3F5E4D", "hsl(148, 20%, 31%)", "Evokes nature, organic tranquility, and wellness."),
            ("Secondary (Terracotta)", "#D4A373", "hsl(31, 52%, 64%)", "Grounding clay tone representing warmth and comfort."),
            ("Accent (Cream Alabaster)", "#FAEDCD", "hsl(43, 80%, 93%)", "Refined light tone representing luxury and cleanliness."),
            ("Neutral Dark (Charcoal)", "#2F3E46", "hsl(199, 20%, 23%)", "Soft, legible body text color, softer than pure black."),
            ("Background (Earthy Linen)", "#FEFAE0", "hsl(60, 56%, 94%)", "Earthy linen canvas that feels natural and warm.")
        ],
        "typography": [
            ("Headings", "Playfair Display", "Serif", "Sophisticated, elegant, classical feel. Regular & Semibold."),
            ("Body Text", "Outfit", "Sans-Serif", "Clean, modern, highly legible. Regular & Medium."),
            ("H1 Hero Style", "3.5rem (56px)", "Line-height: 1.25, Letter-spacing: -0.01em", "Bold, grand, centered focus."),
            ("Body Style", "1.0rem (16px)", "Line-height: 1.6, Letter-spacing: 0", "Open, breathable text.")
        ],
        "spacing": [
            ("Grid / Columns", "12-Column Grid (Max Width 1200px), 24px Gutter"),
            ("Margins / Padding", "4px (xs), 8px (sm), 16px (md), 24px (lg), 48px (xl)"),
            ("Elevation / Border Radius", "Border Radius: 16px to 24px (smooth pill curves). Very soft, organic shadows.")
        ],
        "accessibility": [
            "Text contrast matches WCAG AA (Minimum 4.5:1 ratio).",
            "Focus states: High contrast outline-offset-2 with Primary color.",
            "Font resizing support with em/rem layout values."
        ],
        "aesthetic": [
            "Soft background-to-background gradients to mimic soft lighting.",
            "Subtle micro-animations (0.3s ease-in-out ease transitions for hovers).",
            "Wide borders with thin outline designs."
        ]
    },
    "fintech_banking": {
        "project": "FinTech Banking",
        "concept": "Futuristic Security & High-Performance Banking",
        "colors": [
            ("Primary (Deep Space Navy)", "#020C1B", "hsl(217, 85%, 6%)", "Conveys deep security, confidence, and authority."),
            ("Secondary (Steel Blue)", "#172A45", "hsl(214, 50%, 18%)", "Panel background for layout grids."),
            ("Accent (Neon Teal)", "#64FFDA", "hsl(164, 100%, 70%)", "High-visibility accent for actions, stats, and trends."),
            ("Neutral Dark (Cool Slate)", "#8892B0", "hsl(225, 20%, 61%)", "Supporting typography color."),
            ("Background (Midnight Canvas)", "#0A192F", "hsl(217, 64%, 11%)", "Premium dark mode default screen color.")
        ],
        "typography": [
            ("Headings", "Space Grotesk", "Sans-Serif (Tech)", "Tech-forward, sharp geometric details. Semibold & Bold."),
            ("Body Text", "Inter", "Sans-Serif (Neutral)", "Unparalleled legibility for numbers and micro-copies."),
            ("H1 Hero Style", "3.75rem (60px)", "Line-height: 1.15, Letter-spacing: -0.02em", "Aggressive, high-tech, geometric style."),
            ("Body Style", "0.95rem (15px)", "Line-height: 1.5, Letter-spacing: +0.01em", "Clean tabular alignment.")
        ],
        "spacing": [
            ("Grid / Columns", "16-Column Layout or CSS Grid dashboard grids"),
            ("Margins / Padding", "6px (xs), 12px (sm), 18px (md), 24px (lg), 36px (xl)"),
            ("Elevation / Border Radius", "Border Radius: 8px to 12px. Sharp, clean neon border shadows.")
        ],
        "accessibility": [
            "Neon Teal contrast is balanced with Slate backgrounds for AA compliance.",
            "Explicit ARIA descriptors for complex live charts and data tables.",
            "Keyboard navigability for quick account dashboard filters."
        ],
        "aesthetic": [
            "Glassmorphic card designs (backdrop-filter: blur(12px)).",
            "Instant interaction responses (<80ms feedback loops).",
            "Subtle pulsing border-glow animations on active cards."
        ]
    },
    "style": {
        "glassmorphism": {
            "title": "Glassmorphism Aesthetic Guide",
            "specs": [
                ("Backdrop Blur", "backdrop-filter: blur(16px) saturate(180%)", "Softens elements behind the card for visual depth."),
                ("Fill Color", "background: rgba(255, 255, 255, 0.45) (Light) / rgba(15, 23, 42, 0.45) (Dark)", "Keep opacity low to maintain glass transparency."),
                ("Border Outline", "border: 1px solid rgba(255, 255, 255, 0.125) (Light) / rgba(255, 255, 255, 0.05) (Dark)", "Draws a sharp highlight line at borders."),
                ("Box Shadow", "box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.07)", "Floats the card subtly above the backdrop.")
            ],
            "tips": [
                "Always place glassmorphic components over colorful, high-contrast background shapes or gradients. Monotonous backgrounds ruin the visual blur effect.",
                "Avoid stacking multiple layers of glassmorphic elements directly on top of each other. This creates muddy layouts.",
                "Ensure text overlaying the glassmorphic card has high contrast. Add a semi-transparent dark drop shadow behind text if necessary."
            ],
            "example_css": """/* Glassmorphic Panel CSS */
.glass-panel {
  background: rgba(255, 255, 255, 0.25);
  backdrop-filter: blur(12px) saturate(180%);
  -webkit-backdrop-filter: blur(12px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 16px;
  box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.08);
}"""
        }
    },
    "typography": {
        "elegant_serif": {
            "title": "Elegant Serif Typography Guide",
            "fonts": [
                ("Cinzel", "Display Serif", "All-caps classical look based on Roman inscriptions. Ideal for top-tier branding and editorial headings."),
                ("Playfair Display", "Modern Serif", "High-contrast serif with delicate hairline terminals. Evokes absolute luxury, fashion, and wellness."),
                ("Cormorant Garamond", "Classic Serif", "Elegant, traditional, and extremely readable. Captures historic literary prestige."),
                ("Lora", "Calligraphic Serif", "Brilliant, balanced text serif. Ideal for long-form reading, blogs, or elegant body sections.")
            ],
            "hierarchy": [
                ("Heading 1 (H1)", "font-size: 3.5rem; font-weight: 600; line-height: 1.2; letter-spacing: -0.015em;"),
                ("Heading 2 (H2)", "font-size: 2.25rem; font-weight: 500; line-height: 1.3; letter-spacing: -0.01em;"),
                ("Body Text", "font-size: 1.06rem; font-family: 'Inter', sans-serif; line-height: 1.7; letter-spacing: 0;")
            ],
            "best_practices": [
                "Pair elegant display serifs with highly-neutral sans-serif body fonts (e.g. Inter, Outfit, or Lato) to avoid visual fatigue.",
                "Never write long paragraphs in a heavy, high-contrast serif font like Playfair Display.",
                "Provide ample letter-spacing (+0.05em to +0.1em) when writing short serif labels in UPPERCASE."
            ]
        }
    },
    "chart": {
        "dashboard": {
            "title": "Data Visualization & Dashboard Chart Guide",
            "charts": [
                ("Line / Area Charts", "Best for trends over time. Use smooth bezier curves (e.g. monotone interpolation) and add a subtle vertical color gradient under the curve area with low opacity (0.1)."),
                ("Bar Charts", "Best for comparing discrete items. Add a slight border radius (e.g. 4px) to the top corners of vertical bars for a premium touch. Avoid flat square ends."),
                ("Donut / Pie Charts", "Best for composition analysis. Ensure there are no more than 5 slices. Use contrasting harmonic colors. Hollow centers (donuts) are easier to read than full pies.")
            ],
            "principles": [
                "Minimize gridlines. Keep them thin, dotted/dashed, and colored in ultra-soft gray or dark slate (#E2E8F0 or #1E293B).",
                "Chart tooltips should use glassmorphism styles with a dark transparent blur, high contrast labels, and transition delays for fluid hover movement.",
                "Color coding: Use high-contrast semantic colors (Success: Green, Warning: Yellow, Alert/Danger: Red). Color schemes should remain identical across the entire dashboard."
            ],
            "libraries": [
                ("Recharts", "React", "Highly recommended. Declarative component-based layout, natively responsive, smooth animations out-of-the-box."),
                ("Chart.js", "JS/HTML", "Great for simple configurations and lightweight setups. Uses Canvas render backend."),
                ("D3.js", "Advanced", "For fully customized interactive visualizations. Steep learning curve, but limitless power.")
            ]
        }
    },
    "stack_react": {
        "form_validation": {
            "title": "React Form Validation Guide (React Hook Form + Zod)",
            "structure": [
                "Install dependencies: `npm install react-hook-form @hookform/resolvers zod`",
                "Define a strong schema using Zod for robust client-side validation.",
                "Integrate with React Hook Form's `useForm` hook to manage form state natively.",
                "Provide instant accessibility support by adding correct `aria-invalid` and `role=\"alert\"` tags."
            ],
            "code": """import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

// Define the validation schema
const registrationSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegistrationFormData = z.infer<typeof registrationSchema>;

export const ElegantRegistrationForm: React.FC = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationFormData>({
    resolver: zodResolver(registrationSchema),
  });

  const onSubmit = async (data: RegistrationFormData) => {
    // Perform registration logic
    await new Promise((resolve) => setTimeout(resolve, 1000));
    console.log('Submitted successfully:', data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-md mx-auto p-6 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800">
      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
        <input
          {...register('fullName')}
          aria-invalid={errors.fullName ? "true" : "false"}
          className={`w-full px-4 py-2.5 rounded-xl border transition-all outline-none ${
            errors.fullName 
              ? 'border-red-500 focus:ring-2 focus:ring-red-200' 
              : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
          }`}
        />
        {errors.fullName && <p role="alert" className="text-red-500 text-xs mt-1.5">{errors.fullName.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
        <input
          {...register('email')}
          aria-invalid={errors.email ? "true" : "false"}
          className={`w-full px-4 py-2.5 rounded-xl border transition-all outline-none ${
            errors.email 
              ? 'border-red-500 focus:ring-2 focus:ring-red-200' 
              : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
          }`}
        />
        {errors.email && <p role="alert" className="text-red-500 text-xs mt-1.5">{errors.email.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
        <input
          type="password"
          {...register('password')}
          aria-invalid={errors.password ? "true" : "false"}
          className={`w-full px-4 py-2.5 rounded-xl border transition-all outline-none ${
            errors.password 
              ? 'border-red-500 focus:ring-2 focus:ring-red-200' 
              : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
          }`}
        />
        {errors.password && <p role="alert" className="text-red-500 text-xs mt-1.5">{errors.password.message}</p>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-medium rounded-xl transition-all shadow-lg hover:shadow-indigo-200 outline-none focus:ring-2 focus:ring-indigo-400"
      >
        {isSubmitting ? 'Submitting...' : 'Create Account'}
      </button>
    </form>
  );
};"""
        }
    },
    "stack_tailwind": {
        "responsive_layout": {
            "title": "Responsive Tailwind Layout Guide (Responsive Dashboard)",
            "description": "A highly-polished responsive 3-column dashboard page layout featuring a collapsable responsive sidebar, main feed workspace, and contextual utility panel.",
            "code": """<!DOCTYPE html>
<html lang="en" class="h-full bg-slate-50 dark:bg-slate-950">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Premium Dashboard Layout</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Outfit', sans-serif; }
  </style>
</head>
<body class="h-full overflow-hidden text-slate-900 dark:text-slate-100">
  
  <div class="flex h-screen overflow-hidden">
    <!-- 1. RESPONSIVE SIDEBAR (Hidden on mobile, flex on desktop) -->
    <aside class="hidden md:flex md:w-64 md:flex-col md:flex-shrink-0 bg-slate-900 text-slate-400 border-r border-slate-800 p-6 space-y-6">
      <div class="flex items-center gap-3 text-white">
        <span class="p-2 bg-indigo-600 rounded-lg text-white font-bold text-lg">⚡</span>
        <span class="font-semibold text-lg tracking-wide">Enterprise Pro</span>
      </div>
      <nav class="flex-1 space-y-1">
        <a href="#" class="flex items-center gap-3 px-3 py-2.5 bg-slate-800 text-white rounded-xl transition-all font-medium">📊 Dashboard</a>
        <a href="#" class="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 hover:text-white rounded-xl transition-all">💳 Transactions</a>
        <a href="#" class="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 hover:text-white rounded-xl transition-all">👥 Customers</a>
        <a href="#" class="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-800 hover:text-white rounded-xl transition-all">⚙️ Settings</a>
      </nav>
      <div class="border-t border-slate-800 pt-4 flex items-center gap-3">
        <div class="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center font-bold text-white">AY</div>
        <div>
          <p class="text-sm font-semibold text-white">Ayrotv Dev</p>
          <p class="text-xs">admin@gntv.com</p>
        </div>
      </div>
    </aside>

    <!-- MAIN APP CANVAS CONTAINER -->
    <div class="flex flex-1 flex-col overflow-hidden">
      <!-- TOP BANNER BAR -->
      <header class="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 backdrop-blur-md px-6">
        <button class="md:hidden p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
          ☰
        </button>
        <div class="flex-1 px-4">
          <input type="search" placeholder="Quick search..." class="w-64 px-4 py-1.5 text-sm bg-slate-100 dark:bg-slate-800 border-none rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <div class="flex items-center gap-4">
          <span class="relative">🔔<span class="absolute top-0 right-0 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white"></span></span>
          <span class="font-medium text-sm">Ayrotv</span>
        </div>
      </header>

      <!-- 2. CONTENT SPACE (Flex container for workspace + right panel) -->
      <div class="flex flex-1 overflow-hidden">
        <!-- MAIN WORKSPACE FEED -->
        <main class="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
          <div class="flex items-center justify-between">
            <div>
              <h1 class="text-2xl md:text-3xl font-bold tracking-tight">Overview</h1>
              <p class="text-sm text-slate-500 mt-1">Here is a snapshot of system transactions.</p>
            </div>
            <button class="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2 rounded-xl shadow-lg transition-all text-sm">
              + New Report
            </button>
          </div>

          <!-- Grid Dashboard Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-2">
              <p class="text-sm text-slate-400 font-medium">Daily Active Scans</p>
              <h2 class="text-3xl font-bold">1,482</h2>
              <span class="text-xs text-green-500 font-medium">↑ +12.4% from yesterday</span>
            </div>
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-2">
              <p class="text-sm text-slate-400 font-medium">CCTV Active Feeds</p>
              <h2 class="text-3xl font-bold">12 / 12</h2>
              <span class="text-xs text-slate-500 font-medium">All cameras online</span>
            </div>
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-2 sm:col-span-2 lg:col-span-1">
              <p class="text-sm text-slate-400 font-medium">Total Anomalies</p>
              <h2 class="text-3xl font-bold">3</h2>
              <span class="text-xs text-red-500 font-medium">↓ -2 resolved today</span>
            </div>
          </div>
        </main>

        <!-- 3. RIGHT DETAILS PANEL (Hidden on screens smaller than XL desktop) -->
        <aside class="hidden xl:flex xl:w-80 xl:flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6 overflow-y-auto">
          <h3 class="font-bold text-lg">System Logs</h3>
          <div class="space-y-4">
            <div class="flex items-start gap-3 text-sm">
              <span class="p-1.5 bg-green-100 text-green-700 rounded-lg">✔</span>
              <div>
                <p class="font-semibold">QR Scan Success</p>
                <p class="text-xs text-slate-400">Employee GNTV-101 checked in.</p>
              </div>
            </div>
            <div class="flex items-start gap-3 text-sm">
              <span class="p-1.5 bg-red-100 text-red-700 rounded-lg">⚠</span>
              <div>
                <p class="font-semibold">Geofence Out of Range</p>
                <p class="text-xs text-slate-400">Scan attempt rejected at 16:12.</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>

</body>
</html>"""
        }
    }
}

# ==========================================
# ASCII RENDERING LAYOUT ENGINE
# ==========================================
def print_ascii_header(title):
    width = 76
    print(f"+{'-' * width}+")
    print(f"| {CLR_BOLD}{CLR_PRIMARY}{title.center(width - 2)}{CLR_RESET} |")
    print(f"+{'-' * width}+")

def print_ascii_section(title, lines):
    width = 76
    print(f"| {CLR_BOLD}{CLR_SECONDARY}{title.ljust(width - 4)}{CLR_RESET} |")
    print(f"| {' ' * (width - 2)} |")
    for line in lines:
        # Wrap long lines gently
        line_clean = line.replace('\n', ' ')
        words = line_clean.split(' ')
        current_line = "  • "
        for word in words:
            if len(current_line) + len(word) + 1 > (width - 4):
                print(f"| {current_line.ljust(width - 2)} |")
                current_line = "    " + word
            else:
                if current_line == "  • " or current_line == "    ":
                    current_line += word
                else:
                    current_line += " " + word
        if current_line.strip():
            print(f"| {current_line.ljust(width - 2)} |")
    print(f"+{'-' * width}+")

def render_ascii_design_system(data, project_name):
    print_ascii_header(f"{project_name.upper()} DESIGN SYSTEM")
    
    # 1. Concept
    print_ascii_section("CORE CONCEPT", [data["concept"]])
    
    # 2. Color Palette
    color_lines = []
    for name, hexval, hsl, desc in data["colors"]:
        color_lines.append(f"{CLR_BOLD}{name}{CLR_RESET}: {hexval} | {hsl}")
        color_lines.append(f"  {desc}")
    print_ascii_section("COLOR PALETTE", color_lines)
    
    # 3. Typography
    typo_lines = []
    for category, val1, val2, desc in data["typography"]:
        typo_lines.append(f"{CLR_BOLD}{category}{CLR_RESET}: {val1} ({val2})")
        typo_lines.append(f"  {desc}")
    print_ascii_section("TYPOGRAPHY SYSTEM", typo_lines)
    
    # 4. Spacing & Structure
    spacing_lines = []
    for name, desc in data["spacing"]:
        spacing_lines.append(f"{CLR_BOLD}{name}{CLR_RESET}: {desc}")
    print_ascii_section("SPACING & LAYOUT TOKENS", spacing_lines)
    
    # 5. Accessibility
    print_ascii_section("ACCESSIBILITY (a11y) COMPLIANCE", data["accessibility"])
    
    # 6. Aesthetic Details
    print_ascii_section("MICRO-INTERACTIONS & MOTION", data["aesthetic"])


# ==========================================
# MARKDOWN RENDERING LAYOUT ENGINE
# ==========================================
def render_markdown_design_system(data, project_name):
    output = []
    output.append(f"# {project_name} Design System\n")
    output.append(f"> **Core Aesthetic Concept:** {data['concept']}\n")
    
    # Color Palette Table
    output.append("## 🎨 Color Palette\n")
    output.append("| Token Name | HEX | HSL | Semantic Description |")
    output.append("|---|---|---|---|")
    for name, hexval, hsl, desc in data["colors"]:
        # Add visual color indicator circle if possible
        output.append(f"| **{name}** | `{hexval}` | `{hsl}` | {desc} |")
    output.append("")
    
    # Typography Table
    output.append("## 📄 Typography System\n")
    output.append("| Level / Class | Font Family | Classification | Spec & Usage |")
    output.append("|---|---|---|---|")
    for category, val1, val2, desc in data["typography"]:
        output.append(f"| **{category}** | {val1} | {val2} | {desc} |")
    output.append("")
    
    # Spacing and Layout Table
    output.append("## 📏 Spacing & Structure\n")
    output.append("| Token | Specification |")
    output.append("|---|---|")
    for name, desc in data["spacing"]:
        output.append(f"| **{name}** | {desc} |")
    output.append("")
    
    # Accessibility Section
    output.append("## ♿ Accessibility (a11y) Guidelines\n")
    for rule in data["accessibility"]:
        output.append(f"- [x] {rule}")
    output.append("")
    
    # Interaction / Motion Section
    output.append("## ✨ Micro-interactions & Animations\n")
    for anim in data["aesthetic"]:
        output.append(f"- {anim}")
        
    return "\n".join(output)


# ==========================================
# DYNAMIC GEMINI GENERATOR
# ==========================================
def call_gemini_api(api_key, query, options):
    prompt = f"""
You are an expert UI/UX Design System Architect & Principal Frontend Developer.
Generate a professional, state-of-the-art UI/UX guide for the query: "{query}".

Options:
- Generate Design System: {options.get('design_system', False)}
- Brand/Project Name: {options.get('project', 'Project Pro')}
- Output Format: {options.get('format', 'ascii')}
- Domain Area: {options.get('domain', None)}
- Stack Target: {options.get('stack', None)}

Guidelines for the response:
1. If Design System option is True, output a complete design system including Color Palette (HEX, HSL, descriptions), Typography System (font scaling, pairings), Spacing scale, Border radii tokens, and Accessibility (WCAG compliance) criteria.
2. If Domain Area is style, typography, or chart, focus 100% on providing a deep dive on that domain (e.g. details, guidelines, rules, code structures if necessary) tailored to the query.
3. If Stack Target is react or html-tailwind, provide copy-pasteable, production-ready frontend code blocks using best practices (React Hooks, proper component modularity, clean modern Tailwind classes like backdrop-filter, container queries) alongside implementation tips.
4. Output formatting constraint:
   - If format is "markdown", write in pure GitHub Flavored Markdown (with tables, code blocks, bullet points, headers). Do not wrap the whole response in a markdown code block, write markdown directly.
   - If format is "ascii", write a plain text output with clean box borders (using +, -, | characters) and indentation, designed to print perfectly in a CLI. You can use ANSI color escape codes to highlight key sections. Keep lines wrapped to max 80 characters.
"""
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    headers = {"Content-Type": "application/json"}
    data = {
        "contents": [{"parts": [{"text": prompt}]}]
    }
    
    req = urllib.request.Request(url, data=json.dumps(data).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            res_json = json.loads(response.read().decode("utf-8"))
            return res_json["candidates"][0]["content"]["parts"][0]["text"]
    except Exception as e:
        sys.stderr.write(f"{CLR_RED}Gemini API error: {e}. Falling back to offline engine...{CLR_RESET}\n\n")
        return None


# ==========================================
# DYNAMIC OFFLINE GENERATOR & RESOLVER
# ==========================================
def resolve_offline_query(query, args):
    query_norm = query.lower().strip()
    
    # 1. DESIGN SYSTEM RESOLUTION
    if args.design_system:
        # Determine base template
        if any(w in query_norm for w in ["beauty", "spa", "wellness", "serenity"]):
            template = OFFLINE_DATA["beauty_spa"]
            project = args.project or "Serenity Spa"
        elif any(w in query_norm for w in ["fintech", "banking", "bank", "finance"]):
            template = OFFLINE_DATA["fintech_banking"]
            project = args.project or "FinTech Banking"
        else:
            # Dynamic Fallback Design System
            project = args.project or query.title()
            template = {
                "project": project,
                "concept": f"Dynamic theme for {project} focusing on modern usability.",
                "colors": [
                    ("Primary Accent", "#4F46E5", "hsl(243, 75%, 59%)", "Indigo highlight for actions and focus elements."),
                    ("Supporting Shade", "#0F172A", "hsl(222, 47%, 11%)", "Deep dark canvas for text and borders."),
                    ("Contrast Accent", "#F59E0B", "hsl(38, 92%, 50%)", "Amber warning/contrast alert tone."),
                    ("Neutral Slate", "#64748B", "hsl(215, 16%, 47%)", "Clean gray slate for secondary details."),
                    ("Background Canvas", "#F8FAFC", "hsl(210, 40%, 98%)", "Light grey clean layout canvas.")
                ],
                "typography": [
                    ("Headings font", "Inter", "Sans-Serif", "Clean, modern, crisp rendering."),
                    ("Body Text font", "Outfit", "Sans-Serif", "Friendly curves, highly readable."),
                    ("H1 Title Scale", "2.5rem (40px)", "Line-height: 1.2", "Dominant page title style."),
                    ("Body Text Scale", "1.0rem (16px)", "Line-height: 1.5", "Standard body paragraph scaling.")
                ],
                "spacing": [
                    ("Layout Grid", "Standard 12-column grid, 16px gutter"),
                    ("Margins scale", "8px, 16px, 24px, 32px, 64px"),
                    ("Border radii", "Border Radius: 12px (rounded elements)")
                ],
                "accessibility": [
                    "Guaranteed color contrast compliance for readability.",
                    "Proper heading hierarchies (H1 -> H2 -> H3).",
                    "Native interactive element tap target sizes (min 44x44px)."
                ],
                "aesthetic": [
                    "Modern minimalism with plenty of white space.",
                    "Transition curves: ease-in-out 150ms for basic button hover events."
                ]
            }
            
        if args.format == "markdown":
            return render_markdown_design_system(template, project)
        else:
            render_ascii_design_system(template, project)
            return ""
            
    # 2. DOMAIN-SPECIFIC RESOLUTION
    if args.domain:
        domain = args.domain.lower()
        if domain == "style":
            if "glassmorphism" in query_norm:
                data = OFFLINE_DATA["style"]["glassmorphism"]
                if args.format == "markdown":
                    output = [
                        f"# {data['title']}\n",
                        "## Specification Tokens",
                        "| Styling Token | CSS Declaration | Effect Description |",
                        "|---|---|---|",
                    ]
                    for name, code, desc in data["specs"]:
                        output.append(f"| **{name}** | `{code}` | {desc} |")
                    output.append("\n## Pro Tips")
                    for tip in data["tips"]:
                        output.append(f"- {tip}")
                    output.append("\n## Example CSS Code Block")
                    output.append(f"```css\n{data['example_css']}\n```")
                    return "\n".join(output)
                else:
                    print_ascii_header(data["title"])
                    spec_lines = [f"{CLR_BOLD}{name}{CLR_RESET}: `{code}` - {desc}" for name, code, desc in data["specs"]]
                    print_ascii_section("CSS TOKENS", spec_lines)
                    print_ascii_section("DESIGN PRO-TIPS", data["tips"])
                    print_ascii_section("CODE SNIPPET", data["example_css"].split('\n'))
                    return ""
            else:
                # Fallback style
                return f"Style Guidelines for '{query}': Focus on premium container bounds, consistent dropshadow elevation schemes, and proper hover border transitions."
                
        elif domain == "typography":
            if "elegant serif" in query_norm or "serif" in query_norm:
                data = OFFLINE_DATA["typography"]["elegant_serif"]
                if args.format == "markdown":
                    output = [
                        f"# {data['title']}\n",
                        "## Suggested Font Pairing Families",
                        "| Font Family | Genre | Recommended Deployment Purpose |",
                        "|---|---|---|",
                    ]
                    for name, genre, desc in data["fonts"]:
                        output.append(f"| **{name}** | {genre} | {desc} |")
                    output.append("\n## CSS Typography Hierarchy")
                    output.append("| Scale / Class | Recommended Token Styling |")
                    output.append("|---|---|")
                    for tag, css in data["hierarchy"]:
                        output.append(f"| **{tag}** | `{css}` |")
                    output.append("\n## Best Practices & Pairings")
                    for rule in data["best_practices"]:
                        output.append(f"- {rule}")
                    return "\n".join(output)
                else:
                    print_ascii_header(data["title"])
                    font_lines = [f"{CLR_BOLD}{name}{CLR_RESET} ({genre}): {desc}" for name, genre, desc in data["fonts"]]
                    print_ascii_section("ELEGANT SERIF FONTS", font_lines)
                    hier_lines = [f"{CLR_BOLD}{tag}{CLR_RESET}: {css}" for tag, css in data["hierarchy"]]
                    print_ascii_section("TYPOGRAPHIC SCALE", hier_lines)
                    print_ascii_section("BEST PRACTICES", data["best_practices"])
                    return ""
            else:
                return f"Typography Guidelines for '{query}': Ensure line-heights are proportional (1.5 for body, 1.2 for headings) and maintain a stark size contrast between levels."
                
        elif domain == "chart":
            if "dashboard" in query_norm or "chart" in query_norm:
                data = OFFLINE_DATA["chart"]["dashboard"]
                if args.format == "markdown":
                    output = [
                        f"# {data['title']}\n",
                        "## Premium Chart Implementations",
                        "| Chart Type | Best Use Case & Visual Polish Tips |",
                        "|---|---|",
                    ]
                    for c_type, c_desc in data["charts"]:
                        output.append(f"| **{c_type}** | {c_desc} |")
                    output.append("\n## Core Visualization Principles")
                    for rule in data["principles"]:
                        output.append(f"- {rule}")
                    output.append("\n## Recommended Libraries")
                    output.append("| Library Name | System Framework | Description |")
                    output.append("|---|---|---|")
                    for lib, framework, desc in data["libraries"]:
                        output.append(f"| **{lib}** | {framework} | {desc} |")
                    return "\n".join(output)
                else:
                    print_ascii_header(data["title"])
                    chart_lines = [f"{CLR_BOLD}{c_type}{CLR_RESET}: {c_desc}" for c_type, c_desc in data["charts"]]
                    print_ascii_section("CHART TYPES", chart_lines)
                    print_ascii_section("VISUALIZATION PRINCIPLES", data["principles"])
                    lib_lines = [f"{CLR_BOLD}{lib}{CLR_RESET} ({fw}) - {desc}" for lib, fw, desc in data["libraries"]]
                    print_ascii_section("RECOMMENDED LIBRARIES", lib_lines)
                    return ""
            else:
                return f"Chart Guidelines for '{query}': Keep dashboards responsive, clean, and focus heavily on contrasting data metrics without color overload."

    # 3. STACK-SPECIFIC RESOLUTION
    if args.stack:
        stack = args.stack.lower()
        if stack == "react":
            if "form validation" in query_norm or "validation" in query_norm:
                data = OFFLINE_DATA["stack_react"]["form_validation"]
                if args.format == "markdown":
                    output = [
                        f"# {data['title']}\n",
                        "## Implementation Steps",
                    ]
                    for step in data["structure"]:
                        output.append(f"- {step}")
                    output.append("\n## Copy-Pasteable Component Code Block (`ElegantForm.tsx`)")
                    output.append(f"```tsx\n{data['code']}\n```")
                    return "\n".join(output)
                else:
                    print_ascii_header(data["title"])
                    print_ascii_section("IMPLEMENTATION STEPS", data["structure"])
                    print_ascii_section("CODE IMPLEMENTATION", data["code"].split('\n'))
                    return ""
            else:
                return f"React styling guidelines for '{query}': Keep components pure, export styled tokens, and leverage custom state hooks to update visual rendering classes."
                
        elif stack == "html-tailwind":
            if "responsive layout" in query_norm or "layout" in query_norm:
                data = OFFLINE_DATA["stack_tailwind"]["responsive_layout"]
                if args.format == "markdown":
                    output = [
                        f"# {data['title']}\n",
                        f"> {data['description']}\n",
                        "## Copy-Pasteable Complete Layout Code Block (`index.html`)"
                        f"```html\n{data['code']}\n```"
                    ]
                    return "\n".join(output)
                else:
                    print_ascii_header(data["title"])
                    print_ascii_section("LAYOUT DESCRIPTION", [data["description"]])
                    print_ascii_section("HTML TAILWIND CODE", data["code"].split('\n'))
                    return ""
            else:
                return f"Tailwind guidelines for '{query}': Use grid/flex layouts natively, keep classes ordered, and deploy md: and lg: screen modifiers for fluid responsive builds."

    # General fallback
    return f"General search result for query: '{query}' with no domain or stack filters matched."


# ==========================================
# MAIN EXECUTION CLI ENTRYPOINT
# ==========================================
def main():
    parser = argparse.ArgumentParser(
        description="UI-UX Pro Max CLI search utility. Find styles, designs, templates, and frameworks."
    )
    parser.add_argument("query", type=str, help="Search query string (e.g. 'beauty spa wellness')")
    parser.add_argument("--design-system", action="store_true", help="Generate a design system for the query theme")
    parser.add_argument("-p", "--project", type=str, help="Name of the project / brand")
    parser.add_argument("-f", "--format", type=str, choices=["ascii", "markdown"], default="ascii",
                        help="Formatting format of output: ascii or markdown (default: ascii)")
    parser.add_argument("--domain", type=str, choices=["style", "typography", "chart"],
                        help="Perform domain-specific search: style, typography, or chart")
    parser.add_argument("--stack", type=str, choices=["react", "html-tailwind"],
                        help="Perform stack-specific search: react or html-tailwind")

    args = parser.parse_args()

    # Determine if Gemini API Key is available
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("OPENAI_API_KEY")
    
    # If API key is present, attempt LLM generation
    if api_key:
        sys.stderr.write(f"{CLR_DIM}Calling Gemini API for custom dynamic UI/UX generation...{CLR_RESET}\n\n")
        options = {
            "design_system": args.design_system,
            "project": args.project,
            "format": args.format,
            "domain": args.domain,
            "stack": args.stack
        }
        api_result = call_gemini_api(api_key, args.query, options)
        if api_result:
            print(api_result)
            return

    # Fall back to curated offline database
    result = resolve_offline_query(args.query, args)
    if result:
        print(result)

if __name__ == "__main__":
    main()
