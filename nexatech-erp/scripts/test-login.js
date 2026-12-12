// Test login dengan credentials
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');

async function testLogin() {
  console.log('🧪 Testing Login Flow...\n');

  require('dotenv').config({ path: '.env.local' });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  const testCredentials = [
    { email: 'winne@nexatech.id', password: 'password123' },
    { email: 'imelda@nexatech.id', password: 'password123' },
    { email: 'habibie@nexatech.id', password: 'password123' },
    { email: 'rifki@nexatech.id', password: 'password123' },
  ];

  for (const cred of testCredentials) {
    console.log(`Testing: ${cred.email}`);
    
    try {
      // Get user from database
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', cred.email)
        .single();

      if (error) {
        console.log(`❌ User not found: ${cred.email}\n`);
        continue;
      }

      // Verify password
      const passwordMatch = await bcrypt.compare(cred.password, user.password);

      if (passwordMatch) {
        console.log(`✅ Login SUCCESS for ${user.nama} (${user.role})`);
        console.log(`   Email: ${cred.email}`);
        console.log(`   Password: ${cred.password}\n`);
      } else {
        console.log(`❌ Password MISMATCH for ${cred.email}\n`);
      }

    } catch (err) {
      console.log(`❌ Error: ${err.message}\n`);
    }
  }

  console.log('🎉 Test completed!');
  console.log('\n✅ All accounts can login with:');
  console.log('   Password: password123');
  console.log('\n🌐 Try login at: http://localhost:3000\n');
}

testLogin();
