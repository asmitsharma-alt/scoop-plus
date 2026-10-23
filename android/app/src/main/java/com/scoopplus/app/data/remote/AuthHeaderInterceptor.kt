package com.scoopplus.app.data.remote

import com.scoopplus.app.data.security.SecureTokenStorage
import okhttp3.Interceptor
import okhttp3.Response

class AuthHeaderInterceptor(
    private val tokenStorage: SecureTokenStorage
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val accessToken = tokenStorage.getAccessToken()

        val builder = original.newBuilder()
        if (!accessToken.isNullOrEmpty()) {
            builder.header("X-Access-Token", accessToken)
        }
        return chain.proceed(builder.build())
    }
}
