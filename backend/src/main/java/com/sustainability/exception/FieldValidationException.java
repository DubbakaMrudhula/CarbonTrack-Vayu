package com.sustainability.exception;

import java.util.ArrayList;
import java.util.List;

public class FieldValidationException extends RuntimeException {

    private final List<ApiError.FieldErrorItem> fieldErrors;

    public FieldValidationException(String message, List<ApiError.FieldErrorItem> fieldErrors) {
        super(message);
        this.fieldErrors = fieldErrors != null ? fieldErrors : new ArrayList<>();
    }

    public FieldValidationException(String field, String fieldMessage) {
        super(fieldMessage);
        this.fieldErrors = List.of(new ApiError.FieldErrorItem(field, fieldMessage));
    }

    public List<ApiError.FieldErrorItem> getFieldErrors() {
        return fieldErrors;
    }
}

