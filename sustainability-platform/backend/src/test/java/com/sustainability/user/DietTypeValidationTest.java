package com.sustainability.user;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sustainability.auth.security.AuthEntryPoint;
import com.sustainability.auth.security.JwtAuthenticationFilter;
import com.sustainability.auth.security.JwtService;
import com.sustainability.exception.GlobalExceptionHandler;
import com.sustainability.user.controller.UserController;
import com.sustainability.user.dto.UserPreferencesRequest;
import com.sustainability.user.dto.UserPreferencesResponse;
import com.sustainability.user.entity.DietType;
import com.sustainability.user.service.UserService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = UserController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandler.class})
public class DietTypeValidationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockitoBean
    private AuthEntryPoint authEntryPoint;

    @Test
    @DisplayName("DietType enum defines exactly the 7 expected values")
    void dietTypeEnumDefinesExpectedValues() {
        assertThat(DietType.values()).hasSize(7);
        assertThat(DietType.isValid("VEGETARIAN")).isTrue();
        assertThat(DietType.isValid("VEGAN")).isTrue();
        assertThat(DietType.isValid("EGGETARIAN")).isTrue();
        assertThat(DietType.isValid("JAIN")).isTrue();
        assertThat(DietType.isValid("PESCATARIAN")).isTrue();
        assertThat(DietType.isValid("NON_VEGETARIAN")).isTrue();
        assertThat(DietType.isValid("NO_PREFERENCE")).isTrue();
        assertThat(DietType.isValid("CARNIVORE")).isFalse();
        assertThat(DietType.isValid(null)).isFalse();
    }

    @ParameterizedTest
    @EnumSource(DietType.class)
    @WithMockUser(username = "asha@vayu.test")
    @DisplayName("PUT /api/users/me/preferences succeeds for all 7 diet types")
    void updatePreferencesSucceedsForAllDietTypes(DietType dietType) throws Exception {
        UserPreferencesRequest request = UserPreferencesRequest.builder()
            .country("India")
            .region("Karnataka")
            .currency("INR")
            .dietType(dietType.name())
            .primaryTransport("METRO")
            .householdSize(2)
            .focusCategories("TRANSPORTATION,FOOD")
            .weeklyTargetKg(new BigDecimal("20.00"))
            .build();

        UserPreferencesResponse response = UserPreferencesResponse.builder()
            .id(1L)
            .country("India")
            .region("Karnataka")
            .currency("INR")
            .dietType(dietType.name())
            .primaryTransport("METRO")
            .householdSize(2)
            .focusCategories("TRANSPORTATION,FOOD")
            .weeklyTargetKg(new BigDecimal("20.00"))
            .updatedAt(Instant.now())
            .build();

        when(userService.updatePreferences(any(UserPreferencesRequest.class))).thenReturn(response);

        mockMvc.perform(put("/api/users/me/preferences")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.dietType").value(dietType.name()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"CARNIVORE", "PALEO", "KETO", "INVALID_DIET", "NONE"})
    @WithMockUser(username = "asha@vayu.test")
    @DisplayName("PUT /api/users/me/preferences returns 400 for invalid diet types")
    void updatePreferencesRejectsInvalidDietTypes(String invalidDiet) throws Exception {
        UserPreferencesRequest request = UserPreferencesRequest.builder()
            .country("India")
            .region("Karnataka")
            .currency("INR")
            .dietType(invalidDiet)
            .primaryTransport("METRO")
            .householdSize(2)
            .focusCategories("TRANSPORTATION,FOOD")
            .weeklyTargetKg(new BigDecimal("20.00"))
            .build();

        mockMvc.perform(put("/api/users/me/preferences")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.fieldErrors[0].field").value("dietType"));
    }
}

