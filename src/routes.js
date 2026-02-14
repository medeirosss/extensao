const express = require("express");
const { db } = require("./db");

const router = express.Router();

// Helpers
function requireAuth(req, res, next) {
  if (req.headers["x-auth"] !== "ok") {
    return res.status(401).json({ error: "Unauthorized (demo auth)" });
  }
  next();
}

// --- AUTH (demo) ---
router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Missing credentials" });

  const row = db.prepare("SELECT id, username FROM users WHERE username=? AND password=?").get(username, password);
  if (!row) return res.status(401).json({ error: "Invalid login" });

  // Para MVP acadêmico, usamos token simplificado (não usar em produção)
  return res.json({ token: "ok", user: row });
});

// --- RESIDENTS ---
router.get("/residents", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM residents ORDER BY name").all();
  res.json(rows);
});

router.post("/residents", requireAuth, (req, res) => {
  const { name, room } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required" });
  const info = db.prepare("INSERT INTO residents (name, room) VALUES (?, ?)").run(name, room || null);
  res.json({ id: info.lastInsertRowid });
});

// --- MEDICATIONS ---
router.get("/medications", requireAuth, (req, res) => {
  const rows = db.prepare("SELECT * FROM medications ORDER BY name").all();
  res.json(rows);
});

router.post("/medications", requireAuth, (req, res) => {
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required" });
  const info = db.prepare("INSERT INTO medications (name) VALUES (?)").run(name);
  res.json({ id: info.lastInsertRowid });
});

// --- PRESCRIPTIONS ---
router.get("/prescriptions", requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, r.name AS resident_name, m.name AS medication_name
    FROM prescriptions p
    JOIN residents r ON r.id=p.resident_id
    JOIN medications m ON m.id=p.medication_id
    WHERE p.active=1
    ORDER BY r.name, m.name
  `).all();
  res.json(rows);
});

router.post("/prescriptions", requireAuth, (req, res) => {
  const { resident_id, medication_id, dosage, frequency } = req.body || {};
  if (!resident_id || !medication_id || !dosage || !frequency) {
    return res.status(400).json({ error: "resident_id, medication_id, dosage, frequency are required" });
  }
  const info = db.prepare(`
    INSERT INTO prescriptions (resident_id, medication_id, dosage, frequency)
    VALUES (?, ?, ?, ?)
  `).run(resident_id, medication_id, dosage, frequency);
  res.json({ id: info.lastInsertRowid });
});

// --- DASHBOARD (pendências do dia) ---
router.get("/dashboard/today", requireAuth, (req, res) => {
  const today = req.query.date; // opcional: YYYY-MM-DD
  const date = today || new Date().toISOString().slice(0, 10);

  // Expande horários da frequência (08:00,20:00) no front-end.
  const presc = db.prepare(`
    SELECT p.id AS prescription_id, p.dosage, p.frequency,
           r.name AS resident_name, r.room,
           m.name AS medication_name
    FROM prescriptions p
    JOIN residents r ON r.id=p.resident_id
    JOIN medications m ON m.id=p.medication_id
    WHERE p.active=1
    ORDER BY r.name, m.name
  `).all();

  const done = db.prepare(`
    SELECT prescription_id, admin_time, status
    FROM administrations
    WHERE admin_date=?
  `).all(date);

  res.json({ date, prescriptions: presc, administrations: done });
});

// --- ADMINISTRATIONS ---
router.post("/administrations", requireAuth, (req, res) => {
  const { prescription_id, admin_date, admin_time, status, notes } = req.body || {};
  if (!prescription_id || !admin_date || !admin_time || !status) {
    return res.status(400).json({ error: "prescription_id, admin_date, admin_time, status are required" });
  }
  const info = db.prepare(`
    INSERT INTO administrations (prescription_id, admin_date, admin_time, status, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(prescription_id, admin_date, admin_time, status, notes || null);

  res.json({ id: info.lastInsertRowid });
});

// --- REPORT (CSV simples semanal) ---
router.get("/reports/weekly.csv", requireAuth, (req, res) => {
  const from = req.query.from; // YYYY-MM-DD
  const to = req.query.to;     // YYYY-MM-DD
  if (!from || !to) return res.status(400).send("Use ?from=YYYY-MM-DD&to=YYYY-MM-DD");

  const rows = db.prepare(`
    SELECT a.admin_date, a.admin_time, a.status, a.notes,
           r.name AS resident, r.room,
           m.name AS medication, p.dosage
    FROM administrations a
    JOIN prescriptions p ON p.id=a.prescription_id
    JOIN residents r ON r.id=p.resident_id
    JOIN medications m ON m.id=p.medication_id
    WHERE a.admin_date BETWEEN ? AND ?
    ORDER BY a.admin_date, a.admin_time, r.name
  `).all(from, to);

  const header = "admin_date,admin_time,status,resident,room,medication,dosage,notes\n";
  const csv = header + rows.map(x => {
    const safe = (v) => String(v ?? "").replaceAll('"', '""');
    return [
      x.admin_date, x.admin_time, x.status,
      `"${safe(x.resident)}"`,
      `"${safe(x.room)}"`,
      `"${safe(x.medication)}"`,
      `"${safe(x.dosage)}"`,
      `"${safe(x.notes)}"`
    ].join(",");
  }).join("\n") + "\n";

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(csv);
});

module.exports = { router };
