package com.scoopplus.app.data.repository

import android.util.Log
import com.scoopplus.app.data.remote.LoginRequest
import com.scoopplus.app.data.remote.ScoopcastApi
import com.scoopplus.app.data.security.SecureTokenStorage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthRepository @Inject constructor(
    private val scoopcastApi: ScoopcastApi,
    private val tokenStorage: SecureTokenStorage
) {
    private val tag = "AuthRepository"

    fun isAuthenticated(): Boolean {
        return !tokenStorage.getAccessToken().isNullOrEmpty()
    }

    suspend fun ensureAuthenticated(email: String = "scoop_viewer@test.tv", password: String = "ViewerPassword123!"): Boolean = withContext(Dispatchers.IO) {
        if (isAuthenticated()) {
            return@withContext true
        }

        try {
            Log.i(tag, "Authenticating with ScoopCast backend as $email...")
            val response = scoopcastApi.login(LoginRequest(email = email, password = password))
            if (response.isSuccessful && response.body() != null) {
                val data = response.body()!!
                tokenStorage.saveTokens(data.accessToken, data.refreshToken)
                Log.i(tag, "✅ Login successful! Acquired JWT access token for user ${data.user?.displayName ?: email}")
                return@withContext true
            } else {
                Log.e(tag, "❌ Login failed: HTTP ${response.code()} ${response.errorBody()?.string()}")
                return@withContext false
            }
        } catch (e: Throwable) {
            Log.e(tag, "❌ Login network error: ${e.javaClass.name}: ${e.message}", e)
            e.printStackTrace()
            return@withContext false
        }
    }

    fun logout() {
        tokenStorage.clear()
        Log.i(tag, "Logged out and wiped hardware-stored tokens.")
    }
}
