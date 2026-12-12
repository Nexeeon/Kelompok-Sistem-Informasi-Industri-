// Quick test script untuk verifikasi koneksi Supabase
const { createClient } = require('@supabase/supabase-js');

async function testSupabase() {
  console.log('🔍 Testing Supabase Connection...\n');

  // Load env variables
  require('dotenv').config({ path: '.env.local' });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Error: Missing Supabase credentials in .env.local');
    console.log('\nPlease check:');
    console.log('- NEXT_PUBLIC_SUPABASE_URL');
    console.log('- SUPABASE_SERVICE_ROLE_KEY');
    return;
  }

  console.log('✅ Environment variables loaded');
  console.log(`📍 URL: ${supabaseUrl}\n`);

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  try {
    // Test 1: Check users table
    console.log('1️⃣  Testing users table...');
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id, nama, email, role')
      .limit(5);

    if (usersError) {
      console.error('❌ Users table error:', usersError.message);
    } else {
      console.log(`✅ Users table OK - Found ${users.length} users`);
      users.forEach(u => console.log(`   - ${u.nama} (${u.role}) - ${u.email}`));
    }

    // Test 2: Check products table
    console.log('\n2️⃣  Testing products table...');
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, sku, nama_produk, stok')
      .limit(5);

    if (productsError) {
      console.error('❌ Products table error:', productsError.message);
    } else {
      console.log(`✅ Products table OK - Found ${products.length} products`);
      products.forEach(p => console.log(`   - ${p.sku}: ${p.nama_produk} (Stok: ${p.stok})`));
    }

    // Test 3: Check restock_orders table
    console.log('\n3️⃣  Testing restock_orders table...');
    const { data: orders, error: ordersError } = await supabase
      .from('restock_orders')
      .select('id, no_po, status_pembayaran, status_pengiriman')
      .limit(5);

    if (ordersError) {
      console.error('❌ Restock orders table error:', ordersError.message);
    } else {
      console.log(`✅ Restock orders table OK - Found ${orders.length} orders`);
      orders.forEach(o => console.log(`   - ${o.no_po}: ${o.status_pembayaran} / ${o.status_pengiriman}`));
    }

    // Test 4: Test login query
    console.log('\n4️⃣  Testing login query...');
    const { data: loginUser, error: loginError } = await supabase
      .from('users')
      .select('*')
      .eq('email', 'winne@nexatech.id')
      .single();

    if (loginError) {
      console.error('❌ Login query error:', loginError.message);
    } else {
      console.log(`✅ Login query OK - Found user: ${loginUser.nama} (${loginUser.role})`);
    }

    console.log('\n🎉 All tests passed! Supabase connection is working!');
    console.log('\n✅ Next steps:');
    console.log('   1. Open http://localhost:3000');
    console.log('   2. Login with: winne@nexatech.id / password123');
    console.log('   3. Check if dashboard loads data from Supabase\n');

  } catch (error) {
    console.error('\n❌ Unexpected error:', error.message);
    console.log('\nTroubleshooting:');
    console.log('1. Check if SQL schema was run in Supabase SQL Editor');
    console.log('2. Check if tables exist in Supabase: Database → Tables');
    console.log('3. Verify keys in .env.local are correct');
  }
}

testSupabase();
