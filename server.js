import express from "express";
import sqlite3pkg from "sqlite3";
import cookieParser from "cookie-parser";

const sqlite3 = sqlite3pkg.verbose();
const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());
app.use(cookieParser());

// DB setup
const db = new sqlite3.Database("./data.db");
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS passages (
    day TEXT PRIMARY KEY,
    text TEXT NOT NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_user TEXT,
    text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// seed dummy data
db.get("SELECT COUNT(*) AS c FROM passages", (err, row) => {
  if ((row?.c ?? 0) === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    db.run("INSERT OR IGNORE INTO passages(day,text) VALUES (?,?)", [
      today,
      "Revised maths mock test and physics optics chapter.",
    ]);
    db.run("INSERT OR IGNORE INTO passages(day,text) VALUES (?,?)", [
      y,
      "Yesterday’s chemistry formulas and JEE problems review.",
    ]);
  }
});

// allow frontend access (CORS)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  next();
});

// ROUTES
app.get("/passages", (req, res) => {
  db.all(
    "SELECT day, text FROM passages ORDER BY day DESC LIMIT 2",
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ ok: false, error: "db" });
      res.json({ ok: true, passages: rows });
    }
  );
});

app.post("/admin/passage", (req, res) => {
  const { day, text } = req.body || {};
  if (!day || !text)
    return res.status(400).json({ ok: false, error: "missing" });
  db.run(
    "INSERT OR REPLACE INTO passages(day,text) VALUES (?,?)",
    [day, text],
    (err) => {
      if (err) return res.status(500).json({ ok: false, error: "db" });
      res.json({ ok: true });
    }
  );
});

// delete a passage by date
app.delete("/admin/passage/:day", (req, res) => {
  const day = req.params.day;
  if (!day) return res.status(400).json({ ok: false, error: "missing day" });
  db.run("DELETE FROM passages WHERE day = ?", [day], function (err) {
    if (err) return res.status(500).json({ ok: false, error: "db" });
    if (this.changes === 0)
      return res.status(404).json({ ok: false, error: "not found" });
    res.json({ ok: true, deleted: day });
  });
});


app.get("/", (req, res) => {
  res.send("Backend is live");
});

app.listen(PORT, () =>
  console.log(`Backend running on http://localhost:${PORT}`)
);
