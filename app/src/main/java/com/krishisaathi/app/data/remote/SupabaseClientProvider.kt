package com.krishisaathi.app.data.remote

import com.krishisaathi.app.BuildConfig
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import java.net.URI

/**
 * Creates the public Android Supabase client.
 *
 * Only the project URL and public anon/publishable key belong in the app.
 * Service-role keys must remain in server-side Edge Function secrets.
 */
object SupabaseClientProvider {

    fun createClientOrNull(
        url: String = BuildConfig.SUPABASE_URL,
        key: String = BuildConfig.SUPABASE_ANON_KEY
    ): SupabaseClient? {
        val trimmedUrl = url.trim()
        val trimmedKey = key.trim()

        val parsedUrl = runCatching { URI(trimmedUrl) }.getOrNull()
        val validUrl = parsedUrl != null &&
            parsedUrl.scheme.equals("https", ignoreCase = true) &&
            !parsedUrl.host.isNullOrBlank() &&
            parsedUrl.userInfo == null &&
            parsedUrl.query == null &&
            parsedUrl.fragment == null

        val validPublicKey = trimmedKey.isNotEmpty() &&
            trimmedKey != "placeholder_anon_key" &&
            !trimmedKey.startsWith("sb_secret_") &&
            !trimmedKey.any(Char::isWhitespace)

        if (!validUrl || !validPublicKey) return null

        return createSupabaseClient(
            supabaseUrl = trimmedUrl.trimEnd('/'),
            supabaseKey = trimmedKey
        ) {
            install(Postgrest)
        }
    }
}
