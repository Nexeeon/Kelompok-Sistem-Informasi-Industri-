// Script untuk update password users di Supabase
const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');

async function fixPasswords() {
  console.log('🔧 Fixing user passwords in Supabase...\n');

  // Load env variables
  require('dotenv').config({ path: '.env.local' });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  // Generate password hash untuk "password123"
  const correctHash = bcrypt.hashSync('password123', 10);
  console.log('✅ Generated password hash for "password123"');
  console.log(`   Hash: ${correctHash}\n`);

  try {
    // Get all users
    const { data: users, error: getUsersError } = await supabase
      .from('users')
      .select('id, email, nama');

    if (getUsersError) {
      console.error('❌ Error getting users:', getUsersError.message);
      return;
    }

    console.log(`📋 Found ${users.length} users to update:\n`);

    // Update password untuk setiap user
    for (const user of users) {
      const { error: updateError } = await supabase
        .from('users')
        .update({ password: correctHash })
        .eq('id', user.id);

      if (updateError) {
        console.error(`❌ Error updating ${user.email}:`, updateError.message);
      } else {
        console.log(`✅ Updated password for: ${user.nama} (${user.email})`);
      }
    }

    console.log('\n🎉 All passwords updated successfully!');
    console.log('\n✅ Now you can login with:');
    console.log('   Email: winne@nexatech.id (or any other user)');
    console.log('   Password: password123\n');

  } catch (error) {
    console.error('\n❌ Unexpected error:', error.message);
  }
}

fixPasswords();
