import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
export function fixture(change: (db: DatabaseSync) => void) {
  const db = new DatabaseSync(
    resolve(process.env.DATA_DIR || ".data", "comiclingo.sqlite"),
  );
  try {
    // The live server and other test workers may briefly hold a SQLite write lock.
    db.exec("PRAGMA busy_timeout=5000");
    change(db);
  } finally {
    db.close();
  }
}
