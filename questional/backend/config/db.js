//创建连接池
import mysql from 'mysql2/promise';
const pool = mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: 'root',
    database: 'survey_db',
    port: 3306,
    
});
export default pool;