const path = require("path");
const express = require("express");
const { initDb } = require("./db");
const { router } = require("./routes");

initDb();

const app = express();
app.use(express.json());

// API
app.use("/api", router);

// Site (front simples)
app.use("/", express.static(path.join(__dirname, "..", "public")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`MedControl ILPI running on http://localhost:${PORT}`));
