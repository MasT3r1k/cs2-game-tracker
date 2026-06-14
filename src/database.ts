import * as mysql from 'mysql2';
import bluebird from 'bluebird';
import dotenv from 'dotenv';
dotenv.config();


const poolOptions: mysql.PoolOptions = {
    supportBigNumbers: true,
    bigNumberStrings: true,
    multipleStatements: true,
    Promise: bluebird
};

if (process.env["DATABASE_URL"]) {
    poolOptions.uri = process.env["DATABASE_URL"];
} else {
    poolOptions.host = process.env["DATABASE_HOST"] ?? "localhost";
    poolOptions.port = parseInt(process.env["DATABASE_PORT"] as string) ?? 3306;
    poolOptions.user = process.env["DATABASE_USER"] ?? "root";
    poolOptions.password = process.env["DATABASE_PASS"] ?? "";
    poolOptions.database = process.env["DATABASE_DB"] ?? "steam_bot";
}

let db: mysql.Pool = mysql.createPool(poolOptions);

let dbStatus: boolean = false;


db.on("connection", () => {
    if (dbStatus) return;
    console.log("[⚡️ DATABASE]: Connected to Database.")
    dbStatus = true;
})

function initDatabase(conn: mysql.PoolConnection) {
    conn.query("SHOW TABLES LIKE 'users'", (err, results: any[]) => {
        if (!err && results.length === 0) {
            console.log("[⚡️ DATABASE]: 'users' table not found. Initializing database from database.sql...");
            const fs = require('fs');
            const path = require('path');
            const sqlPath = path.join(__dirname, '../database.sql');
            if (fs.existsSync(sqlPath)) {
                const sql = fs.readFileSync(sqlPath, 'utf8');
                conn.query(sql, (err) => {
                    if (err) {
                        console.error("[⚡️ DATABASE]: Failed to initialize database:", err);
                    } else {
                        console.log("[⚡️ DATABASE]: Database initialized successfully.");
                    }
                    conn.release();
                });
            } else {
                console.error("[⚡️ DATABASE]: database.sql not found at", sqlPath);
                conn.release();
            }
        } else {
            conn.release();
        }
    });
}

function refreshConnection() {
    db.getConnection((err: NodeJS.ErrnoException | null, conn: mysql.PoolConnection) => {
        if (err) {
            setTimeout(refreshConnection, 5000);
            return;
        }
        initDatabase(conn);
    })
}
refreshConnection()

export function getDatabaseStatus(): boolean {
    if (dbStatus === false) {
        refreshConnection();
    }
    return dbStatus;
}

export function Database(query: string, values: any[] = [], err: Function = () => {}): Promise<any> {

    return new Promise((resolve, reject) => {
        if (query) {
            db.query(query, values, (error, data, fields) => {
                // console.log(query);
                // console.log(values);
                if (error) {
                    err(error);
                    if (query.startsWith("INSERT INTO `tokens`") && error.message == "Failed to read auto-increment value from storage engine") {
                        db.query("ALTER TABLE `tokens` AUTO_INCREMENT = 1");
                        return queryDB(query, values);
                    }
                    dbStatus = false;
                    console.error(error);
                } else {
                    if (dbStatus == false) {dbStatus = true;}
                    return resolve(data);
                }
            });
        }
    });
}

const queryDB = Database;

export function withTransaction(callback: (queryFn: (q: string, v: any[]) => Promise<any>) => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
        db.getConnection((err, conn) => {
            if (err) return reject(err);
            conn.beginTransaction(async (err) => {
                if (err) {
                    conn.release();
                    return reject(err);
                }
                const queryFn = (query: string, values: any[]): Promise<any> => {
                    return new Promise((res, rej) => {
                        conn.query(query, values, (err, data) => {
                            if (err) rej(err);
                            else res(data);
                        });
                    });
                };
                try {
                    await callback(queryFn);
                    conn.commit((err) => {
                        if (err) {
                            conn.rollback(() => {
                                conn.release();
                                reject(err);
                            });
                        } else {
                            conn.release();
                            resolve();
                        }
                    });
                } catch (e) {
                    conn.rollback(() => {
                        conn.release();
                        reject(e);
                    });
                }
            });
        });
    });
}

export {queryDB, db};