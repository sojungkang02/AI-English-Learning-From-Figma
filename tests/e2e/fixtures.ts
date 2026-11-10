import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
export function fixture(change: (db: DatabaseSync) => void) {
  const db = new DatabaseSync(
    resolve(process.env.DATA_DIR || ".data", "comiclingo.sqlite"),
  );
  try {
    change(db);
  } finally {
    db.close();
  }
}
