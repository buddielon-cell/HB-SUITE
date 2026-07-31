import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import morgan from "morgan";
import { CustomerSchema, TransactionSchema } from "./src/types.ts";
import type { Customer, Transaction, AuditEntry, SystemSettings } from "./src/types.ts";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // In-memory data store (simulating a database)
  let customers: Customer[] = [
    {id:'C001',accNo:'4021000490',name:'ADEBAYO ESTHER FUNMILAYO',phone:'08056781234',address:'60 Babaewe Street by Last Bus Stop, Ago Okota',officer:'OSENI FUNMILOLA',type:'SOFTHELP Savings Account',principal:100000,rate:5,duration:'6 Months',collateral:'Personal Guarantee',status:'active',createdAt:'2018-05-21',notes:'',bvn:'',occupation:'Petty Trader',nok:'Adebayo Tunde 08012345678',guarantor:'FATAI IBRAHIM',guarantorPhone:'08022334455',procFee:1500,mgmtFee:1500,handFee:1000},
    {id:'C002',accNo:'4021000491',name:'IBRAHIM ABDULLAHI MUSA',phone:'07031234567',address:'14 Oke-Arin Street, Isale Eko, Lagos',officer:'ADEYEMI BOLA',type:'HBX Loan Account',principal:250000,rate:4,duration:'12 Months',collateral:'Land Title (Ondo State)',status:'active',createdAt:'2019-03-10',notes:'Verified land document',bvn:'',occupation:'Livestock Trader',nok:'Musa Ibrahim 07099887766',guarantor:'ABUBAKAR SANI',guarantorPhone:'08033221100',procFee:3750,mgmtFee:3750,handFee:2000},
  ];

  let transactions: Transaction[] = [
    {id:'T001',cid:'C001',accNo:'4021000490',type:'LOAN DISBURSEMENT',desc:'Loan - Capital Disbursement',ref:'LNNA8/202',dir:'credit',amount:100000,date:'2018-05-21'},
    {id:'T002',cid:'C001',accNo:'4021000490',type:'PROCESSING FEE',desc:'Loan - PROCESSING FEE',ref:'LNNA8/202',dir:'debit',amount:1500,date:'2018-05-21'},
  ];

  let auditLogs: AuditEntry[] = [];
  let settings: SystemSettings = {
    tenantName: "HBX Capital",
    tagline: "World Banking Suite",
    rc: "RC: 8825406",
    address: "1st Floor Awolowo House, Obafemi Awolowo Way, Ikeja, Lagos",
    phone: "08038501918",
    expiryDate: "2027-12-31",
    commission: 0.5,
    defaultRate: 5,
    defaultProcFee: 1500
  };

  // API Routes
  app.get("/api/customers", (req, res) => {
    res.json(customers);
  });

  app.post("/api/customers", (req, res) => {
    try {
      const newCustomer = CustomerSchema.parse(req.body);
      customers.push(newCustomer);
      res.status(201).json(newCustomer);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(400).json({ error: "Invalid customer data" });
      }
    }
  });

  app.get("/api/transactions", (req, res) => {
    res.json(transactions);
  });

  app.post("/api/transactions", (req, res) => {
    try {
      const newTxn = TransactionSchema.parse(req.body);
      transactions.push(newTxn);
      res.status(201).json(newTxn);
    } catch (error) {
      if (error instanceof Error) {
        res.status(400).json({ error: error.message });
      } else {
        res.status(400).json({ error: "Invalid transaction data" });
      }
    }
  });

  app.get("/api/settings", (req, res) => {
    res.json(settings);
  });

  app.post("/api/settings", (req, res) => {
    settings = { ...settings, ...req.body };
    res.json(settings);
  });

  app.get("/api/audit", (req, res) => {
    res.json(auditLogs);
  });

  // ── Ollama proxy ──────────────────────────────────────────────────
  // Keeps the local/private Ollama host off the public client bundle and
  // sidesteps CORS entirely — the browser only ever talks to same-origin /api.
  const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";

  app.get("/api/ollama/status", async (_req, res) => {
    try {
      const r = await fetch(`${OLLAMA_HOST}/api/version`);
      if (!r.ok) throw new Error(`status ${r.status}`);
      const data = await r.json();
      res.json({ online: true, version: data.version });
    } catch (err: any) {
      res.json({ online: false, error: err.message });
    }
  });

  app.get("/api/ollama/tags", async (_req, res) => {
    try {
      const r = await fetch(`${OLLAMA_HOST}/api/tags`);
      const data = await r.json();
      res.json(data);
    } catch (err: any) {
      res.status(502).json({ error: "Ollama unreachable: " + err.message });
    }
  });

  // Streams NDJSON pull progress straight through to the client.
  app.post("/api/ollama/pull", async (req, res) => {
    try {
      const upstream = await fetch(`${OLLAMA_HOST}/api/pull`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: req.body.name, stream: true }),
      });
      res.setHeader("Content-Type", "application/x-ndjson");
      if (!upstream.body) { res.status(502).end(); return; }
      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(decoder.decode(value));
      }
      res.end();
    } catch (err: any) {
      res.status(502).json({ error: "Ollama pull failed: " + err.message });
    }
  });

  app.delete("/api/ollama/models/:name", async (req, res) => {
    try {
      const r = await fetch(`${OLLAMA_HOST}/api/delete`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: req.params.name }),
      });
      res.status(r.ok ? 200 : 502).json({ ok: r.ok });
    } catch (err: any) {
      res.status(502).json({ error: err.message });
    }
  });

  app.post("/api/ollama/chat", async (req, res) => {
    try {
      const r = await fetch(`${OLLAMA_HOST}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...req.body, stream: false }),
      });
      const data = await r.json();
      res.status(r.ok ? 200 : 502).json(data);
    } catch (err: any) {
      res.status(502).json({ error: "Ollama chat failed: " + err.message });
    }
  });

  app.post("/api/ollama/embeddings", async (req, res) => {
    try {
      const r = await fetch(`${OLLAMA_HOST}/api/embeddings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: req.body.model, prompt: req.body.prompt }),
      });
      const data = await r.json();
      res.status(r.ok ? 200 : 502).json(data);
    } catch (err: any) {
      res.status(502).json({ error: "Ollama embeddings failed: " + err.message });
    }
  });

  // ── Knowledge pack ingestion ────────────────────────────────────────
  // Server-side fetch avoids browser CORS restrictions on arbitrary sites,
  // and does a light HTML → text extraction so pasted URLs become usable
  // knowledge instead of a wall of markup.
  app.post("/api/knowledge/fetch-url", async (req, res) => {
    const { url } = req.body || {};
    if (!url || typeof url !== "string") {
      res.status(400).json({ error: "Missing url" });
      return;
    }
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) throw new Error("Only http/https URLs are allowed");

      const r = await fetch(url, {
        headers: { "User-Agent": "HBX-Suite-KnowledgeBot/1.0 (+https://hbx.local)" },
        redirect: "follow",
      });
      if (!r.ok) throw new Error(`Fetch failed with status ${r.status}`);
      const contentType = r.headers.get("content-type") || "";
      const raw = await r.text();

      let title = parsed.hostname;
      let text = raw;

      if (contentType.includes("html") || /<html/i.test(raw)) {
        const titleMatch = raw.match(/<title[^>]*>([^<]*)<\/title>/i);
        if (titleMatch) title = titleMatch[1].trim();

        text = raw
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<!--[\s\S]*?-->/g, " ")
          .replace(/<(br|p|div|li|h[1-6]|tr)[^>]*>/gi, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&#39;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/[ \t]+/g, " ")
          .replace(/\n\s*\n\s*\n+/g, "\n\n")
          .trim();
      }

      // Cap ingestion size so a single page can't blow out the knowledge base.
      const MAX_CHARS = 60000;
      if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + "\n\n[...truncated...]";

      res.json({ title, text, url, contentType });
    } catch (err: any) {
      res.status(502).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
