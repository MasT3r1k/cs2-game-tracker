import * as mysql from 'mysql2';
import bluebird, { Promise } from 'bluebird';
import dotenv from 'dotenv';
dotenv.config();


let db: mysql.Pool = mysql.createPool({
    host: process.env["DATABASE_HOST"] ?? "localhost",
    port: parseInt(process.env["DATABASE_PORT"] as string) ?? 3306,
    user: process.env["DATABASE_USER"] ?? "root",
    password: process.env["DATABASE_PASS"] ?? "root",
    database: process.env["DATABASE_DB"] ?? "steam_bot",
    supportBigNumbers: true,
    bigNumberStrings: true,
    Promise: bluebird
});

let dbStatus: boolean = false;


db.on("connection", () => {
    if (dbStatus) return;
    console.log("[⚡️ DATABASE]: Connected to Database.")
    dbStatus = true;
})

function refreshConnection() {
    db.getConnection((err: NodeJS.ErrnoException | null, conn: mysql.PoolConnection) => {
        if (err) {
            return refreshConnection();
        }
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

export {queryDB, db};