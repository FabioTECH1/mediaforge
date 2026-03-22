# MediaForge

<p align="center">
  <img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo">
</p>

<p align="center">
  <strong>A modern media processing toolkit built with Laravel, Inertia.js, React, and TypeScript</strong>
</p>

<p align="center">
  <a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
  <a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
  <a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
  <a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## 🚀 Overview

MediaForge is a comprehensive media processing application that provides tools for PDF manipulation, image conversion, audio processing, and file compression. Built with modern web technologies, it offers a seamless single-page application experience with real-time processing feedback.

## ✨ Features

- **📁 File Processing**: Upload and process multiple file types
- **🔄 Format Conversion**: Convert between various media formats
- **📊 PDF Tools**: Merge, split, and compress PDF documents
- **🖼️ Image Processing**: Resize, compress, and convert images
- **🎵 Audio Tools**: Audio format conversion and compression
- **⚡ Real-time Progress**: Live updates on processing status
- **🔒 Secure Routing**: Type-safe routing with Ziggy and route filtering
- **🎨 Modern UI**: Built with Shadcn UI components and Tailwind CSS v4
- **📱 Responsive Design**: Works seamlessly on all devices

## 🛠️ Tech Stack

**Backend:**
- Laravel 13
- PHP 8.4
- Inertia.js v2
- Ziggy for type-safe routing

**Frontend:**
- React 19 with TypeScript
- Inertia.js React adapter
- Shadcn UI component library
- Tailwind CSS v4
- Framer Motion for animations

**Development:**
- Vite for bundling
- Laravel Pint for code formatting
- Pest for testing
- Laravel Boost for AI-assisted development

## 📁 Project Structure

```
mediaforge/
├── app/
│   ├── Http/
│   │   ├── Controllers/     # API controllers
│   │   └── Middleware/      # Inertia middleware
│   └── Models/
├── resources/
│   ├── js/
│   │   ├── Pages/           # Inertia pages (React components)
│   │   ├── components/      # React components
│   │   │   ├── ui/         # 49+ Shadcn UI components
│   │   │   └── custom/     # 10+ custom components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/            # Utilities and helpers
│   │   └── types/          # TypeScript type definitions
│   └── views/              # Blade templates
├── routes/                  # Laravel routes
├── lovable-export/          # Original React app (backup, gitignored)
└── public/build/           # Compiled assets
```

## 🚀 Quick Start

### Prerequisites
- PHP 8.4+
- Composer
- Node.js 18+ and npm
- MySQL/PostgreSQL/SQLite

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd mediaforge
   ```

2. **Install PHP dependencies**
   ```bash
   composer install
   ```

3. **Install JavaScript dependencies**
   ```bash
   npm install
   ```

4. **Configure environment**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```
   
   Update `.env` with your database credentials.

5. **Generate Ziggy TypeScript definitions**
   ```bash
   npm run ziggy
   ```

6. **Build assets**
   ```bash
   npm run build
   ```

7. **Start development servers**
   ```bash
   # Terminal 1: Laravel server
   php artisan serve
   
   # Terminal 2: Vite dev server
   npm run dev
   ```

8. **Visit the application**
   Open `http://localhost:8000` in your browser.

## 🎯 Development Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with Ziggy watcher |
| `npm run build` | Build for production |
| `npm run ziggy` | Generate Ziggy TypeScript definitions |
| `php artisan serve` | Start Laravel development server |
| `vendor/bin/pint` | Format PHP code with Laravel Pint |
| `php artisan test` | Run Pest tests |

## 🔧 Configuration

### TypeScript & Path Aliases
- TypeScript config: `tsconfig.json`
- Path alias `@/` maps to `resources/js/`
- Ziggy TypeScript definitions auto-generated on route changes

### Route Filtering
Routes are filtered for security using the `HandleInertiaRequests` middleware. Only explicitly exposed routes are available to the client.

### Styling
- Tailwind CSS v4 with custom theme
- CSS variables for theming
- Shadcn UI components with consistent design system

## 📱 Pages & Features

### Home Page (`/`)
- Tool grid with animated cards
- File upload zone
- Active job tracking
- Real-time progress indicators

### Tool Pages (`/tool/{toolId}`)
- Dynamic tool configuration
- File upload and processing
- Real-time status updates
- Download processed files

### API Endpoints
- `POST /api/tools/{toolId}/process` - Process files
- `GET /api/tools/{jobId}/status` - Check processing status
- `GET /api/tools/{jobId}/progress` - Get progress updates
- `POST /api/download` - Download processed files

## 🧪 Testing

```bash
# Run all tests
php artisan test

# Run specific test
php artisan test --filter=TestName

# Run with coverage
php artisan test --coverage
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

This project is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).

## 🙏 Acknowledgments

- [Laravel](https://laravel.com) - The PHP framework
- [Inertia.js](https://inertiajs.com) - Server-driven single-page apps
- [Shadcn UI](https://ui.shadcn.com) - Beautifully designed components
- [Tailwind CSS](https://tailwindcss.com) - Utility-first CSS framework
- [Ziggy](https://github.com/tighten/ziggy) - Laravel route helpers for JavaScript

---

<p align="center">
  Built with ❤️ using Laravel, Inertia.js, React, and TypeScript
</p>