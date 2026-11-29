// Tiny file-backed store (data/db.json). Swap for SQLite/Postgres/MongoDB without touching the routes' logic.
const fs = require("fs"),
  path = require("path");
const FILE = path.join(__dirname, "..", "data", "db.json");
const fresh = () => ({ n: 1000, providers: [], requests: [], log: [] });
let db = fresh();
try {
  db = JSON.parse(fs.readFileSync(FILE, "utf8"));
} catch (e) {
  /* first run */
}
const save = () => {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
};
module.exports = {
  get db() {
    return db;
  },
  save,
  reset() {
    db = fresh();
    save();
  },
  id(prefix) {
    return prefix + ++db.n;
  },
};
