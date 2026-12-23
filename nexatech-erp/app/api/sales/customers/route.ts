import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  try {
    const { data: customers } = await supabaseAdmin
      .from("customers")
      .select("*")
      .order("nama_pelanggan");

    return NextResponse.json({ 
      success: true,
      customers: customers || [] 
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
