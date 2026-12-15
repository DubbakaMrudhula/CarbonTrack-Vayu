package com.sustainability.chat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class ChatDtos {

    private ChatDtos() {}

    public record ChatTurnDto(
        String role,
        @Size(max = 2000) String text
    ) {}

    public record ChatRequest(
        @NotBlank(message = "Message is required")
        @Size(max = 1500, message = "Message cannot exceed 1500 characters")
        String message,
        List<ChatTurnDto> history
    ) {}

    public record ChatResponse(
        String reply,
        boolean aiPowered,
        List<String> suggestions
    ) {}
}
