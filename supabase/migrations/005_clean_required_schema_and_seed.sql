-- Migration 005: create the farmer profile table required by the registration Edge Function.
-- This is additive and safe for projects where the table was created manually already.
-- Public clients must never read or write farmer profiles directly. Registration is
-- handled by the register-farmer Edge Function using the server-side service role.

CREATE TABLE IF NOT EXISTS public.farmer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone TEXT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    -- Retained for compatibility with the Django admin model. The Android
    -- registration flow does not set or use an MPIN.
    mpin_hash TEXT,
    municipality VARCHAR(100) NOT NULL DEFAULT 'बकैया गाउँपालिका, मकवानपुर',
    ward_number INTEGER NOT NULL DEFAULT 1 CHECK (ward_number BETWEEN 1 AND 12),
    tole_village VARCHAR(200),
    consent_status BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at BIGINT NOT NULL DEFAULT ((EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    land_unit_preference VARCHAR(20) NOT NULL DEFAULT 'ropani',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT farmer_profiles_phone_unique UNIQUE (phone),
    CONSTRAINT farmer_profiles_phone_format CHECK (phone ~ '^(97|98)[0-9]{8}$'),
    CONSTRAINT farmer_profiles_name_not_blank CHECK (char_length(BTRIM(full_name)) >= 2)
);

CREATE INDEX IF NOT EXISTS farmer_profiles_ward_idx
    ON public.farmer_profiles (municipality, ward_number);

-- Deny all client-side access even before migration 006 applies its final grants/policies.
ALTER TABLE public.farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_profiles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.farmer_profiles FROM anon, authenticated;
