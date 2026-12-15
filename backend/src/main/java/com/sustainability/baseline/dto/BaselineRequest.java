package com.sustainability.baseline.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.math.BigDecimal;

public record BaselineRequest(
    String commuteActivityType,
    @DecimalMin(value = "0", message = "Commute distance must be 0 or higher")
    @DecimalMax(value = "500", message = "Commute distance cannot exceed 500 km")
    BigDecimal commuteDistanceKm,
    @Min(value = 0, message = "Commute days per week must be at least 0")
    @Max(value = 7, message = "Commute days per week cannot exceed 7")
    Integer commuteDaysPerWeek,
    @Min(value = 0, message = "Meals per day must be at least 0")
    @Max(value = 6, message = "Meals per day cannot exceed 6")
    Integer mealsPerDay,
    String mealActivityType,
    @DecimalMin(value = "0", message = "Electricity kWh must be 0 or higher")
    @DecimalMax(value = "5000", message = "Electricity kWh cannot exceed 5000")
    BigDecimal electricityKwh30Days,
    @Min(value = 0, message = "Flights per year must be at least 0")
    @Max(value = 100, message = "Flights per year cannot exceed 100")
    Integer flightsPerYear,
    @DecimalMin(value = "0", message = "Flight distance must be 0 or higher")
    BigDecimal flightDistanceKm,
    String flightHaul
) {}
