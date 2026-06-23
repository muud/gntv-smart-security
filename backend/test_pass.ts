import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/gntv_attendance?schema=public'
});

async function testPassword() {
  const result = await pool.query("SELECT * FROM users WHERE employee_id = 'GNTV-101'");
  for (const user of result.rows) {
    const isMatch = bcrypt.compareSync('password123', user.password_hash);
    console.log(`User ID: ${user.id}, Hash: ${user.password_hash}, Match 'password123': ${isMatch}`);
    
    // what if it's admin123?
    const isMatch2 = bcrypt.compareSync('admin123', user.password_hash);
    console.log(`Match 'admin123': ${isMatch2}`);
  }
  pool.end();
}

testPassword();
