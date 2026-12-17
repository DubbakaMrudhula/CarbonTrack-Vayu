package com.sustainability.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.auth.controller.AuthController;
import com.sustainability.auth.dto.AuthProvidersResponse;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.ForgotPasswordRequest;
import com.sustainability.auth.dto.ForgotPasswordResponse;
import com.sustainability.auth.dto.GoogleAuthRequest;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.dto.RegisterRequest;
import com.sustainability.auth.dto.ResetPasswordRequest;
import com.sustainability.auth.dto.UserSummaryDto;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.AuthService;
import com.sustainability.auth.service.PasswordResetService;
import com.sustainability.exception.DuplicateEmailException;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.user.entity.Role;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class})
public class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private PasswordResetService passwordResetService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockitoBean
    private AuthEntryPoint authEntryPoint;

    @Test
    @DisplayName("POST /api/auth/register returns 201 and AuthResponse on valid input")
    void registerReturns201() throws Exception {
        RegisterRequest request = RegisterRequest.builder()
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .password("SecurePass123")
            .acceptedTerms(true)
            .build();

        AuthResponse response = AuthResponse.builder()
            .token("valid.jwt.token")
            .expiresAt(Instant.now().plusSeconds(3600))
            .user(new UserSummaryDto(1L, "Asha Sharma", "asha@vayu.test", Role.USER))
            .build();

        when(authService.register(any(RegisterRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.token").value("valid.jwt.token"))
            .andExpect(jsonPath("$.user.email").value("asha@vayu.test"));
    }

    @Test
    @DisplayName("POST /api/auth/register returns 409 Conflict when email already exists")
    void registerReturns409OnDuplicateEmail() throws Exception {
        RegisterRequest request = RegisterRequest.builder()
            .name("Asha Sharma")
            .email("duplicate@vayu.test")
            .password("SecurePass123")
            .acceptedTerms(true)
            .build();

        when(authService.register(any(RegisterRequest.class)))
            .thenThrow(new DuplicateEmailException("Email is already registered: duplicate@vayu.test"));

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409))
            .andExpect(jsonPath("$.message").value("Email is already registered: duplicate@vayu.test"));
    }

    @Test
    @DisplayName("POST /api/auth/register returns 400 Bad Request when validation fails")
    void registerReturns400OnInvalidInput() throws Exception {
        // Missing name, invalid email, weak password, terms not accepted
        RegisterRequest request = RegisterRequest.builder()
            .name("")
            .email("invalid-email")
            .password("short")
            .acceptedTerms(false)
            .build();

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors").isArray());
    }

    @Test
    @DisplayName("POST /api/auth/login returns 200 OK on correct credentials")
    void loginReturns200() throws Exception {
        LoginRequest request = LoginRequest.builder()
            .email("asha@vayu.test")
            .password("SecurePass123")
            .build();

        AuthResponse response = AuthResponse.builder()
            .token("valid.jwt.token")
            .expiresAt(Instant.now().plusSeconds(3600))
            .user(new UserSummaryDto(1L, "Asha Sharma", "asha@vayu.test", Role.USER))
            .build();

        when(authService.login(any(LoginRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").value("valid.jwt.token"))
            .andExpect(jsonPath("$.user.email").value("asha@vayu.test"));
    }

    @Test
    @DisplayName("POST /api/auth/login returns 401 Unauthorized on invalid credentials")
    void loginReturns401OnWrongCredentials() throws Exception {
        LoginRequest request = LoginRequest.builder()
            .email("asha@vayu.test")
            .password("WrongPassword")
            .build();

        when(authService.login(any(LoginRequest.class)))
            .thenThrow(new BadCredentialsException("Invalid email or password"));

        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401))
            .andExpect(jsonPath("$.message").value("Invalid email or password"));
    }

    @Test
    @DisplayName("POST /api/auth/register rejects null acceptedTerms and password without number")
    void registerRejectsNullTermsAndWeakPassword() throws Exception {
        RegisterRequest request = RegisterRequest.builder()
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .password("LettersOnlyPassword")
            .acceptedTerms(null)
            .build();

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors").isArray());
    }

    @Test
    @DisplayName("POST /api/auth/register ignores role property in body and always assigns USER")
    void registerIgnoresRoleProperty() throws Exception {
        String rawBody = """
            {
              "name": "Asha Sharma",
              "email": "asha@vayu.test",
              "password": "SecurePass123",
              "acceptedTerms": true,
              "role": "ADMIN"
            }
            """;

        AuthResponse response = AuthResponse.builder()
            .token("valid.jwt.token")
            .expiresAt(Instant.now().plusSeconds(3600))
            .user(new UserSummaryDto(1L, "Asha Sharma", "asha@vayu.test", Role.USER))
            .build();

        when(authService.register(any(RegisterRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(rawBody))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.role").value("USER"));
    }

    @Test
    @DisplayName("POST /api/auth/login returns 400 Bad Request on malformed JSON body")
    void loginReturns400OnMalformedJson() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{bad-json"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.message").value("Malformed JSON request body"));
    }

    @Test
    @DisplayName("GET /api/auth/providers returns Google auth configuration")
    void providersReturns200() throws Exception {
        when(authService.getProviders()).thenReturn(
            AuthProvidersResponse.builder()
                .googleEnabled(true)
                .googleClientId("test-client.apps.googleusercontent.com")
                .build()
        );

        mockMvc.perform(get("/api/auth/providers"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.googleEnabled").value(true))
            .andExpect(jsonPath("$.googleClientId").value("test-client.apps.googleusercontent.com"));
    }

    @Test
    @DisplayName("POST /api/auth/google returns 200 OK with JWT on valid Google token")
    void googleAuthReturns200() throws Exception {
        GoogleAuthRequest request = GoogleAuthRequest.builder()
            .accessToken("google-access-token")
            .acceptedTerms(true)
            .build();

        AuthResponse response = AuthResponse.builder()
            .token("valid.google.jwt")
            .expiresAt(Instant.now().plusSeconds(3600))
            .user(new UserSummaryDto(2L, "Google User", "google@vayu.test", Role.USER))
            .build();

        when(authService.authenticateWithGoogle(any(GoogleAuthRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/auth/google")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").value("valid.google.jwt"))
            .andExpect(jsonPath("$.user.email").value("google@vayu.test"));
    }

    @Test
    @DisplayName("POST /api/auth/forgot-password returns 200 OK on valid email")
    void forgotPasswordReturns200() throws Exception {
        ForgotPasswordRequest request = ForgotPasswordRequest.builder()
            .email("asha@vayu.test")
            .build();

        when(passwordResetService.requestPasswordReset(any(ForgotPasswordRequest.class)))
            .thenReturn(ForgotPasswordResponse.builder()
                .message("If an account exists for that email address, password reset instructions have been sent.")
                .expiresInMinutes(15)
                .build());

        mockMvc.perform(post("/api/auth/forgot-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.expiresInMinutes").value(15));
    }

    @Test
    @DisplayName("GET /api/auth/reset-password/validate returns 400 when token is invalid")
    void validateResetTokenReturns400OnInvalidToken() throws Exception {
        doThrow(new IllegalArgumentException("Reset link is invalid or has expired. Please request a new one."))
            .when(passwordResetService).validateResetToken("bad-token");

        mockMvc.perform(get("/api/auth/reset-password/validate").param("token", "bad-token"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("POST /api/auth/reset-password returns 200 OK when token and password are valid")
    void resetPasswordReturns200() throws Exception {
        ResetPasswordRequest request = ResetPasswordRequest.builder()
            .token("valid-reset-token")
            .newPassword("NewSecurePass123")
            .build();

        doNothing().when(passwordResetService).resetPassword(any(ResetPasswordRequest.class));

        mockMvc.perform(post("/api/auth/reset-password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.message").value("Your password has been reset. You can now sign in."));
    }
}

