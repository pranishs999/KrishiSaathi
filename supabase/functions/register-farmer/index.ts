import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface RegistrationPayload {
  full_name: string;
  phone: string;
  municipality: string;
  ward_number: number;
  tole_village?: string;
  consent_status: boolean;
  registered_at?: number;
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function validatePhone(phone: string): boolean {
  const cleaned = phone.replace(/[^0-9]/g, "");
  return /^(97|98)\d{8}$/.test(cleaned);
}

function validatePayload(value: unknown): {
  payload?: RegistrationPayload;
  error?: string;
} {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Invalid request body." };
  }

  const body = value as Record<string, unknown>;
  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone : "";
  const municipality =
    typeof body.municipality === "string" ? body.municipality.trim() : "";
  const toleVillage =
    typeof body.tole_village === "string" ? body.tole_village.trim() : "";
  const wardNumber = Number(body.ward_number);

  if (fullName.length < 2 || fullName.length > 150) {
    return { error: "कृपया मान्य किसानको नाम लेख्नुहोस्।" };
  }
  if (!validatePhone(phone)) {
    return {
      error: "कृपया ९८ वा ९७ बाट सुरु हुने १० अंकको मान्य नेपाली मोबाइल नम्बर लेख्नुहोस्।",
    };
  }
  if (!Number.isInteger(wardNumber) || wardNumber < 1 || wardNumber > 12) {
    return { error: "कृपया वडा नम्बर छान्नुहोस्।" };
  }
  if (!municipality || municipality.length > 100) {
    return { error: "गाउँपालिकाको मान्य नाम आवश्यक छ।" };
  }
  if (toleVillage.length > 200) {
    return { error: "टोल वा गाउँको नाम धेरै लामो भयो।" };
  }
  if (body.consent_status !== true) {
    return { error: "कृपया सहमति दिनुहोस्।" };
  }

  const suppliedTimestamp = Number(body.registered_at);
  return {
    payload: {
      full_name: fullName,
      phone: phone.replace(/[^0-9]/g, ""),
      municipality,
      ward_number: wardNumber,
      tole_village: toleVillage,
      consent_status: true,
      registered_at:
        Number.isSafeInteger(suppliedTimestamp) && suppliedTimestamp > 0
          ? suppliedTimestamp
          : Date.now(),
    },
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  }

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 8_192) {
    return jsonResponse({ success: false, error: "Request body too large." }, 413);
  }

  try {
    const rawBody: unknown = await req.json();
    const validation = validatePayload(rawBody);
    if (!validation.payload) {
      return jsonResponse(
        { success: false, error: validation.error ?? "Invalid registration." },
        400,
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { success: false, error: "Registration service is not configured." },
        503,
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const payload = validation.payload;

    // Insert-only: an unauthenticated caller must not be able to overwrite
    // another farmer's profile merely by knowing their phone number.
    const { data, error } = await supabase
      .from("farmer_profiles")
      .insert({
        phone: payload.phone,
        full_name: payload.full_name,
        municipality: payload.municipality,
        ward_number: payload.ward_number,
        tole_village: payload.tole_village || null,
        consent_status: payload.consent_status,
        registered_at: payload.registered_at,
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return jsonResponse(
          {
            success: false,
            already_registered: true,
            error: "यो मोबाइल नम्बर पहिले नै दर्ता भएको छ।",
          },
          409,
        );
      }
      // Do not expose database details or farmer data to public callers.
      return jsonResponse(
        { success: false, error: "डाटाबेसमा दर्ता गर्न असफल।" },
        500,
      );
    }

    return jsonResponse(
      {
        success: true,
        farmer_id: data.id,
        message: "किसान दर्ता सफल भयो।",
      },
      201,
    );
  } catch {
    return jsonResponse(
      { success: false, error: "अनपेक्षित त्रुटि भयो।" },
      400,
    );
  }
});
