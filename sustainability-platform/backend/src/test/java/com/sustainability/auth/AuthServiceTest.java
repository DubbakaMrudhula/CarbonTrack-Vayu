package com.sustainability.auth;

import com.sustainability.auth.dto.AuthProvidersResponse;
import com.sustainability.auth.dto.AuthResponse;
import com.sustainability.auth.dto.GoogleAuthRequest;
import com.sustainability.auth.dto.LoginRequest;
import com.sustainability.auth.dto.RegisterRequest;
import com.sustainability.auth.security.JwtService;
import com.sustainability.auth.service.AuthService;
import com.sustainability.auth.service.GoogleTokenVerifier;
import com.sustainability.config.AppProperties;
import com.sustainability.exception.DuplicateEmailException;
import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.User;
import com.sustainability.user.entity.UserPreference;
import com.sustainability.user.repository.UserPreferenceRepository;
import com.sustainability.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserPreferenceRepository userPreferenceRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private GoogleTokenVerifier googleTokenVerifier;

    @Mock
    private AppProperties appProperties;

    @InjectMocks
    private AuthService authService;

    private RegisterRequest registerRequest;
    private LoginRequest loginRequest;

    @BeforeEach
    void setUp() {
        registerRequest = RegisterRequest.builder()
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .password("SecurePass123")
            .acceptedTerms(true)
            .build();

        loginRequest = LoginRequest.builder()
            .email("asha@vayu.test")
            .password("SecurePass123")
            .build();
    }

    @Test
    @DisplayName("Register throws DuplicateEmailException when email already exists")
    void duplicateEmailThrowsDuplicateEmailException() {
        when(userRepository.existsByEmail("asha@vayu.test")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(registerRequest))
            .isInstanceOf(DuplicateEmailException.class)
            .hasMessageContaining("asha@vayu.test");

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Register hashes the raw password and sets terms_accepted_at and default preferences")
    void passwordIsStoredHashedAndPreferencesCreated() {
        when(userRepository.existsByEmail("asha@vayu.test")).thenReturn(false);
        when(passwordEncoder.encode("SecurePass123")).thenReturn("$2a$10$hashedPasswordValue");

        User savedUser = User.builder()
            .id(1L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("$2a$10$hashedPasswordValue")
            .role(Role.USER)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        when(userRepository.save(any(User.class))).thenReturn(savedUser);
        when(jwtService.generateToken("asha@vayu.test", Role.USER)).thenReturn("mock.jwt.token");
        when(jwtService.extractExpiration("mock.jwt.token")).thenReturn(Instant.now().plusSeconds(3600));

        AuthResponse response = authService.register(registerRequest);

        assertThat(response).isNotNull();
        assertThat(response.getToken()).isEqualTo("mock.jwt.token");
        assertThat(response.getUser().getEmail()).isEqualTo("asha@vayu.test");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User capturedUser = userCaptor.getValue();
        assertThat(capturedUser.getPasswordHash()).isEqualTo("$2a$10$hashedPasswordValue");
        assertThat(capturedUser.getTermsAcceptedAt()).isNotNull();

        ArgumentCaptor<UserPreference> prefCaptor = ArgumentCaptor.forClass(UserPreference.class);
        verify(userPreferenceRepository).save(prefCaptor.capture());
        UserPreference capturedPref = prefCaptor.getValue();
        assertThat(capturedPref.getCountry()).isEqualTo("India");
        assertThat(capturedPref.getCurrency()).isEqualTo("INR");
    }

    @Test
    @DisplayName("Login with wrong password throws BadCredentialsException with exact message 'Invalid email or password'")
    void wrongPasswordThrowsBadCredentials() {
        User user = User.builder()
            .id(1L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("$2a$10$hashedPasswordValue")
            .role(Role.USER)
            .enabled(true)
            .build();

        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("SecurePass123", "$2a$10$hashedPasswordValue")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(loginRequest))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessage("Invalid email or password");
    }

    @Test
    @DisplayName("Login with unknown email throws BadCredentialsException with identical message 'Invalid email or password'")
    void unknownEmailThrowsBadCredentials() {
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(loginRequest))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessage("Invalid email or password");
    }

    @Test
    @DisplayName("Login normalizes mixed-case whitespace email and rejects disabled user with DisabledException")
    void loginNormalizesEmailAndRejectsDisabledUser() {
        User disabledUser = User.builder()
            .id(2L)
            .name("Disabled User")
            .email("asha@vayu.test")
            .passwordHash("$2a$10$hashedPasswordValue")
            .role(Role.USER)
            .enabled(false)
            .build();

        LoginRequest mixedCaseRequest = LoginRequest.builder()
            .email("  ASHA@VAYU.TEST  ")
            .password("SecurePass123")
            .build();

        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(disabledUser));
        when(passwordEncoder.matches("SecurePass123", "$2a$10$hashedPasswordValue")).thenReturn(true);

        assertThatThrownBy(() -> authService.login(mixedCaseRequest))
            .isInstanceOf(DisabledException.class)
            .hasMessage("This account is disabled. Contact the administrator.");
    }

    @Test
    @DisplayName("Login for disabled user with wrong password still throws generic BadCredentialsException")
    void loginDisabledUserWrongPasswordThrowsBadCredentials() {
        User disabledUser = User.builder()
            .id(2L)
            .name("Disabled User")
            .email("asha@vayu.test")
            .passwordHash("$2a$10$hashedPasswordValue")
            .role(Role.USER)
            .enabled(false)
            .build();

        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(disabledUser));
        when(passwordEncoder.matches("SecurePass123", "$2a$10$hashedPasswordValue")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(loginRequest))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessage("Invalid email or password");
    }

    @Test
    @DisplayName("Login for Google-only account without local password throws descriptive BadCredentialsException")
    void loginGoogleOnlyUserThrowsBadCredentials() {
        User googleUser = User.builder()
            .id(3L)
            .name("Google User")
            .email("asha@vayu.test")
            .passwordHash(null)
            .authProvider("GOOGLE")
            .googleSubject("google-sub-123")
            .role(Role.USER)
            .enabled(true)
            .build();

        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(googleUser));

        assertThatThrownBy(() -> authService.login(loginRequest))
            .isInstanceOf(BadCredentialsException.class)
            .hasMessageContaining("Continue with Google");
    }

    @Test
    @DisplayName("Google auth registers a brand-new user with GOOGLE provider and default preferences")
    void googleAuthCreatesNewUser() {
        GoogleAuthRequest request = GoogleAuthRequest.builder()
            .accessToken("valid-google-access-token")
            .acceptedTerms(true)
            .build();

        when(googleTokenVerifier.verify(null, "valid-google-access-token"))
            .thenReturn(new GoogleTokenVerifier.GoogleUserInfo(
                "google-sub-999",
                "New.User@gmail.com",
                "New User",
                true
            ));
        when(userRepository.findByGoogleSubject("google-sub-999")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new.user@gmail.com")).thenReturn(Optional.empty());

        User savedUser = User.builder()
            .id(10L)
            .name("New User")
            .email("new.user@gmail.com")
            .passwordHash(null)
            .authProvider("GOOGLE")
            .googleSubject("google-sub-999")
            .role(Role.USER)
            .enabled(true)
            .termsAcceptedAt(Instant.now())
            .build();

        when(userRepository.save(any(User.class))).thenReturn(savedUser);
        when(jwtService.generateToken("new.user@gmail.com", Role.USER)).thenReturn("google.jwt.token");
        when(jwtService.extractExpiration("google.jwt.token")).thenReturn(Instant.now().plusSeconds(3600));

        AuthResponse response = authService.authenticateWithGoogle(request);

        assertThat(response.getToken()).isEqualTo("google.jwt.token");
        assertThat(response.getUser().getEmail()).isEqualTo("new.user@gmail.com");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().getAuthProvider()).isEqualTo("GOOGLE");
        assertThat(userCaptor.getValue().getPasswordHash()).isNull();
        verify(userPreferenceRepository).save(any(UserPreference.class));
    }

    @Test
    @DisplayName("Google auth links verified Google subject to existing local account")
    void googleAuthLinksExistingLocalUser() {
        GoogleAuthRequest request = GoogleAuthRequest.builder()
            .idToken("valid-google-id-token")
            .build();

        User existingLocal = User.builder()
            .id(1L)
            .name("Asha Sharma")
            .email("asha@vayu.test")
            .passwordHash("$2a$10$hashedPasswordValue")
            .authProvider("LOCAL")
            .role(Role.USER)
            .enabled(true)
            .build();

        when(googleTokenVerifier.verify("valid-google-id-token", null))
            .thenReturn(new GoogleTokenVerifier.GoogleUserInfo(
                "google-sub-123",
                "asha@vayu.test",
                "Asha Sharma",
                true
            ));
        when(userRepository.findByGoogleSubject("google-sub-123")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("asha@vayu.test")).thenReturn(Optional.of(existingLocal));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(jwtService.generateToken("asha@vayu.test", Role.USER)).thenReturn("linked.jwt.token");
        when(jwtService.extractExpiration("linked.jwt.token")).thenReturn(Instant.now().plusSeconds(3600));

        AuthResponse response = authService.authenticateWithGoogle(request);

        assertThat(response.getToken()).isEqualTo("linked.jwt.token");
        assertThat(existingLocal.getGoogleSubject()).isEqualTo("google-sub-123");
        assertThat(existingLocal.getAuthProvider()).isEqualTo("LOCAL,GOOGLE");
    }

    @Test
    @DisplayName("getProviders exposes Google status and clientId from AppProperties")
    void getProvidersReturnsGoogleConfig() {
        AppProperties.Google googleProps = new AppProperties.Google();
        googleProps.setClientId("my-client.apps.googleusercontent.com");
        when(appProperties.getGoogle()).thenReturn(googleProps);

        AuthProvidersResponse providers = authService.getProviders();
        assertThat(providers.isGoogleEnabled()).isTrue();
        assertThat(providers.getGoogleClientId()).isEqualTo("my-client.apps.googleusercontent.com");
    }
}

