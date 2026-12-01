# 🍁 MAPLE STYLE | Fashion Store

**Tu estilo, tu mejor versión.**

Tienda online profesional de moda, calzado, conjuntos urbanos, carteras y relojes desarrollada con **React 19 + TypeScript + Vite + Supabase (PostgreSQL, Auth & Storage WebP) + Cloudflare Pages**.

## 🌐 Enlaces Oficiales

- **Tienda Pública:** `https://maplestyle.ddns.net` / `https://maplestyle.pages.dev`
- **Panel de Administración:** `https://maplestyle.ddns.net/admin` / `https://maplestyle.pages.dev/admin`

## ✨ Características Principales

- **Catálogo en Vivo con Supabase:** +180 productos optimizados en formato WebP ultraligero, organizados por departamentos y categorías.
- **Doble Moneda en Tiempo Real (USD / MN):** Selector instantáneo entre USD, MN o vista combinada con tasa configurable desde `/admin`.
- **Filtros Inteligentes y Búsqueda Cubana:** Filtro rápido por talla (`XS`–`XXL`, `36`–`43`), rango de precios, favoritos, sinónimos (*suecas, pullover, desmangada, shorpeta, licra, mono, abrigo*) y Estilista Virtual integrado.
- **Bolsa de Compra + Pedidos a Domicilio por WhatsApp:** Registro de pedidos con código único (`MS-XXXX`), seguimiento de estado en vivo y ticket detallado directo a WhatsApp.
- **Vista Previa OpenGraph Dinámica:** Al compartir cualquier enlace de producto (`/?p=MAP-XXX`) en WhatsApp o Telegram, se muestra automáticamente la foto, nombre y precio de esa prenda.
- **Panel Admin Completo (`/admin`):**
  - Subida individual y subida múltiple de fotos con compresión WebP automática en el navegador.
  - Edición rápida de precios en línea y 32 plantillas de tarifas masivas.
  - Gestión de pedidos a domicilio, categorías, textos de portada, horarios, tasa USD→MN y WhatsApp.

## 🚀 Desarrollo Local

```bash
npm install
npm run dev
```

## 📦 Compilación y Despliegue (Cloudflare Pages)

```bash
npm run build
npx wrangler pages deploy dist --project-name maplestyle --branch main
```
