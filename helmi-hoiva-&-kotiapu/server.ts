import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Load Firebase config for REST API calls
  const firebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf-8'));
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId;

  // Helper to fetch settings from Firestore REST API
  async function getAppSettings() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

    try {
      const apiKey = firebaseConfig.apiKey;
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/settings/app?key=${apiKey}&t=${Date.now()}`;
      const response = await fetch(url, { 
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        console.error("Firestore REST API error:", response.status);
        return null;
      }
      const data = await response.json();
      if (!data || !data.fields) return null;
      
      const fields = data.fields;
      return {
        logoUrl: fields.logoUrl?.stringValue || null,
        companyName: fields.companyName?.stringValue || "Helmi Hoiva & Kotiapu",
        themeColor: fields.themeColor?.stringValue || "#0A7F5A"
      };
    } catch (error) {
      clearTimeout(timeoutId);
      console.error("Error fetching settings from Firestore:", error);
      return null;
    }
  }

  // Serve service-worker.js with no-cache headers
  app.get("/service-worker.js", (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(process.cwd(), 'public', 'service-worker.js'));
  });

  // Dynamic manifest.json
  app.get("/manifest.json", async (req, res) => {
    const settings = await getAppSettings();
    const companyName = settings?.companyName || "Helmi Hoiva & Kotiapu";
    const themeColor = settings?.themeColor || "#0A7F5A";
    
    const logoUrl = settings?.logoUrl || "https://cdn-icons-png.flaticon.com/512/3063/3063176.png";
    const iconSrc = settings?.logoUrl ? `/logo.png?v=${Date.now()}` : logoUrl;

    const manifest = {
      name: companyName,
      short_name: companyName,
      description: "Finnish home care and cleaning company",
      start_url: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: themeColor,
      orientation: "portrait",
      icons: [
        {
          src: iconSrc,
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable"
        },
        {
          src: iconSrc,
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable"
        }
      ]
    };
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json(manifest);
  });

  // Proxy route for the logo to serve it as a real image file
  app.get("/logo.png", async (req, res) => {
    const settings = await getAppSettings();
    if (settings?.logoUrl && settings.logoUrl.startsWith('data:image')) {
      const base64Data = settings.logoUrl.split(',')[1];
      const img = Buffer.from(base64Data, 'base64');
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': img.length,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      res.end(img);
    } else if (settings?.logoUrl) {
      // If it's an external URL, redirect to it
      res.redirect(settings.logoUrl);
    } else {
      // Fallback to default icon
      res.redirect("https://cdn-icons-png.flaticon.com/512/3063/3063176.png");
    }
  });

  // Apple touch icon
  app.get("/apple-touch-icon.png", async (req, res) => {
    res.redirect("/logo.png?v=3");
  });

  // Favicon
  app.get("/favicon.ico", (req, res) => {
    res.redirect("/logo.png?v=3");
  });

  // Environment detection
  const distPath = path.join(process.cwd(), 'dist');
  const isProduction = process.env.NODE_ENV === "production";
  console.log(`Starting server in ${isProduction ? 'production' : 'development'} mode`);

  // Vite middleware for development
  if (!isProduction) {
    console.log("Using Vite development middleware");
    const vite = await createViteServer({
      server: { 
        middlewareMode: true
      },
      appType: "custom", // Use custom to explicitly handle index.html transformation
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      const url = req.originalUrl;
      // Skip if it looks like a file request that vite.middlewares should have caught
      if (url.includes('.') && !url.endsWith('.html')) return next();
      
      try {
        let template = fs.readFileSync(path.resolve(__dirname, "index.html"), "utf-8");
        // Apply Vite HTML transforms
        template = await vite.transformIndexHtml(url, template);
        // Send the transformed HTML with NO CACHE headers
        res.status(200).set({ 
          "Content-Type": "text/html",
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0",
          "Surrogate-Control": "no-store"
        }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    console.log(`Serving static files from ${distPath}`);
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Production build not found. Please run 'npm run build' first.");
      }
    });
  }

  // Final catch-all for debugging
  app.use((req, res, next) => {
    next();
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
