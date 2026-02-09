const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const { z } = require("zod");

const app = express();
app.use(cors());
app.use(express.json());

const db = new Database("./itservicedesk.db");

// ---------- DB SETUP ----------
db.exec(`
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  createdBy TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT,
  assignedTo TEXT
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  tag TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  serialNo TEXT,
  branch TEXT,
  assignedTo TEXT,
  notes TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT
);
`);

// ---------- VALIDATION ----------
const TicketSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  description: z.string().optional().default(""),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  createdBy: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  assignedTo: z.string().optional(),
});

const TicketUpdateSchema = TicketSchema.partial().extend({
  id: z.string().optional(),
});

const AssetSchema = z.object({
  id: z.string(),
  tag: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(["LAPTOP", "DESKTOP", "PRINTER", "POS", "NETWORK", "CCTV", "OTHER"]),
  status: z.enum(["IN_USE", "IN_STOCK", "REPAIR", "DISPOSED"]),
  serialNo: z.string().optional(),
  branch: z.string().optional(),
  assignedTo: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

const AssetUpdateSchema = AssetSchema.partial().extend({
  id: z.string().optional(),
});

// ---------- HELPERS ----------
function nowISO() {
  return new Date().toISOString();
}

// ---------- HEALTH ----------
app.get("/health", (req, res) => res.json({ ok: true }));

// ======================================
// TICKETS API
// ======================================
app.get("/api/tickets", (req, res) => {
  const rows = db.prepare("SELECT * FROM tickets ORDER BY createdAt DESC").all();
  res.json(rows);
});

app.post("/api/tickets", (req, res) => {
  const parse = TicketSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const t = parse.data;

  db.prepare(`
    INSERT INTO tickets (id, title, description, priority, status, createdBy, createdAt, updatedAt, assignedTo)
    VALUES (@id, @title, @description, @priority, @status, @createdBy, @createdAt, @updatedAt, @assignedTo)
  `).run({
    ...t,
    updatedAt: t.updatedAt ?? null,
    assignedTo: t.assignedTo ?? null,
  });

  res.json({ ok: true });
});

app.patch("/api/tickets/:id", (req, res) => {
  const id = req.params.id;
  const parse = TicketUpdateSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const current = db.prepare("SELECT * FROM tickets WHERE id=?").get(id);
  if (!current) return res.status(404).json({ error: "Ticket not found" });

  const next = { ...current, ...parse.data, updatedAt: nowISO() };

  db.prepare(`
    UPDATE tickets SET
      title=@title,
      description=@description,
      priority=@priority,
      status=@status,
      updatedAt=@updatedAt,
      assignedTo=@assignedTo
    WHERE id=@id
  `).run({
    ...next,
    assignedTo: next.assignedTo ?? null,
  });

  res.json({ ok: true });
});

app.delete("/api/tickets/:id", (req, res) => {
  const id = req.params.id;
  db.prepare("DELETE FROM tickets WHERE id=?").run(id);
  res.json({ ok: true });
});

// ======================================
// ASSETS API
// ======================================
app.get("/api/assets", (req, res) => {
  const rows = db.prepare("SELECT * FROM assets ORDER BY createdAt DESC").all();
  res.json(rows);
});

app.post("/api/assets", (req, res) => {
  const parse = AssetSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const a = parse.data;

  db.prepare(`
    INSERT INTO assets (id, tag, name, category, status, serialNo, branch, assignedTo, notes, createdAt, updatedAt)
    VALUES (@id, @tag, @name, @category, @status, @serialNo, @branch, @assignedTo, @notes, @createdAt, @updatedAt)
  `).run({
    ...a,
    serialNo: a.serialNo ?? null,
    branch: a.branch ?? null,
    assignedTo: a.assignedTo ?? null,
    notes: a.notes ?? null,
    updatedAt: a.updatedAt ?? null,
  });

  res.json({ ok: true });
});

app.patch("/api/assets/:id", (req, res) => {
  const id = req.params.id;
  const parse = AssetUpdateSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const current = db.prepare("SELECT * FROM assets WHERE id=?").get(id);
  if (!current) return res.status(404).json({ error: "Asset not found" });

  const next = { ...current, ...parse.data, updatedAt: nowISO() };

  db.prepare(`
    UPDATE assets SET
      tag=@tag,
      name=@name,
      category=@category,
      status=@status,
      serialNo=@serialNo,
      branch=@branch,
      assignedTo=@assignedTo,
      notes=@notes,
      updatedAt=@updatedAt
    WHERE id=@id
  `).run({
    ...next,
    serialNo: next.serialNo ?? null,
    branch: next.branch ?? null,
    assignedTo: next.assignedTo ?? null,
    notes: next.notes ?? null,
  });

  res.json({ ok: true });
});

app.delete("/api/assets/:id", (req, res) => {
  const id = req.params.id;
  db.prepare("DELETE FROM assets WHERE id=?").run(id);
  res.json({ ok: true });
});

// ---------- START ----------
const PORT = 5050;
app.listen(PORT, () => {
  console.log(`✅ API running on http://localhost:${PORT}`);
});
