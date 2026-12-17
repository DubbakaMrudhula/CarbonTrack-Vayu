package com.sustainability.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwsHeader;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.Locator;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigInteger;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.KeyFactory;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GoogleTokenVerifier {

    private static final String GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
    private static final String GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo?access_token=";
    private static final String GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
    private static final Duration JWKS_TTL = Duration.ofHours(1);

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    private volatile Map<String, RSAPublicKey> cachedKeys = Map.of();
    private volatile Instant keysFetchedAt = Instant.EPOCH;

    public GoogleTokenVerifier(AppProperties appProperties, ObjectMapper objectMapper) {
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    }

    public GoogleUserInfo verify(String idToken, String accessToken) {
        String configuredClientId = appProperties.getGoogle().getClientId();
        if (!StringUtils.hasText(configuredClientId)) {
            throw new IllegalArgumentException(
                "Google Sign-In is not configured on the server. Set GOOGLE_CLIENT_ID in .env."
            );
        }

        if (StringUtils.hasText(idToken)) {
            return verifyIdToken(idToken.trim(), configuredClientId.trim());
        }
        if (StringUtils.hasText(accessToken)) {
            return verifyAccessToken(accessToken.trim(), configuredClientId.trim());
        }
        throw new IllegalArgumentException("A Google token is required.");
    }

    private GoogleUserInfo verifyIdToken(String idToken, String expectedClientId) {
        try {
            Locator<Key> keyLocator = header -> {
                if (!(header instanceof JwsHeader jwsHeader)) {
                    return null;
                }
                return resolveGooglePublicKey(jwsHeader.getKeyId());
            };

            Claims claims = Jwts.parser()
                .keyLocator(keyLocator)
                .build()
                .parseSignedClaims(idToken)
                .getPayload();

            String issuer = claims.getIssuer();
            if (!"https://accounts.google.com".equals(issuer) && !"accounts.google.com".equals(issuer)) {
                throw new BadCredentialsException("Invalid Google token issuer.");
            }

            boolean audienceMatches = claims.getAudience() != null
                && claims.getAudience().contains(expectedClientId);
            if (!audienceMatches) {
                throw new BadCredentialsException("Google token audience mismatch.");
            }

            boolean emailVerified = Boolean.TRUE.equals(claims.get("email_verified", Boolean.class));
            String email = claims.get("email", String.class);
            String subject = claims.getSubject();
            String name = claims.get("name", String.class);

            if (!emailVerified || !StringUtils.hasText(email) || !StringUtils.hasText(subject)) {
                throw new BadCredentialsException("Google account email could not be verified.");
            }

            return new GoogleUserInfo(subject, email, resolveDisplayName(name, email), true);
        } catch (JwtException | IllegalArgumentException ex) {
            if (ex instanceof BadCredentialsException) {
                throw (BadCredentialsException) ex;
            }
            throw new BadCredentialsException("Invalid or expired Google ID token.");
        }
    }

    private GoogleUserInfo verifyAccessToken(String accessToken, String expectedClientId) {
        try {
            String encodedToken = URLEncoder.encode(accessToken, StandardCharsets.UTF_8);
            HttpRequest tokenInfoReq = HttpRequest.newBuilder()
                .uri(URI.create(GOOGLE_TOKENINFO_URL + encodedToken))
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();

            HttpResponse<String> tokenInfoRes = httpClient.send(tokenInfoReq, HttpResponse.BodyHandlers.ofString());
            if (tokenInfoRes.statusCode() != 200) {
                throw new BadCredentialsException("Invalid or expired Google access token.");
            }

            JsonNode tokenInfo = objectMapper.readTree(tokenInfoRes.body());
            String aud = tokenInfo.path("aud").asText("");
            String azp = tokenInfo.path("azp").asText("");
            if (!expectedClientId.equals(aud) && !expectedClientId.equals(azp)) {
                throw new BadCredentialsException("Google access token client mismatch.");
            }

            String verifiedText = tokenInfo.path("email_verified").asText("false");
            boolean emailVerified = "true".equalsIgnoreCase(verifiedText) || tokenInfo.path("email_verified").asBoolean(false);
            if (!emailVerified) {
                throw new BadCredentialsException("Google account email is not verified.");
            }

            HttpRequest userInfoReq = HttpRequest.newBuilder()
                .uri(URI.create(GOOGLE_USERINFO_URL))
                .timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + accessToken)
                .GET()
                .build();

            HttpResponse<String> userInfoRes = httpClient.send(userInfoReq, HttpResponse.BodyHandlers.ofString());
            if (userInfoRes.statusCode() != 200) {
                throw new BadCredentialsException("Failed to fetch verified Google profile.");
            }

            JsonNode userInfo = objectMapper.readTree(userInfoRes.body());
            String subject = userInfo.path("sub").asText(tokenInfo.path("sub").asText(""));
            String email = userInfo.path("email").asText(tokenInfo.path("email").asText(""));
            String name = userInfo.path("name").asText("");
            boolean userEmailVerified = userInfo.path("email_verified").asBoolean(emailVerified);

            if (!userEmailVerified || !StringUtils.hasText(email) || !StringUtils.hasText(subject)) {
                throw new BadCredentialsException("Google account email could not be verified.");
            }

            return new GoogleUserInfo(subject, email, resolveDisplayName(name, email), true);
        } catch (BadCredentialsException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadCredentialsException("Unable to verify Google Sign-In token.");
        }
    }

    private RSAPublicKey resolveGooglePublicKey(String kid) {
        if (!StringUtils.hasText(kid)) {
            throw new BadCredentialsException("Missing key id on Google token.");
        }

        if (Instant.now().isAfter(keysFetchedAt.plus(JWKS_TTL)) || !cachedKeys.containsKey(kid)) {
            refreshGoogleKeys();
        }

        RSAPublicKey key = cachedKeys.get(kid);
        if (key == null) {
            throw new BadCredentialsException("Unknown signing key on Google token.");
        }
        return key;
    }

    private synchronized void refreshGoogleKeys() {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(GOOGLE_CERTS_URL))
                .timeout(Duration.ofSeconds(10))
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new BadCredentialsException("Could not retrieve Google signing certificates.");
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode keysNode = root.path("keys");
            Map<String, RSAPublicKey> nextKeys = new ConcurrentHashMap<>();
            KeyFactory keyFactory = KeyFactory.getInstance("RSA");

            for (JsonNode jwk : keysNode) {
                if (!"RSA".equals(jwk.path("kty").asText())) {
                    continue;
                }
                String kid = jwk.path("kid").asText("");
                String n = jwk.path("n").asText("");
                String e = jwk.path("e").asText("");
                if (!StringUtils.hasText(kid) || !StringUtils.hasText(n) || !StringUtils.hasText(e)) {
                    continue;
                }
                BigInteger modulus = new BigInteger(1, Base64.getUrlDecoder().decode(n));
                BigInteger exponent = new BigInteger(1, Base64.getUrlDecoder().decode(e));
                RSAPublicKey publicKey = (RSAPublicKey) keyFactory.generatePublic(new RSAPublicKeySpec(modulus, exponent));
                nextKeys.put(kid, publicKey);
            }

            cachedKeys = nextKeys;
            keysFetchedAt = Instant.now();
        } catch (BadCredentialsException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadCredentialsException("Failed to verify Google signing keys.");
        }
    }

    private String resolveDisplayName(String name, String email) {
        if (StringUtils.hasText(name)) {
            return name.trim();
        }
        int atIndex = email.indexOf('@');
        return atIndex > 0 ? email.substring(0, atIndex) : "Vayu User";
    }

    public record GoogleUserInfo(String subject, String email, String name, boolean emailVerified) {}
}
