package com.sustainability.planner.dto;

import java.util.List;

public record WhatIfSuggestionsResponse(
    List<WhatIfSuggestionDto> suggestions,
    String reason
) {}
