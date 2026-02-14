const { db, initDb } = require("./db");

initDb();

// Usuário demo
db.prepare("INSERT OR IGNORE INTO users (username, password) VALUES (?, ?)").run("admin", "admin123");

// Residentes demo
const residents = [
  { name: "Ana Souza", room: "101" },
  { name: "João Pereira", room: "102" }
];
for (const r of residents) {
  db.prepare("INSERT INTO residents (name, room) VALUES (?, ?)").run(r.name, r.room);
}

// Medicamentos demo
const meds = ["Losartana", "Metformina", "Omeprazol"];
for (const m of meds) {
  db.prepare("INSERT INTO medications (name) VALUES (?)").run(m);
}

// Prescrições demo
const ana = db.prepare("SELECT id FROM residents WHERE name=?").get("Ana Souza").id;
const joao = db.prepare("SELECT id FROM residents WHERE name=?").get("João Pereira").id;

const los = db.prepare("SELECT id FROM medications WHERE name=?").get("Losartana").id;
const met = db.prepare("SELECT id FROM medications WHERE name=?").get("Metformina").id;

db.prepare(`
  INSERT INTO prescriptions (resident_id, medication_id, dosage, frequency)
  VALUES (?, ?, ?, ?)
`).run(ana, los, "1 comp", "08:00,20:00");

db.prepare(`
  INSERT INTO prescriptions (resident_id, medication_id, dosage, frequency)
  VALUES (?, ?, ?, ?)
`).run(joao, met, "1 comp", "07:00,19:00");

console.log("Seed concluído. Login: admin / admin123");
